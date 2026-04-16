import dotenv from 'dotenv'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: resolve(__dirname, '../../../.env') })
import { setupTelemetry } from '../shared/telemetry.js'
setupTelemetry('campaign-handler');
// Do not exit the process on stray rejections — that leaves Redis jobs stuck and campaigns "queued" forever.
// Log loudly so you can fix the root cause without killing the consumer loop.
process.on('uncaughtException', (err) => {
  console.error(`[campaign_handler] Uncaught exception (process continues): ${err.stack ?? err}`)
})

process.on('unhandledRejection', (reason) => {
  console.error(`[campaign_handler] Unhandled rejection (process continues): ${reason}`)
})

const [
  { InMemoryRunner },
  { createUserContent },
  { orchestratorAgent },
  { createLogger },
  redisMod,
  { db },
] = await Promise.all([
  import('@google/adk'),
  import('@google/genai'),
  import('./index.js'),
  import('../shared/logger.js'),
  import('../shared/redis-client.js'),
  import('../shared/db-client.js'),
])

const { popJob, publish } = redisMod

const logger = createLogger('campaign_handler')

const MAX_RETRIES = 5
const BASE_RETRY_MS = 65_000

function parseRetryDelay(msg: string): number {
  const match = /retry in ([\d.]+)s/i.exec(msg)
  if (match) return Math.ceil(parseFloat(match[1]) * 1000) + 2000
  return BASE_RETRY_MS
}

async function processCampaignRequest(
  runner: InstanceType<typeof InMemoryRunner>,
  campaign: {
    campaignId?: string
    name: string
    targetScope: string[]
    maxRiskLevel: string
    enableCveTesting: boolean
  }
) {
  logger.info(`Processing campaign: ${campaign.name}`, {
    scope: campaign.targetScope,
    campaignId: campaign.campaignId,
  })

  const cid = campaign.campaignId?.trim()
  const idLine = cid
    ? `- Campaign ID (already in PostgreSQL, queued from admin): **${cid}** — use this **campaignId** on create_campaign adoption, update_campaign, close_campaign, and tell sub-agents to pass it to report_finding and other tools.`
    : ''

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    // Fresh session per attempt to avoid broken context from partial 429 runs
    const session = await runner.sessionService.createSession({
      appName: 'artemis',
      userId: 'system',
    })
    logger.info(`Attempt ${attempt}/${MAX_RETRIES} — session: ${session.id}`)

    const message = createUserContent(
      `Start a new security assessment campaign with the following parameters:
- Name: ${campaign.name}
- Target Scope: ${campaign.targetScope.join(', ')}
- Max Risk Level: ${campaign.maxRiskLevel}
- CVE Testing: ${campaign.enableCveTesting ? 'enabled' : 'disabled'}
${idLine}

Execute the full campaign workflow: run CVE intelligence, then perform penetration testing on all targets in scope. Monitor blue team detections throughout.
The campaign is ALREADY CREATED and MARKED RUNNING. DO NOT call create_campaign() or update_campaign() to start it.
When everything is fully finished, call close_campaign() with a detailed summary.

IMPORTANT: You MUST use your tools. Start by delegating to your sub-agents using the agent tools. Do NOT just respond with text.`
    )

    logger.info('Sending message to orchestrator agent...')
    let eventCount = 0
    let rateLimited = false
    let retryDelay = BASE_RETRY_MS
    const startTime = Date.now()

    for await (const event of runner.runAsync({
      userId: session.userId,
      sessionId: session.id,
      newMessage: message,
    })) {
      eventCount++
      const author = event.author ?? 'unknown'
      const invId = event.invocationId ?? ''

      const ev = event as unknown as Record<string, unknown>
      if (ev.errorCode || ev.errorMessage) {
        const msg = String(ev.errorMessage ?? '')
        logger.error(`[${author}] API ERROR: code=${ev.errorCode} msg=${msg}`)
        if (String(ev.errorCode) === '429' || msg.includes('exhausted')) {
          rateLimited = true
          retryDelay = parseRetryDelay(msg)
        }
        continue
      }

      if (event.content?.parts?.length) {
        for (const part of event.content.parts) {
          if ('text' in part && part.text) {
            logger.info(`[${author}] ${part.text}`)
          }
          if ('functionCall' in part && part.functionCall) {
            const fc = part.functionCall as { name: string; args?: Record<string, unknown> }
            logger.info(`[${author}] TOOL CALL → ${fc.name}(${JSON.stringify(fc.args ?? {}).slice(0, 200)})`)
          }
          if ('functionResponse' in part && part.functionResponse) {
            const fr = part.functionResponse as { name: string; response?: unknown }
            const respStr = JSON.stringify(fr.response ?? {}).slice(0, 300)
            logger.info(`[${author}] TOOL RESULT ← ${fr.name}: ${respStr}`)
          }
        }
      }

      if (event.actions) {
        const actions = event.actions as unknown as Record<string, unknown>
        if (actions.transferToAgent) {
          logger.info(`[${author}] TRANSFER → agent: ${actions.transferToAgent}`)
        }
      }

      if (eventCount % 10 === 0) {
        const elapsed = ((Date.now() - startTime) / 1000).toFixed(1)
        logger.info(`Progress: ${eventCount} events, ${elapsed}s elapsed (invocation: ${invId})`)
      }
    }

    const totalTime = ((Date.now() - startTime) / 1000).toFixed(1)

    if (!rateLimited) {
      logger.info(`Campaign "${campaign.name}" complete — ${eventCount} events in ${totalTime}s`)
      return
    }

    if (attempt < MAX_RETRIES) {
      const waitSec = Math.ceil(retryDelay / 1000)
      logger.warn(
        `Campaign "${campaign.name}" hit 429 on attempt ${attempt}. ` +
          `Waiting ${waitSec}s before retry ${attempt + 1}/${MAX_RETRIES}...`,
      )
      await new Promise(r => setTimeout(r, retryDelay))
    } else {
      logger.error(
        `Campaign "${campaign.name}" FAILED after ${MAX_RETRIES} attempts due to persistent Gemini rate limits. ` +
          `Consider using GEMINI_MODEL=gemini-2.5-flash in .env for higher free-tier limits (10 RPM vs 5 RPM).`,
      )
    }
  }
}

async function main() {
  logger.info('Starting ARTEMIS Campaign Handler — BLPOP on queue:campaign_requests', {
    redis: process.env.REDIS_URL?.replace(/:[^:@/]+@/, ':****@') ?? '(default localhost)',
    hint: 'If campaigns stay queued, ensure this process is running (host: npm run start:agents, Docker: agents service).',
  })

  const runner = new InMemoryRunner({
    agent: orchestratorAgent,
    appName: 'artemis',
  })
  logger.info('InMemoryRunner created')

  logger.info('Entering job loop...')
  while (true) {
    try {
      const job = await popJob<{
        campaignId?: string
        name: string
        targetScope: string[]
        maxRiskLevel: string
        enableCveTesting: boolean
      }>('queue:campaign_requests', 5)

      if (job) {
        logger.info(`Job received: ${JSON.stringify(job)}`)
        const cid = job.campaignId?.trim()
        const previousActive = process.env.ARTEMIS_ACTIVE_CAMPAIGN_ID
        try {
          if (cid) {
            process.env.ARTEMIS_ACTIVE_CAMPAIGN_ID = cid
            await db.query(
              `UPDATE campaigns
               SET status = 'running', started_at = COALESCE(started_at, NOW()), max_risk_level = COALESCE($2::text, max_risk_level)
               WHERE id = $1`,
              [cid, job.maxRiskLevel]
            )
            await publish('campaign_status', {
              campaignId: cid,
              status: 'running',
              message: `Campaign "${job.name}" picked up from Redis queue`,
            })
            logger.info('Marked campaign running', { campaignId: cid })
          }
          await processCampaignRequest(runner, job)
        } finally {
          if (cid) {
            if (previousActive !== undefined && previousActive.length > 0) {
              process.env.ARTEMIS_ACTIVE_CAMPAIGN_ID = previousActive
            } else {
              delete process.env.ARTEMIS_ACTIVE_CAMPAIGN_ID
            }
          }
        }
      }
    } catch (err) {
      logger.error('Campaign handler error', { error: String(err), stack: (err as Error).stack })
      await new Promise(r => setTimeout(r, 5000))
    }
  }
}

main().catch((err) => {
  console.error(`Campaign handler fatal: ${(err as Error).stack ?? err}`)
  process.exit(1)
})
