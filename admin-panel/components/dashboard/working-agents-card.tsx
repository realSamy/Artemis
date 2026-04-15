import { Cpu, MoreHorizontal } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { getAgentLaneStatus } from '@/lib/agent-activity'

export async function WorkingAgentsCard() {
  const lanes = await getAgentLaneStatus()
  const busyCount = lanes.filter(l => l.state === 'busy').length

  return (
    <Card className="relative overflow-hidden">
      <button
        type="button"
        className="absolute right-5 top-5 rounded-full p-1.5 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-600"
        aria-label="Card menu"
      >
        <MoreHorizontal className="h-5 w-5" />
      </button>
      <CardHeader className="pb-2 pr-12">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <CardTitle className="text-lg">Working agents</CardTitle>
            <CardDescription>
              Inferred from audit log in the last 5 minutes (recent tool completions).
            </CardDescription>
          </div>
          <div className="text-right">
            <p className="text-3xl font-bold tabular-nums tracking-tight text-zinc-900">{busyCount}</p>
            <p className="text-xs font-medium text-zinc-500">lanes active</p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex flex-wrap items-center justify-center gap-3 py-2">
          {lanes.map((lane, i) => {
            const colors = ['bg-violet-400', 'bg-zinc-900', 'bg-[#bef264]', 'bg-sky-400']
            const c = colors[i % colors.length]
            const scale = lane.state === 'busy' ? 'scale-100 opacity-100' : 'scale-90 opacity-35'
            return (
              <div
                key={lane.id}
                className={`h-16 w-16 rounded-full ${c} shadow-lg transition-transform ${scale}`}
                title={lane.label}
              />
            )
          })}
        </div>
        <div className="space-y-3">
          {lanes.map((lane, i) => {
            const pct = lane.state === 'busy' ? 100 : 12
            const barColors = ['#a78bfa', '#18181b', '#bef264', '#38bdf8']
            return (
              <div key={lane.id} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs font-medium">
                  <span className="flex items-center gap-2 text-zinc-600">
                    <Cpu className="h-3.5 w-3.5 text-zinc-400" aria-hidden />
                    {lane.label}
                    <span
                      className={
                        lane.state === 'busy'
                          ? 'rounded-full bg-lime-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-lime-900'
                          : 'rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-zinc-500'
                      }
                    >
                      {lane.state === 'busy' ? 'Busy' : 'Free'}
                    </span>
                  </span>
                  <span className="truncate text-right text-zinc-500">
                    {lane.lastTool ? (
                      <span className="font-mono text-[11px] text-zinc-800">{lane.lastTool}</span>
                    ) : (
                      '—'
                    )}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-zinc-100">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${pct}%`, backgroundColor: barColors[i % barColors.length] }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}
