import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { v4 as uuid } from 'uuid'
import Redis from 'ioredis'

const redis = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379')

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
  const body = await req.json()
  const { name, targetScope, maxRiskLevel, enableCveTesting } = body

  if (!name || !targetScope?.length) {
    return NextResponse.json({ error: 'name and targetScope are required' }, { status: 400 })
  }

  const id = uuid()
  await db.query(
    `INSERT INTO campaigns (id, name, target_scope, max_risk_level, created_by, status)
     VALUES ($1, $2, $3, $4, $5, 'queued')`,
    [id, name, targetScope, maxRiskLevel ?? 'high', 'admin@artemis.local']
  )

  await redis.rpush(
    'queue:campaign_requests',
    JSON.stringify({
      name,
      targetScope,
      maxRiskLevel: maxRiskLevel ?? 'high',
      enableCveTesting: enableCveTesting ?? true,
    })
  )

  return NextResponse.json({ id, status: 'queued', enableCveTesting: enableCveTesting ?? true }, { status: 201 })
}
