import { db } from '@/lib/db'
import { AgentFeed } from '@/components/agent-feed'
import { FindingCard } from '@/components/finding-card'
import { SeverityBadge } from '@/components/severity-badge'
import { formatDate } from '@/lib/utils'
import { notFound } from 'next/navigation'

async function getCampaign(id: string) {
  try {
    const result = await db.query('SELECT * FROM campaigns WHERE id = $1', [id])
    return result.rows[0] ?? null
  } catch {
    return null
  }
}

async function getFindings(campaignId: string) {
  try {
    const result = await db.query(
      'SELECT * FROM findings WHERE campaign_id = $1 ORDER BY cvss_score DESC',
      [campaignId]
    )
    return result.rows
  } catch {
    return []
  }
}

export default async function CampaignDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const campaign = await getCampaign(id)
  if (!campaign) notFound()

  const findings = await getFindings(id)

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{campaign.name}</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Scope: {campaign.target_scope.join(', ')} &middot; Started: {formatDate(campaign.started_at ?? campaign.created_at)}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <SeverityBadge severity={campaign.status} />
          {campaign.status === 'running' && (
            <button className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700">
              Emergency Stop
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Findings</p>
          <p className="text-2xl font-bold mt-1">{campaign.findings_count}</p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Max Risk Level</p>
          <p className="text-2xl font-bold mt-1 capitalize">{campaign.max_risk_level}</p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Status</p>
          <p className="text-2xl font-bold mt-1 capitalize">{campaign.status}</p>
        </div>
      </div>

      {campaign.status === 'running' && (
        <div>
          <h2 className="text-sm font-semibold mb-3">Live Agent Feed</h2>
          <AgentFeed campaignId={id} />
        </div>
      )}

      <div>
        <h2 className="text-sm font-semibold mb-3">Findings ({findings.length})</h2>
        <div className="space-y-3">
          {findings.map((f: Record<string, unknown>) => (
            <FindingCard
              key={f.id as string}
              id={f.id as string}
              title={f.title as string}
              affectedHost={f.affected_host as string}
              affectedService={f.affected_service as string}
              severity={f.severity as string}
              cvssScore={Number(f.cvss_score)}
              cveId={f.cve_id as string | undefined}
              createdAt={String(f.created_at)}
              status={f.status as string}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
