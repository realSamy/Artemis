import dotenv from 'dotenv'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: resolve(__dirname, '../../../.env') })

if (process.env.WAZUH_VERIFY_SSL === 'false') {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'
}

const [{ InMemoryRunner }, { createUserContent }, { blueTeamAgent }, { createLogger }] =
  await Promise.all([
    import('@google/adk'),
    import('@google/genai'),
    import('./index.js'),
    import('../shared/logger.js'),
  ])

const logger = createLogger('blue_team_runner')
const POLL_INTERVAL_MS = 60_000

async function runMonitoringCycle(runner: InstanceType<typeof InMemoryRunner>, sessionId: string, userId: string) {
  const message = createUserContent(
    'Run a monitoring cycle: fetch recent Wazuh alerts (severity >= 6, last 5 minutes), correlate them, classify incidents, and suggest detection improvements.'
  )

  for await (const event of runner.runAsync({
    userId,
    sessionId,
    newMessage: message,
  })) {
    if (event.content?.parts?.length) {
      for (const part of event.content.parts) {
        if ('text' in part && part.text) {
          logger.info(`Blue Team: ${part.text}`)
        }
      }
    }
  }
}

async function main() {
  logger.info('Starting Blue Team Agent — continuous monitoring mode')

  const runner = new InMemoryRunner({
    agent: blueTeamAgent,
    appName: 'artemis-blueteam',
  })

  const session = await runner.sessionService.createSession({
    appName: 'artemis-blueteam',
    userId: 'system',
  })

  logger.info(`Session created: ${session.id}. Polling every ${POLL_INTERVAL_MS / 1000}s`)

  while (true) {
    try {
      await runMonitoringCycle(runner, session.id, session.userId)
    } catch (err) {
      logger.error('Monitoring cycle failed', { error: String(err) })
    }
    await new Promise(r => setTimeout(r, POLL_INTERVAL_MS))
  }
}

main().catch((err) => {
  logger.error('Blue Team runner failed', { error: String(err) })
  process.exit(1)
})
