import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  await db.query(
    "UPDATE approval_requests SET status = 'approved', responded_at = NOW(), responded_by = 'admin' WHERE id = $1",
    [id]
  )

  return NextResponse.json({ id, status: 'approved' })
}
