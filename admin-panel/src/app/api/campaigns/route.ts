import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { v4 as uuid } from 'uuid'
import { ensureRedisConnected } from '@/lib/redis-client'
import { auth } from '@/lib/auth'

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl
  const page = parseInt(searchParams.get('page') ?? '1', 10)
  const limit = parseInt(searchParams.get('limit') ?? '20', 10)
  const offset = (page - 1) * limit

  const result = await db.query(
    'SELECT * FROM campaigns ORDER BY created_at DESC LIMIT $1 OFFSET $2',
    [limit, offset]
  )
  const total = await db.query('SELECT COUNT(*)::int as count FROM campaigns')

  return NextResponse.json({
    campaigns: result.rows,
    total: total.rows[0].count,
    page,
    limit,
  })
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const createdBy = session.user.email || (session.user as any).username || session.user.name || 'unknown'

  const body = await req.json()
  const { name, targetScope, maxRiskLevel, enableCveTesting } = body

  if (!name || !targetScope?.length) {
    return NextResponse.json({ error: 'name and targetScope are required' }, { status: 400 })
  }

  const id = uuid()
  await db.query(
    `INSERT INTO campaigns (id, name, target_scope, max_risk_level, created_by, status)
     VALUES ($1, $2, $3, $4, $5, 'queued')`,
    [id, name, targetScope, maxRiskLevel ?? 'high', createdBy]
  )

  const payload = {
    campaignId: id,
    name,
    targetScope,
    maxRiskLevel: maxRiskLevel ?? 'high',
    enableCveTesting: enableCveTesting ?? true,
    createdBy,
  }

  try {
    const redis = await ensureRedisConnected()
    await redis.rpush('queue:campaign_requests', JSON.stringify(payload))
  } catch (err) {
    console.error('[campaigns] Redis rpush failed:', err)
    try {
      await db.query('DELETE FROM campaigns WHERE id = $1', [id])
    } catch (delErr) {
      console.error('[campaigns] Rollback delete failed:', delErr)
    }
    return NextResponse.json(
      {
        error:
          'Could not queue campaign for processing. Start Redis and set REDIS_URL (e.g. redis://localhost:6379), or use the same Redis as the campaign-handler.',
        detail: err instanceof Error ? err.message : String(err),
      },
      { status: 503 }
    )
  }

  return NextResponse.json({ id, status: 'queued', enableCveTesting: enableCveTesting ?? true }, { status: 201 })
}
