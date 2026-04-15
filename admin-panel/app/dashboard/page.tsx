import { db } from '@/lib/db'
import { SeverityPie } from '@/components/charts/severity-pie'
import { AlertTimeline } from '@/components/charts/alert-timeline'

async function getStats() {
  try {
    const [campaigns, findings, incidents, cveQueue] = await Promise.all([
      db.query("SELECT status, COUNT(*)::int as count FROM campaigns GROUP BY status"),
      db.query("SELECT severity, COUNT(*)::int as count FROM findings GROUP BY severity"),
      db.query("SELECT status, COUNT(*)::int as count FROM incidents GROUP BY status"),
      db.query("SELECT status, COUNT(*)::int as count FROM cve_queue GROUP BY status"),
    ])
    return {
      campaigns: campaigns.rows,
      findings: findings.rows,
      incidents: incidents.rows,
      cveQueue: cveQueue.rows,
    }
  } catch {
    return {
      campaigns: [],
      findings: [
        { severity: 'critical', count: 1 },
        { severity: 'high', count: 1 },
        { severity: 'medium', count: 1 },
      ],
      incidents: [],
      cveQueue: [],
    }
  }
}

export default async function DashboardPage() {
  const stats = await getStats()

  const severityData = stats.findings.map((f: { severity: string; count: number }) => ({
    name: f.severity,
    value: f.count,
  }))

  const mockTimeline = Array.from({ length: 24 }, (_, i) => ({
    hour: `${i}:00`,
    alerts: Math.floor(Math.random() * 20),
  }))

  const activeCampaigns = stats.campaigns
    .filter((c: { status: string }) => c.status === 'running')
    .reduce((acc: number, c: { count: number }) => acc + c.count, 0)

  const totalFindings = stats.findings
    .reduce((acc: number, f: { count: number }) => acc + f.count, 0)

  const openIncidents = stats.incidents
    .filter((i: { status: string }) => i.status === 'open' || i.status === 'investigating')
    .reduce((acc: number, i: { count: number }) => acc + i.count, 0)

  const cveQueued = stats.cveQueue
    .filter((c: { status: string }) => c.status === 'queued' || c.status === 'new')
    .reduce((acc: number, c: { count: number }) => acc + c.count, 0)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground mt-1">ARTEMIS Security Operations Overview</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Active Campaigns" value={activeCampaigns} color="text-primary" />
        <StatCard label="Total Findings" value={totalFindings} color="text-orange-500" />
        <StatCard label="Open Incidents" value={openIncidents} color="text-red-500" />
        <StatCard label="CVEs Queued" value={cveQueued} color="text-yellow-500" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="text-sm font-semibold mb-4">Finding Severity Distribution</h2>
          <SeverityPie data={severityData} />
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="text-sm font-semibold mb-4">Alert Volume (24h)</h2>
          <AlertTimeline data={mockTimeline} />
        </div>
      </div>
    </div>
  )
}

function StatCard({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`text-3xl font-bold mt-1 ${color}`}>{value}</p>
    </div>
  )
}
