'use client'

import { SeverityBadge } from './severity-badge'
import { formatDate } from '@/lib/utils'

interface AlertRow {
  id: string
  timestamp: string
  agentName: string
  ruleDescription: string
  severity: number
  srcIp?: string
  aiTriage?: string
  ruleMitre?: { id: string; technique: string }[]
}

function wazuhSeverityToLabel(level: number): string {
  if (level >= 12) return 'critical'
  if (level >= 8) return 'high'
  if (level >= 5) return 'medium'
  if (level >= 3) return 'low'
  return 'info'
}

export function AlertConsole({ alerts }: { alerts: AlertRow[] }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-border bg-muted text-left text-muted-foreground">
            <th className="px-3 py-2 font-medium">Time</th>
            <th className="px-3 py-2 font-medium">Agent</th>
            <th className="px-3 py-2 font-medium">Rule</th>
            <th className="px-3 py-2 font-medium">Severity</th>
            <th className="px-3 py-2 font-medium">Source IP</th>
            <th className="px-3 py-2 font-medium">MITRE</th>
            <th className="px-3 py-2 font-medium">AI Triage</th>
          </tr>
        </thead>
        <tbody>
          {alerts.map(alert => (
            <tr key={alert.id} className="border-b border-border/50 hover:bg-accent/50 transition-colors">
              <td className="px-3 py-2 font-mono text-muted-foreground whitespace-nowrap">
                {formatDate(alert.timestamp)}
              </td>
              <td className="px-3 py-2">{alert.agentName}</td>
              <td className="px-3 py-2 max-w-xs truncate">{alert.ruleDescription}</td>
              <td className="px-3 py-2">
                <SeverityBadge severity={wazuhSeverityToLabel(alert.severity)} />
              </td>
              <td className="px-3 py-2 font-mono">{alert.srcIp ?? '—'}</td>
              <td className="px-3 py-2">
                {alert.ruleMitre?.map(m => (
                  <span key={m.id} className="mr-1 rounded bg-purple-500/10 px-1.5 py-0.5 text-purple-400 text-[10px]">
                    {m.id}
                  </span>
                ))}
              </td>
              <td className="px-3 py-2">
                {alert.aiTriage && (
                  <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                    alert.aiTriage === 'true_positive' ? 'bg-red-500/10 text-red-400' :
                    alert.aiTriage === 'false_positive' ? 'bg-green-500/10 text-green-400' :
                    'bg-zinc-500/10 text-zinc-400'
                  }`}>
                    {alert.aiTriage.replace('_', ' ')}
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
