'use client'

import type { ReactElement } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

export type ActivityBarDatum = { label: string; value: number; highlight?: boolean }

const FILL_MUTED = '#d4d4d8'
const FILL_ACCENT = '#bef264'

function ActivityTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: ReadonlyArray<{ value?: unknown }>
  label?: string | number
}): ReactElement | null {
  if (!active || !payload?.length) return null
  const raw = payload[0]?.value
  const value = typeof raw === 'number' ? raw : Number(raw)
  return (
    <div className="rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm shadow-lg shadow-zinc-900/10">
      <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Window</p>
      <p className="mt-0.5 text-base font-bold tabular-nums text-zinc-900">{label != null ? String(label) : '—'}</p>
      <p className="mt-2 border-t border-zinc-100 pt-2 text-xs font-medium text-zinc-500">Events</p>
      <p className="text-lg font-bold tabular-nums text-zinc-900">{Number.isFinite(value) ? value : '—'}</p>
    </div>
  )
}

export function ActivityFluxChart({ data }: { data: ActivityBarDatum[] }) {
  return (
    <div className="h-[220px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} barGap={8} margin={{ top: 8, right: 8, left: 4, bottom: 4 }}>
          <CartesianGrid strokeDasharray="4 4" stroke="#e4e4e7" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: '#3f3f46', fontSize: 11, fontWeight: 500 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: '#52525b', fontSize: 11, fontWeight: 500 }}
            axisLine={false}
            tickLine={false}
            width={36}
          />
          <Tooltip
            cursor={{ fill: 'rgba(24, 24, 27, 0.06)' }}
            content={props => <ActivityTooltip {...props} />}
          />
          <Bar dataKey="value" radius={[8, 8, 0, 0]} maxBarSize={40}>
            {data.map(entry => (
              <Cell key={entry.label} fill={entry.highlight ? FILL_ACCENT : FILL_MUTED} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
