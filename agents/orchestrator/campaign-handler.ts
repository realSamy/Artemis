import dotenv from 'dotenv'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: resolve(__dirname, '../../../.env') })

process.on('uncaughtException', (err) => {
  console.error(`[FATAL] Uncaught exception: ${err.stack ?? err}`)
  process.exit(99)
})

process.on('unhandledRejection', (reason) => {
  console.error(`[FATAL] Unhandled rejection: ${reason}`)
  process.exit(98)
})

const [
  { InMemoryRunner },
  { createUserContent },
  { orchestratorAgent },
  { createLogger },
  { popJob },
] = await Promise.all([
  import('@google/adk'),
  import('@google/genai'),
  import('./index.js'),
  import('../shared/logger.js'),
  import('../shared/redis-client.js'),
])

const logger = createLogger('campaign_handler')

async function processCampaignRequest(
  runner: InstanceType<typeof InMemoryRunner>,
  sessionId: string,
  userId: string,
  campaign: { name: string; targetScope: string[]; maxRiskLevel: string; enableCveTesting: boolean }
) {
  logger.info(`Processing campaign: ${campaign.name}`, { scope: campaign.targetScope })

  const message = createUserContent(
    `Start a new security assessment campaign with the following parameters:
- Name: ${campaign.name}
- Target Scope: ${campaign.targetScope.join(', ')}
- Max Risk Level: ${campaign.maxRiskLevel}
- CVE Testing: ${campaign.enableCveTesting ? 'enabled' : 'disabled'}

Execute the full campaign workflow: create the campaign, run CVE intelligence, then perform penetration testing on all targets in scope. Monitor blue team detections throughout.`
  )

  for await (const event of runner.runAsync({
    userId,
    sessionId,
    newMessage: message,
  })) {
    if (event.content?.parts?.length) {
      for (const part of event.content.parts) {
        if ('text' in part && part.text) {
          logger.info(`Orchestrator: ${part.text}`)
        }
      }
    }
  }

  logger.info(`Campaign "${campaign.name}" processing complete`)
}

async function main() {
  logger.info('Starting ARTEMIS Campaign Handler — listening for campaign requests')

  logger.info('Creating InMemoryRunner...')
  const runner = new InMemoryRunner({
    agent: orchestratorAgent,
    appName: 'artemis',
  })

  logger.info('Creating session...')
  const session = await runner.sessionService.createSession({
    appName: 'artemis',
    userId: 'system',
  })
  logger.info(`Session created: ${session.id}`)

  logger.info('Entering job loop...')
  while (true) {
    try {
      const job = await popJob<{
        name: string
        targetScope: string[]
        maxRiskLevel: string
        enableCveTesting: boolean
      }>('queue:campaign_requests', 5)

      if (job) {
        logger.info(`Job received: ${JSON.stringify(job)}`)
        await processCampaignRequest(runner, session.id, session.userId, job)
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
