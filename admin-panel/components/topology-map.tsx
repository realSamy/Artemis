'use client'

interface TopologyNode {
  id: string
  label: string
  os: string
  ports: unknown[]
  findingsCount: number
  maxSeverity: string
}

function severityNodeColor(severity: string): string {
  switch (severity) {
    case 'critical': return '#ef4444'
    case 'high': return '#f97316'
    case 'medium': return '#eab308'
    case 'low': return '#22c55e'
    default: return '#3b82f6'
  }
}

export function TopologyMap({ nodes }: { nodes: TopologyNode[] }) {
  if (nodes.length === 0) {
    return (
      <div className="flex items-center justify-center h-96 text-muted-foreground">
        No hosts discovered yet. Run a campaign to populate the network topology.
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {nodes.map(node => (
        <div
          key={node.id}
          className="rounded-lg border border-border bg-zinc-900 p-4 space-y-2"
        >
          <div className="flex items-center gap-2">
            <div
              className="h-3 w-3 rounded-full"
              style={{ backgroundColor: severityNodeColor(node.maxSeverity) }}
            />
            <span className="font-mono text-sm font-semibold">{node.id}</span>
          </div>

          {node.label !== node.id && (
            <p className="text-xs text-muted-foreground">{node.label}</p>
          )}

          {node.os && (
            <p className="text-xs text-zinc-400">OS: {node.os}</p>
          )}

          <p className="text-xs">
            <span className="text-muted-foreground">Ports:</span>{' '}
            <span className="font-mono">{(node.ports as Array<{ port: number }>).map(p => p.port).join(', ')}</span>
          </p>

          <p className="text-xs">
            <span className="text-muted-foreground">Findings:</span>{' '}
            <span className={node.findingsCount > 0 ? 'text-red-400 font-semibold' : 'text-green-400'}>
              {node.findingsCount}
            </span>
          </p>
        </div>
      ))}
    </div>
  )
}
