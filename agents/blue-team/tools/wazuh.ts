import { FunctionTool } from '@google/adk'
import { z } from 'zod/v4'
import { createLogger } from '../../shared/logger.js'

if (process.env.WAZUH_VERIFY_SSL === 'false') {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'
}

const logger = createLogger('blue_team_agent')
import { db } from '../../shared/db-client.js'
import { v4 as uuid } from 'uuid'

const WAZUH_URL = process.env.WAZUH_API_URL ?? 'https://localhost:55000'
const WAZUH_USER = process.env.WAZUH_API_USER ?? 'wazuh-wui'
const WAZUH_PASS = process.env.WAZUH_API_PASSWORD ?? ''

logger.info(`Wazuh config: url=${WAZUH_URL} user=${WAZUH_USER}`)

let authToken: string | null = null
let tokenExpiry = 0

async function getToken(): Promise<string> {
  if (authToken && Date.now() < tokenExpiry) return authToken

  try {
    const url = `${WAZUH_URL}/security/user/authenticate`
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: 'Basic ' + Buffer.from(`${WAZUH_USER}:${WAZUH_PASS}`).toString('base64'),
      },
    })
    if (!res.ok) {
      throw new Error(`Wazuh auth failed (${res.status})`)
    }
    const data = await res.json() as any
    authToken = data.data?.token ?? null
    tokenExpiry = Date.now() + 14 * 60 * 1000
    return authToken!
  } catch (err) {
    throw err
  }
}

async function wazuhFetch(path: string): Promise<any> {
  const token = await getToken()
  const url = `${WAZUH_URL}${path}`
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!res.ok) {
    return { error: `Wazuh API ${res.status}` }
  }
  return res.json()
}

export const getAlertsTool = new FunctionTool({
  name: 'get_wazuh_alerts',
  description:
    'Fetch manager logs filtered by level and daemon tag. ' +
    'Used to identify issues with Wazuh agents and daemons.',
  parameters: z.object({
    level: z
      .enum(['debug', 'info', 'warning', 'error', 'critical'])
      .optional()
      .describe('Minimum log level severity (default warning)'),
    tag: z
      .string()
      .optional()
      .describe('Daemon tag (e.g. ossec-authd, wazuh-modulesd)'),
    limit: z.number().optional().describe('Max entries to return (default 100)'),
    sort: z.string().optional().describe('Sort field, prefix with - for desc (default "-timestamp")'),
  }),
  execute: async ({ level, tag, limit, sort }) => {
    try {
      const levelsToFetch = ['warning', 'error', 'critical']
      let allLogs: any[] = []
      
      for (const lvl of levelsToFetch) {
        const q = new URLSearchParams()
        q.set('level', lvl)
        q.set('limit', String(limit ?? 100))
        q.set('sort', sort ?? '-timestamp')
        if (tag) q.set('tag', tag)

        const apiResult = await wazuhFetch(`/manager/logs?${q.toString()}`)
        if (apiResult?.data && Array.isArray(apiResult.data.affected_items)) {
          allLogs = allLogs.concat(apiResult.data.affected_items)
        }
      }

      allLogs.sort((a, b) => {
        const t1 = new Date(a.timestamp || 0).getTime()
        const t2 = new Date(b.timestamp || 0).getTime()
        return sort === '-timestamp' ? t2 - t1 : t1 - t2
      })
      allLogs = allLogs.slice(0, limit ?? 100)

      for (const log of allLogs) {
         const id = uuid()
         const timestamp = log.timestamp || new Date().toISOString()
         const ruleDesc = log.description || 'Manager log'

         let sev = 3
         if (log.level === 'warning') sev = 6
         if (log.level === 'error') sev = 8
         if (log.level === 'critical') sev = 12

         const dup = await db.query('SELECT 1 FROM siem_alerts WHERE rule_description = $1 AND timestamp = $2', [ruleDesc, timestamp])
         if (dup.rowCount === 0) {
            await db.query(
              `INSERT INTO siem_alerts
               (id, timestamp, agent_id, agent_name, rule_id, rule_description, severity, raw_log)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
              [
                id, timestamp, '000', 'wazuh-manager', 0, ruleDesc,
                sev, JSON.stringify(log)
              ]
            )
         }
      }
      return { data: { items: allLogs } }
    } catch (err) {
      logger.error('get_wazuh_alerts failed', { error: String(err) })
      return { error: `get_wazuh_alerts failed: ${(err as Error).message}` }
    }
  },
})

export const getManagerStatusTool = new FunctionTool({
  name: 'get_wazuh_manager_status',
  description: 'Get the status of all Wazuh manager daemons.',
  parameters: z.object({}),
  execute: async () => {
    try {
      return await wazuhFetch('/manager/status')
    } catch (err) {
      logger.error('get_wazuh_manager_status failed', { error: String(err) })
      return { error: `get_wazuh_manager_status failed: ${(err as Error).message}` }
    }
  },
})

export const getAgentsTool = new FunctionTool({
  name: 'get_wazuh_agents',
  description: 'List enrolled Wazuh agents with their connection status and OS info.',
  parameters: z.object({
    limit: z.number().optional().describe('Max agents to return (default 50)'),
    status: z
      .enum(['active', 'disconnected', 'never_connected', 'pending'])
      .optional()
      .describe('Filter agents by connection status'),
  }),
  execute: async ({ limit, status }) => {
    try {
      const q = new URLSearchParams({ limit: String(limit ?? 50) })
      if (status) q.set('status', status)
      return await wazuhFetch(`/agents?${q}`)
    } catch (err) {
      logger.error('get_wazuh_agents failed', { error: String(err) })
      return { error: `get_wazuh_agents failed: ${(err as Error).message}` }
    }
  },
})

export const getLogsSummaryTool = new FunctionTool({
  name: 'get_wazuh_logs_summary',
  description:
    'Get a summary of Wazuh manager log counts grouped by daemon, ' +
    'useful for quickly spotting which daemons have warnings or errors.',
  parameters: z.object({}),
  execute: async () => {
    try {
      return await wazuhFetch('/manager/logs/summary')
    } catch (err) {
      logger.error('get_wazuh_logs_summary failed', { error: String(err) })
      return { error: `get_wazuh_logs_summary failed: ${(err as Error).message}` }
    }
  },
})
