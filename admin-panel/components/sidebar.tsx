'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: '◉' },
  { href: '/campaigns', label: 'Campaigns', icon: '⚔' },
  { href: '/alerts', label: 'Alerts', icon: '⚠' },
  { href: '/cve', label: 'CVE Intel', icon: '🛡' },
  { href: '/approvals', label: 'Approvals', icon: '✓' },
  { href: '/topology', label: 'Topology', icon: '◎' },
  { href: '/audit', label: 'Audit Log', icon: '📋' },
]

export function Sidebar() {
  const pathname = usePathname()

  return (
    <aside className="flex h-screen w-64 flex-col border-r border-border bg-card">
      <div className="flex h-16 items-center gap-2 border-b border-border px-6">
        <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center text-sm font-bold text-primary-foreground">
          A
        </div>
        <div>
          <h1 className="text-sm font-bold tracking-wide">ARTEMIS</h1>
          <p className="text-[10px] text-muted-foreground">Security Operations</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 p-3">
        {NAV_ITEMS.map(item => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors',
              pathname.startsWith(item.href)
                ? 'bg-primary/10 text-primary font-medium'
                : 'text-muted-foreground hover:bg-accent hover:text-foreground'
            )}
          >
            <span className="text-base">{item.icon}</span>
            {item.label}
          </Link>
        ))}
      </nav>

      <div className="border-t border-border p-4">
        <p className="text-xs text-muted-foreground">ARTEMIS v1.0.0</p>
      </div>
    </aside>
  )
}
