import { db } from '@/lib/db'
import { formatDate } from '@/lib/utils'

async function getAuditLog() {
  try {
    const result = await db.query(
      'SELECT * FROM audit_log ORDER BY timestamp DESC LIMIT 100'
    )
    return result.rows
  } catch {
    return []
  }
}

export default async function AuditPage() {
  const logs = await getAuditLog()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Audit Log</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Immutable record of all agent actions and decisions
        </p>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-border bg-muted text-left text-muted-foreground">
              <th className="px-3 py-2 font-medium">Timestamp</th>
              <th className="px-3 py-2 font-medium">Agent</th>
              <th className="px-3 py-2 font-medium">Tool</th>
              <th className="px-3 py-2 font-medium">Duration</th>
              <th className="px-3 py-2 font-medium">Input</th>
              <th className="px-3 py-2 font-medium">Output</th>
            </tr>
          </thead>
          <tbody>
            {logs.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-8 text-center text-muted-foreground">
                  No audit entries yet
                </td>
              </tr>
            )}
            {logs.map((log: Record<string, unknown>) => (
              <tr key={log.id as string} className="border-b border-border/50 hover:bg-accent/50 transition-colors">
                <td className="px-3 py-2 font-mono text-muted-foreground whitespace-nowrap">
                  {formatDate(log.timestamp as string)}
                </td>
                <td className="px-3 py-2 text-purple-400">{log.agent_name as string}</td>
                <td className="px-3 py-2 font-mono">{log.tool_name as string}</td>
                <td className="px-3 py-2 text-muted-foreground">{log.duration_ms as number}ms</td>
                <td className="px-3 py-2 max-w-xs">
                  <pre className="truncate text-zinc-400">
                    {JSON.stringify(log.input, null, 0).slice(0, 80)}
                  </pre>
                </td>
                <td className="px-3 py-2 max-w-xs">
                  <pre className="truncate text-zinc-400">
                    {JSON.stringify(log.output, null, 0).slice(0, 80)}
                  </pre>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
