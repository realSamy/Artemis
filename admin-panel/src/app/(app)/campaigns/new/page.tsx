'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Crosshair, Info, ListChecks, Radar, ScanLine, Zap, Flame, ShieldOff, CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

const fieldBase =
  'w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 shadow-sm transition-colors placeholder:text-zinc-400 focus:border-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 disabled:opacity-50'

const fieldClass = cn(fieldBase, 'mt-2')

const labelClass = 'text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500'

export default function NewCampaignPage() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [scope, setScope] = useState('')
  const [maxRisk, setMaxRisk] = useState('high')
  const [cveTesting, setCveTesting] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!name.trim() || !scope.trim()) return

    setError(null)
    setSubmitting(true)
    try {
      const res = await fetch('/api/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          targetScope: scope
            .split(',')
            .map(s => s.trim())
            .filter(Boolean),
          maxRiskLevel: maxRisk,
          enableCveTesting: cveTesting,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Could not create campaign.')
        setSubmitting(false)
        return
      }
      if (typeof data.id === 'string' && data.id.length > 0) {
        router.push(`/campaigns/${data.id}`)
        return
      }
      if (data.queued === true || res.status === 202) {
        router.push('/campaigns?queued=1')
        return
      }
      setError('Unexpected response from server.')
      setSubmitting(false)
    } catch {
      setError('Network error. Try again.')
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-8 pb-12">
      <Link
        href="/campaigns"
        className="inline-flex items-center gap-2 text-sm font-medium text-zinc-600 transition-colors hover:text-zinc-900"
      >
        <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden />
        All campaigns
      </Link>

      <div className="border-b border-zinc-200/80 pb-8">
        <p className="flex items-center gap-2.5 text-xs font-semibold uppercase tracking-[0.18em] text-zinc-800">
          <span
            className="size-2 shrink-0 rounded-full bg-lime-500 shadow-[0_0_0_3px_rgba(163,230,53,0.45)]"
            aria-hidden
          />
          Operations
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl">New campaign</h1>
        <p className="mt-2 max-w-2xl text-base text-zinc-500">
          Define scope and risk posture. Your request is queued for the campaign handler; it creates the campaign in the
          database when processing starts, then runs CVE intelligence, red-team testing, and blue-team correlation.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,300px)] lg:items-start xl:gap-10">
        <Card>
          <CardHeader className="rounded-t-2xl border-b border-zinc-100 bg-zinc-50/80 pb-5">
            <CardTitle className="text-lg text-zinc-900">Launch parameters</CardTitle>
            <CardDescription className="text-sm text-zinc-500">
              Required fields are validated before the job is pushed to the campaign queue.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-6">
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label htmlFor="campaign-name" className={labelClass}>
                  Campaign name
                </label>
                <input
                  id="campaign-name"
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className={fieldClass}
                  placeholder="e.g. Q1 2026 external assessment"
                  required
                  autoComplete="off"
                />
              </div>

              <div>
                <label htmlFor="campaign-scope" className={labelClass}>
                  Target scope
                </label>
                <p className="mt-1 text-xs text-zinc-500">Comma-separated IPv4 addresses or CIDR ranges in scope.</p>
                <textarea
                  id="campaign-scope"
                  value={scope}
                  onChange={e => setScope(e.target.value)}
                  className={cn(fieldBase, 'mt-2 min-h-[88px] resize-y font-mono text-[13px] leading-relaxed')}
                  placeholder="172.30.0.0/24, 10.0.1.50, 192.168.1.0/24"
                  required
                  rows={3}
                />
              </div>

              <div>
                <p className={labelClass}>Max risk level</p>
                <div className="mt-2 flex flex-col gap-2">
                  {([
                    { value: 'low',      label: 'Low',      desc: 'Scan only, no exploitation',            Icon: ScanLine,  iconBg: 'bg-lime-100',   iconColor: 'text-lime-700',   activeBorder: 'border-lime-500',   activeBg: 'bg-lime-50',   activeIcon: 'bg-lime-500 text-white',  activeLabel: 'text-lime-900',  activeDesc: 'text-lime-700'  },
                    { value: 'medium',   label: 'Medium',   desc: 'Non-destructive exploitation',          Icon: Zap,       iconBg: 'bg-amber-100',  iconColor: 'text-amber-700',  activeBorder: 'border-amber-400',  activeBg: 'bg-amber-50',  activeIcon: 'bg-amber-400 text-white', activeLabel: 'text-amber-900', activeDesc: 'text-amber-700' },
                    { value: 'high',     label: 'High',     desc: 'Full exploitation with approval gates', Icon: Flame,     iconBg: 'bg-orange-100', iconColor: 'text-orange-700', activeBorder: 'border-orange-500', activeBg: 'bg-orange-50', activeIcon: 'bg-orange-500 text-white', activeLabel: 'text-orange-900', activeDesc: 'text-orange-700' },
                    { value: 'critical', label: 'Critical', desc: 'Sensitive actions require approval',    Icon: ShieldOff, iconBg: 'bg-red-100',    iconColor: 'text-red-700',    activeBorder: 'border-red-500',    activeBg: 'bg-red-50',    activeIcon: 'bg-red-600 text-white',   activeLabel: 'text-red-900',   activeDesc: 'text-red-600'   },
                  ] as const).map(({ value, label, desc, Icon, iconBg, iconColor, activeBorder, activeBg, activeIcon, activeLabel, activeDesc }) => {
                    const selected = maxRisk === value
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setMaxRisk(value)}
                        className={cn(
                          'flex items-center gap-4 rounded-xl border px-4 py-3.5 text-left transition-all',
                          selected
                            ? cn('shadow-sm', activeBorder, activeBg)
                            : 'border-zinc-200 bg-white hover:border-zinc-300 hover:bg-zinc-50/60',
                        )}
                      >
                        <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors', selected ? activeIcon : iconBg)}>
                          <Icon className={cn('h-4 w-4', selected ? 'text-white' : iconColor)} aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className={cn('block text-sm font-semibold', selected ? activeLabel : 'text-zinc-900')}>{label}</span>
                          <span className={cn('block text-xs leading-relaxed', selected ? activeDesc : 'text-zinc-500')}>{desc}</span>
                        </span>
                        {selected && <CheckCircle2 className={cn('h-4 w-4 shrink-0', activeLabel)} aria-hidden />}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-zinc-200/90 bg-zinc-50/60 p-4">
                <div className="flex gap-3">
                  <input
                    type="checkbox"
                    id="cve-testing"
                    checked={cveTesting}
                    onChange={e => setCveTesting(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-zinc-300 text-lime-600 focus:ring-2 focus:ring-zinc-900/15"
                  />
                  <div>
                    <label htmlFor="cve-testing" className="text-sm font-medium text-zinc-900">
                      CVE intelligence testing
                    </label>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                      Queue recent CVE context and applicability checks before and during the assessment.
                    </p>
                  </div>
                </div>
              </div>

              {error && (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800" role="alert">
                  {error}
                </p>
              )}

              <div className="flex flex-col-reverse gap-3 border-t border-zinc-100 pt-6 sm:flex-row sm:justify-end">
                <Button variant="secondary" type="button" asChild className="w-full sm:w-auto">
                  <Link href="/campaigns">Cancel</Link>
                </Button>
                <Button type="submit" variant="lime" disabled={submitting} className="w-full sm:w-auto">
                  {submitting ? 'Launching…' : 'Launch campaign'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <aside className="space-y-4 lg:sticky lg:top-24">
          <Card>
            <CardHeader className="rounded-t-2xl pb-3">
              <div className="flex items-center gap-2 text-zinc-900">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-lime-100">
                  <Info className="h-4 w-4 text-lime-900" aria-hidden />
                </div>
                <CardTitle className="text-base font-semibold">Before you launch</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-4 pt-0 text-sm text-zinc-600">
              <p className="flex gap-2.5 leading-relaxed">
                <Crosshair className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" aria-hidden />
                <span>Only list systems you are authorized to test. The orchestrator enforces scope for sub-agents.</span>
              </p>
              <p className="flex gap-2.5 leading-relaxed">
                <Radar className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" aria-hidden />
                <span>Higher risk levels may trigger human approval for destructive or critical actions.</span>
              </p>
              <p className="flex gap-2.5 leading-relaxed">
                <ListChecks className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" aria-hidden />
                <span>After launch, open the campaign to track findings, live activity, and agent reports.</span>
              </p>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  )
}
