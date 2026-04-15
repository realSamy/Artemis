'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function NewCampaignPage() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [scope, setScope] = useState('')
  const [maxRisk, setMaxRisk] = useState('high')
  const [cveTesting, setCveTesting] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!name || !scope) return

    setSubmitting(true)
    try {
      const res = await fetch('/api/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          targetScope: scope.split(',').map(s => s.trim()).filter(Boolean),
          maxRiskLevel: maxRisk,
          enableCveTesting: cveTesting,
        }),
      })
      const data = await res.json()
      router.push(`/campaigns/${data.id}`)
    } catch {
      setSubmitting(false)
    }
  }

  return (
    <div className="max-w-lg space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">New Campaign</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Define scope and start an autonomous security assessment
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="text-xs text-muted-foreground">Campaign Name</label>
          <input
            type="text"
            value={name}
            onChange={e => setName(e.target.value)}
            className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
            placeholder="Q1 2026 External Assessment"
            required
          />
        </div>

        <div>
          <label className="text-xs text-muted-foreground">Target Scope (comma-separated CIDRs or IPs)</label>
          <input
            type="text"
            value={scope}
            onChange={e => setScope(e.target.value)}
            className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary font-mono"
            placeholder="172.30.0.0/24, 10.0.1.0/24"
            required
          />
        </div>

        <div>
          <label className="text-xs text-muted-foreground">Max Risk Level</label>
          <select
            value={maxRisk}
            onChange={e => setMaxRisk(e.target.value)}
            className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
          >
            <option value="low">Low — Scan only, no exploitation</option>
            <option value="medium">Medium — Non-destructive exploitation</option>
            <option value="high">High — Full exploitation with approval gates</option>
            <option value="critical">Critical — All actions require approval</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="cve-testing"
            checked={cveTesting}
            onChange={e => setCveTesting(e.target.checked)}
            className="h-4 w-4 rounded border-border accent-primary"
          />
          <label htmlFor="cve-testing" className="text-sm">Enable CVE intelligence testing</label>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {submitting ? 'Launching...' : 'Launch Campaign'}
        </button>
      </form>
    </div>
  )
}
