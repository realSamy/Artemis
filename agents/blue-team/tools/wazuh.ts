import { FunctionTool } from '@google/adk'
import { z } from 'zod/v4'
import { createLogger } from '../../shared/logger.js'

if (process.env.WAZUH_VERIFY_SSL === 'false') {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'
}

const logger = createLogger('blue_team_agent')

const WAZUH_URL = process.env.WAZUH_API_URL ?? 'https://localhost:55000'
const WAZUH_USER = process.env.WAZUH_API_USER ?? 'wazuh-wui'
const WAZUH_PASS = process.env.WAZUH_API_PASSWORD ?? ''

logger.info(`Wazuh config: url=${WAZUH_URL} user=${WAZUH_USER} ssl_verify=${process.env.WAZUH_VERIFY_SSL} tls_reject=${process.env.NODE_TLS_REJECT_UNAUTHORIZED}`)

let authToken: string | null = null
let tokenExpiry = 0

async function getToken(): Promise<string> {
  if (authToken && Date.now() < tokenExpiry) return authToken

  try {
    const url = `${WAZUH_URL}/security/user/authenticate`
    logger.info(`Authenticating to Wazuh: ${url}`)
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: 'Basic ' + Buffer.from(`${WAZUH_USER}:${WAZUH_PASS}`).toString('base64'),
      },
    })
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      throw new Error(`Wazuh auth failed (${res.status}): ${text.slice(0, 300)}`)
    }
    const data = await res.json() as { data?: { token?: string } }
    authToken = data.data?.token ?? null
    if (!authToken) throw new Error(`No token in Wazuh auth response: ${JSON.stringify(data).slice(0, 300)}`)
    tokenExpiry = Date.now() + 14 * 60 * 1000
    logger.info('Wazuh auth successful')
    return authToken
  } catch (err) {
    logger.error('Wazuh auth error', { error: String(err), stack: (err as Error).stack })
    throw err
  }
}

async function wazuhFetch(path: string): Promise<unknown> {
  const token = await getToken()
  const url = `${WAZUH_URL}${path}`
  logger.info(`Wazuh API call: ${url}`)
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    return { error: `Wazuh API ${res.status}: ${text.slice(0, 300)}` }
  }
  return res.json()
}

export const getAlertsTool = new FunctionTool({
  name: 'get_wazuh_alerts',
  description:
    'Fetch recent Wazuh manager logs (alerts, warnings, errors). ' +
    'Use level filters to focus on high-severity events.',
  parameters: z.object({
    level: z
      .enum(['info', 'warning', 'error', 'critical'])
      .optional()
      .describe('Minimum log level filter (default "warning")'),
    tag: z.string().optional().describe('Filter by daemon tag, e.g. "wazuh-analysisd"'),
    limit: z.number().optional().describe('Max entries to return (default 100)'),
    sort: z.string().optional().describe('Sort field, prefix with - for desc (default "-timestamp")'),
  }),
  execute: async ({ level, tag, limit, sort }) => {
    try {
      const start = Date.now()
      const q = new URLSearchParams({
        limit: String(limit ?? 100),
        sort: sort ?? '-timestamp',
      })
      if (level) q.set('level', level)
      if (tag) q.set('tag', tag)

      const data = await wazuhFetch(`/manager/logs?${q}`) as {
        error?: number
        message?: string
        data?: { affected_items?: unknown[]; total_affected_items?: number }
      }

      // Wazuh returns error:0 with "Could not read logs" when no logs match the filter — normalize this
      if (data.error === 0 && data.data) {
        const count = data.data.total_affected_items ?? 0
        await logger.audit(
          'get_wazuh_alerts',
          { level, tag, limit },
          { count },
          Date.now() - start,
        )
        return {
          status: 'ok',
          message: count === 0
            ? `No ${level ?? 'any'}-level logs found — the environment is quiet.`
            : `Found ${count} log entries.`,
          logs: data.data.affected_items ?? [],
          total: count,
        }
      }

      return data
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
