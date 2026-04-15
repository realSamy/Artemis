import { SeverityBadge } from './severity-badge'
import { formatDate } from '@/lib/utils'

interface FindingCardProps {
  id: string
  title: string
  affectedHost: string
  affectedService: string
  severity: string
  cvssScore: number
  cveId?: string
  createdAt: string
  status: string
}

export function FindingCard({
  title, affectedHost, affectedService, severity, cvssScore, cveId, createdAt, status,
}: FindingCardProps) {
  return (
    <div className="rounded-lg border border-border bg-card p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold truncate">{title}</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            {affectedHost} &middot; {affectedService}
          </p>
        </div>
        <SeverityBadge severity={severity} />
      </div>

      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        <span className="font-mono">CVSS {cvssScore.toFixed(1)}</span>
        {cveId && (
          <span className="rounded bg-accent px-1.5 py-0.5 font-mono">{cveId}</span>
        )}
        <span className={status === 'open' ? 'text-yellow-500' : 'text-green-500'}>
          {status}
        </span>
        <span className="ml-auto">{formatDate(createdAt)}</span>
      </div>
    </div>
  )
}
