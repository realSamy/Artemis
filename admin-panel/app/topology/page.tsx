import { db } from '@/lib/db'
import { TopologyMap } from '@/components/topology-map'

async function getTopology() {
  try {
    const hosts = await db.query('SELECT ip, hostname, os, open_ports FROM network_hosts')
    const findings = await db.query(
      'SELECT affected_host, COUNT(*)::int as count, MAX(severity) as max_severity FROM findings GROUP BY affected_host'
    )

    const findingMap = new Map<string, { count: number; maxSeverity: string }>()
    for (const f of findings.rows) {
      findingMap.set(f.affected_host, { count: f.count, maxSeverity: f.max_severity })
    }

    const nodes = hosts.rows.map((h: Record<string, unknown>) => ({
      id: h.ip as string,
      label: (h.hostname as string) ?? (h.ip as string),
      os: h.os as string,
      ports: h.open_ports as unknown[],
      findingsCount: findingMap.get(h.ip as string)?.count ?? 0,
      maxSeverity: findingMap.get(h.ip as string)?.maxSeverity ?? 'clean',
    }))

    return { nodes }
  } catch {
    return { nodes: [] }
  }
}

export default async function TopologyPage() {
  const { nodes } = await getTopology()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Network Topology</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Discovered hosts and their vulnerability status
        </p>
      </div>

      <div className="rounded-lg border border-border bg-card p-4 min-h-[500px]">
        <TopologyMap nodes={nodes} />
      </div>
    </div>
  )
}
