import Redis from 'ioredis'
import { syncIncidentToJira } from './jira-sync'
import { notifySlackIncident, notifySlackApproval } from './slack-notify'
import { db } from '../db'

const REDIS_URL = process.env.REDIS_URL ?? 'redis://localhost:6379'

let initialized = false

export function startIntegrationDispatcher() {
  if (initialized) return
  initialized = true

  console.log('[integrations] Starting dispatcher... Redis URL:', REDIS_URL)

  const subscriber = new Redis(REDIS_URL)

  subscriber.on('error', (err: Error) => {
    console.error('[integrations] Redis subscriber error:', err.message)
  })

  subscriber.on('connect', () => {
    console.log('[integrations] Redis subscriber connected')
  })

  subscriber.subscribe('new_incident', 'approval_queue').then(() => {
    console.log('[integrations] Dispatcher listening on: new_incident, approval_queue')
  }).catch((err: unknown) => {
    console.error('[integrations] Failed to subscribe:', err)
  })

  subscriber.on('message', async (channel: string, message: string) => {
    console.log(`[integrations] Received message on channel: ${channel}`)
    try {
      const data = JSON.parse(message)

      if (channel === 'new_incident') {
        console.log('[integrations] Processing new_incident:', data.incidentId)
        await handleNewIncident(data)
        console.log('[integrations] new_incident processed successfully')
      } else if (channel === 'approval_queue') {
        console.log('[integrations] Processing approval_queue:', data.approvalId)
        await handleApprovalRequest(data)
        console.log('[integrations] approval_queue processed successfully')
      }
    } catch (err) {
      console.error(`[integrations] Error handling ${channel}:`, err)
    }
  })
}

async function handleNewIncident(data: {
  incidentId: string
  title: string
  severity: string
  affectedHosts: string[]
}) {
  await syncIncidentToJira(data.incidentId)

  const incidentRow = await db.query(
    `SELECT id, title, description, severity, affected_hosts FROM incidents WHERE id = $1`,
    [data.incidentId]
  )
  const incident = incidentRow.rows[0]
  if (!incident) return

  await notifySlackIncident({
    id: incident.id,
    title: incident.title,
    description: incident.description,
    severity: incident.severity,
    affectedHosts: incident.affected_hosts ?? [],
  })
}

async function handleApprovalRequest(data: {
  approvalId: string
  agentName: string
  actionDescription: string
  command: string
  riskLevel: string
  campaignId: string
}) {
  await notifySlackApproval({
    approvalId: data.approvalId,
    agentName: data.agentName,
    actionDescription: data.actionDescription,
    command: data.command,
    riskLevel: data.riskLevel,
    campaignId: data.campaignId,
  })
}
