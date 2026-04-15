import { FunctionTool } from '@google/adk'
import { z } from 'zod/v4'
import { kesExec } from '../../shared/kes-client.js'
import { GenericParser } from '../parsers/generic-parser.js'
import { createLogger } from '../../shared/logger.js'

const logger = createLogger('red_team_agent')

export const niktoScanTool = new FunctionTool({
  name: 'nikto_scan',
  description: 'Run a Nikto web server vulnerability scanner against a target.',
  parameters: z.object({
    target: z.string().describe('Target URL or host:port to scan'),
    tuning: z.string().optional().describe('Nikto scan tuning options'),
    extraFlags: z.string().optional().describe('Additional nikto flags'),
    campaignId: z.string().optional().describe('Current campaign ID'),
  }),
  execute: async ({ target, tuning, extraFlags, campaignId }) => {
    const start = Date.now()
    let command = `nikto -h ${target} -Format txt`

    if (tuning) command += ` -Tuning ${tuning}`
    if (extraFlags) command += ` ${extraFlags}`

    const result = await kesExec(command, 300)
    const parsed = GenericParser.summarize(result.stdout)

    await logger.audit('nikto_scan', { target }, { findingsCount: parsed.keyFindings.length }, Date.now() - start, campaignId)

    return {
      ...parsed,
      rawOutput: result.stdout,
      error: result.returncode !== 0 ? result.stderr : undefined,
    }
  },
})
