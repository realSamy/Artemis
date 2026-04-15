import { FunctionTool } from '@google/adk'
import { z } from 'zod/v4'
import { kesExec } from '../../shared/kes-client.js'
import { NucleiParser } from '../parsers/nuclei-parser.js'
import { createLogger } from '../../shared/logger.js'

const logger = createLogger('red_team_agent')

export const nucleiScanTool = new FunctionTool({
  name: 'nuclei_scan',
  description: 'Run a Nuclei template-based vulnerability scan against a target.',
  parameters: z.object({
    target: z.string().describe('Target URL or host to scan'),
    templates: z.string().optional().describe("Template directory or specific template e.g. 'cves/' or 'cves/2021/CVE-2021-41773.yaml'"),
    severity: z.string().optional().describe("Filter by severity e.g. 'critical,high'"),
    extraFlags: z.string().optional().describe('Additional nuclei flags'),
    campaignId: z.string().optional().describe('Current campaign ID'),
  }),
  execute: async ({ target, templates, severity, extraFlags, campaignId }) => {
    const start = Date.now()
    let command = `nuclei -u ${target} -jsonl -silent`

    if (templates) command += ` -t ${templates}`
    if (severity) command += ` -severity ${severity}`
    if (extraFlags) command += ` ${extraFlags}`

    const result = await kesExec(command, 300)
    const findings = NucleiParser.parseJsonl(result.stdout)

    await logger.audit('nuclei_scan', { target, templates, severity }, { findings: findings.length }, Date.now() - start, campaignId)

    return {
      findings,
      totalFindings: findings.length,
      rawOutput: result.stdout,
      error: result.returncode !== 0 ? result.stderr : undefined,
    }
  },
})
