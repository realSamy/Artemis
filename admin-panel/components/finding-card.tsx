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
    <div className="space-y-3 rounded-[1.25rem] border border-zinc-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.06)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-semibold text-zinc-900">{title}</h3>
          <p className="mt-0.5 text-xs text-zinc-500">
            {affectedHost} &middot; {affectedService}
          </p>
        </div>
        <SeverityBadge severity={severity} />
      </div>

      <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-500">
        <span className="font-mono font-medium text-zinc-700">CVSS {cvssScore.toFixed(1)}</span>
        {cveId && (
          <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-mono text-[11px] text-zinc-800">
            {cveId}
          </span>
        )}
        <span
          className={
            status === 'open'
              ? 'font-medium text-amber-700'
              : status === 'remediated'
                ? 'font-medium text-emerald-700'
                : 'font-medium text-zinc-600'
          }
        >
          {status}
        </span>
        <span className="ml-auto tabular-nums text-zinc-400">{formatDate(createdAt)}</span>
      </div>
    </div>
  )
}
