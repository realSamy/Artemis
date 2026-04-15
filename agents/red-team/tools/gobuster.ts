import { FunctionTool } from '@google/adk'
import { z } from 'zod/v4'
import { kesExec } from '../../shared/kes-client.js'
import { GenericParser } from '../parsers/generic-parser.js'
import { createLogger } from '../../shared/logger.js'

const logger = createLogger('red_team_agent')

export const gobusterScanTool = new FunctionTool({
  name: 'gobuster_scan',
  description: 'Run Gobuster for directory and subdomain brute-forcing on a web target.',
  parameters: z.object({
    url: z.string().describe('Target URL to brute-force'),
    mode: z.enum(['dir', 'dns', 'vhost']).optional().describe('Gobuster mode (default: dir)'),
    wordlist: z.string().optional().describe('Path to wordlist file'),
    extensions: z.string().optional().describe("File extensions to search e.g. 'php,html,txt'"),
    extraFlags: z.string().optional().describe('Additional gobuster flags'),
    campaignId: z.string().optional().describe('Current campaign ID'),
  }),
  execute: async ({ url, mode, wordlist, extensions, extraFlags, campaignId }) => {
    const start = Date.now()
    const m = mode ?? 'dir'
    const wl = wordlist ?? '/usr/share/wordlists/dirb/common.txt'
    let command = `gobuster ${m} -u ${url} -w ${wl} -q`

    if (extensions && m === 'dir') command += ` -x ${extensions}`
    if (extraFlags) command += ` ${extraFlags}`

    const result = await kesExec(command, 300)
    const parsed = GenericParser.summarize(result.stdout)

    const discoveries = result.stdout
      .split('\n')
      .filter(l => l.includes('Status:') || l.includes('Found:'))

    await logger.audit('gobuster_scan', { url, mode: m }, { discoveries: discoveries.length }, Date.now() - start, campaignId)

    return {
      discoveries,
      ...parsed,
      rawOutput: result.stdout,
      error: result.returncode !== 0 ? result.stderr : undefined,
    }
  },
})
