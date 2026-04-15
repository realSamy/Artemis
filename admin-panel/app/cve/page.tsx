import { db } from '@/lib/db'
import { SeverityBadge } from '@/components/severity-badge'

async function getCVEQueue() {
  try {
    const result = await db.query(
      'SELECT * FROM cve_queue ORDER BY cvss_score DESC LIMIT 50'
    )
    return result.rows
  } catch {
    return []
  }
}

const statusColors: Record<string, string> = {
  new: 'bg-blue-500/10 text-blue-400',
  assessing: 'bg-yellow-500/10 text-yellow-400',
  queued: 'bg-purple-500/10 text-purple-400',
  testing: 'bg-orange-500/10 text-orange-400',
  tested: 'bg-green-500/10 text-green-400',
  not_applicable: 'bg-zinc-500/10 text-zinc-400',
}

export default async function CVEPage() {
  const cveQueue = await getCVEQueue()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">CVE Intelligence</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Vulnerability intelligence pipeline: New CVEs, PoC availability, and exploit testing status
        </p>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-border bg-muted text-left text-muted-foreground">
              <th className="px-3 py-2 font-medium">CVE ID</th>
              <th className="px-3 py-2 font-medium">CVSS</th>
              <th className="px-3 py-2 font-medium">Description</th>
              <th className="px-3 py-2 font-medium">PoC</th>
              <th className="px-3 py-2 font-medium">Applicable Hosts</th>
              <th className="px-3 py-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {cveQueue.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-8 text-center text-muted-foreground">
                  No CVEs in queue. The CVE Intel Agent runs every 6 hours.
                </td>
              </tr>
            )}
            {cveQueue.map((cve: Record<string, unknown>) => (
              <tr key={cve.cve_id as string} className="border-b border-border/50 hover:bg-accent/50 transition-colors">
                <td className="px-3 py-2 font-mono font-semibold">
                  <a
                    href={`https://nvd.nist.gov/vuln/detail/${cve.cve_id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    {cve.cve_id as string}
                  </a>
                </td>
                <td className="px-3 py-2">
                  <SeverityBadge severity={Number(cve.cvss_score) >= 9 ? 'critical' : Number(cve.cvss_score) >= 7 ? 'high' : 'medium'} />
                  <span className="ml-1 font-mono">{Number(cve.cvss_score).toFixed(1)}</span>
                </td>
                <td className="px-3 py-2 max-w-xs truncate">{cve.description as string}</td>
                <td className="px-3 py-2">
                  {cve.poc_url ? (
                    <a href={cve.poc_url as string} target="_blank" rel="noopener noreferrer" className="text-green-400 hover:underline">
                      {cve.poc_source as string} {cve.poc_stars ? `(${cve.poc_stars}★)` : ''}
                    </a>
                  ) : (
                    <span className="text-zinc-500">—</span>
                  )}
                </td>
                <td className="px-3 py-2 font-mono">
                  {(cve.applicable_hosts as string[])?.length ?? 0}
                </td>
                <td className="px-3 py-2">
                  <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${statusColors[cve.status as string] ?? ''}`}>
                    {(cve.status as string).replace('_', ' ')}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
