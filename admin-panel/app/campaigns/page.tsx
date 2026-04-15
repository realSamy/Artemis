import Link from 'next/link'
import { db } from '@/lib/db'
import { SeverityBadge } from '@/components/severity-badge'
import { formatDate } from '@/lib/utils'

async function getCampaigns() {
  try {
    const result = await db.query(
      'SELECT * FROM campaigns ORDER BY created_at DESC LIMIT 50'
    )
    return result.rows
  } catch {
    return []
  }
}

export default async function CampaignsPage() {
  const campaigns = await getCampaigns()

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Campaigns</h1>
          <p className="text-sm text-muted-foreground mt-1">Security assessment campaigns</p>
        </div>
        <Link
          href="/campaigns/new"
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          New Campaign
        </Link>
      </div>

      <div className="space-y-3">
        {campaigns.length === 0 && (
          <p className="text-sm text-muted-foreground py-8 text-center">No campaigns yet. Create your first campaign to get started.</p>
        )}
        {campaigns.map((c: Record<string, unknown>) => (
          <Link
            key={c.id as string}
            href={`/campaigns/${c.id}`}
            className="flex items-center justify-between rounded-lg border border-border bg-card p-4 hover:bg-accent/50 transition-colors"
          >
            <div>
              <h3 className="text-sm font-semibold">{c.name as string}</h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Scope: {(c.target_scope as string[]).join(', ')}
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="text-muted-foreground">{c.findings_count as number} findings</span>
              <SeverityBadge severity={c.status as string} />
              <span className="text-muted-foreground">{formatDate(c.created_at as string)}</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
