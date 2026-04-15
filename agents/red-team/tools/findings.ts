import { FunctionTool } from '@google/adk'
import { z } from 'zod/v4'
import { db } from '../../shared/db-client.js'
import { publish } from '../../shared/redis-client.js'
import { createLogger } from '../../shared/logger.js'
import { v4 as uuid } from 'uuid'

const logger = createLogger('red_team_agent')

export const reportFindingTool = new FunctionTool({
  name: 'report_finding',
  description: 'Record a discovered vulnerability as a structured Finding. Persists to PostgreSQL and publishes to Redis for real-time dashboard.',
  parameters: z.object({
    campaignId: z.string().describe('Campaign ID this finding belongs to'),
    title: z.string().describe('Short title of the vulnerability'),
    affectedHost: z.string().describe('IP or hostname of the affected system'),
    affectedService: z.string().describe("Affected service e.g. 'Apache 2.4.49:443'"),
    severity: z.enum(['info', 'low', 'medium', 'high', 'critical']).describe('Severity classification'),
    cvssScore: z.number().describe('CVSS base score (0-10)'),
    description: z.string().describe('Detailed description of the vulnerability'),
    evidence: z.record(z.string(), z.unknown()).describe('Evidence from the tool output (tool output, proof, etc.)'),
    remediation: z.string().describe('Specific, actionable remediation steps'),
    cveId: z.string().optional().describe('CVE identifier if applicable'),
  }),
  execute: async ({ campaignId, title, affectedHost, affectedService, severity, cvssScore, description, evidence, remediation, cveId }) => {
    const start = Date.now()
    const findingId = uuid()

    await db.query(
      `INSERT INTO findings
       (id, campaign_id, cve_id, title, description, affected_host, affected_service,
        cvss_score, severity, evidence, remediation, status, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'open',NOW())`,
      [
        findingId, campaignId, cveId ?? null,
        title, description, affectedHost,
        affectedService, cvssScore, severity,
        JSON.stringify(evidence), remediation,
      ]
    )

    await db.query(
      'UPDATE campaigns SET findings_count = findings_count + 1 WHERE id = $1',
      [campaignId]
    )

    await publish('new_finding', { findingId, severity, host: affectedHost, title })
    await logger.audit('report_finding', { title, affectedHost, severity, cvssScore }, { findingId }, Date.now() - start, campaignId)

    return { findingId, status: 'recorded' }
  },
})
