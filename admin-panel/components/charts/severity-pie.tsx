'use client'

import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts'

interface SeverityData {
  name: string
  value: number
}

const COLORS: Record<string, string> = {
  critical: '#dc2626',
  high: '#ea580c',
  medium: '#ca8a04',
  low: '#16a34a',
  info: '#2563eb',
}

export function SeverityPie({ data }: { data: SeverityData[] }) {
  return (
    <div className="h-56">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={52}
            outerRadius={76}
            paddingAngle={4}
            dataKey="value"
            nameKey="name"
            stroke="none"
          >
            {data.map(entry => (
              <Cell key={entry.name} fill={COLORS[entry.name] ?? '#a1a1aa'} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              backgroundColor: '#18181b',
              border: 'none',
              borderRadius: '12px',
              fontSize: '12px',
            }}
            itemStyle={{ color: '#fafafa' }}
            labelStyle={{ color: '#a1a1aa' }}
          />
          <Legend
            wrapperStyle={{ fontSize: '12px', color: '#71717a', paddingTop: '8px' }}
            formatter={value => <span className="capitalize text-zinc-600">{value}</span>}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  )
}
