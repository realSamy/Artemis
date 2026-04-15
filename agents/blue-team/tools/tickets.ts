import { FunctionTool } from '@google/adk'
import { z } from 'zod/v4'
import { db } from '../../shared/db-client.js'
import { publish } from '../../shared/redis-client.js'
import { createLogger } from '../../shared/logger.js'
import { v4 as uuid } from 'uuid'

const logger = createLogger('blue_team_agent')

export const createIncidentTicketTool = new FunctionTool({
  name: 'create_incident_ticket',
  description: 'Create an incident ticket for confirmed true-positive security events with full context and reasoning.',
  parameters: z.object({
    title: z.string().describe('Short incident title'),
    description: z.string().describe('Detailed description including analysis reasoning'),
    severity: z.enum(['info', 'low', 'medium', 'high', 'critical']).describe('Incident severity'),
    alertIds: z.array(z.string()).describe('Array of correlated alert IDs'),
    mitreTechniques: z.array(z.string()).describe('MITRE ATT&CK technique IDs'),
    affectedHosts: z.array(z.string()).describe('Affected host IPs or hostnames'),
  }),
  execute: async ({ title, description, severity, alertIds, mitreTechniques, affectedHosts }) => {
    const start = Date.now()
    const incidentId = uuid()

    await db.query(
      `INSERT INTO incidents (id, title, description, severity, status, alert_ids, mitre_techniques, affected_hosts, created_at)
       VALUES ($1, $2, $3, $4, 'open', $5, $6, $7, NOW())`,
      [incidentId, title, description, severity, alertIds, mitreTechniques, affectedHosts]
    )

    await publish('new_incident', { incidentId, title, severity, affectedHosts })
    await logger.audit('create_incident_ticket', { title, severity, alertCount: alertIds.length }, { incidentId }, Date.now() - start)

    return { incidentId, status: 'open' }
  },
})
