'use client'

import type { ReactNode } from 'react'
import { AgentMarkdown } from '@/components/agent-markdown'
import { SeverityBadge } from '@/components/severity-badge'
import { cn } from '@/lib/utils'

export type AuditOutputPresentation = 'full' | 'campaign'

function parseOutput(output: unknown): Record<string, unknown> | null {
  if (output === null || output === undefined) return null
  if (typeof output === 'string') {
    try {
      return JSON.parse(output) as Record<string, unknown>
    } catch {
      return null
    }
  }
  if (typeof output === 'object') return output as Record<string, unknown>
  return null
}

type HostSummary = {
  ip?: string
  hostname?: string
  os?: string
  openPortCount?: number
  /** Backend sends `openPorts`; older payloads may use `ports` */
  openPorts?: Array<{ port: number; protocol: string; service: string; version?: string | null; state?: string }>
  ports?: Array<{ port: number; protocol: string; service: string; version?: string | null }>
  portsTruncated?: boolean
}

// REMOVED OVERVIEW_TOOLS

function JsonDetails({ data }: { data: Record<string, unknown> }) {
  return (
    <details className="group text-[11px] text-zinc-500">
      <summary className="cursor-pointer select-none font-medium text-zinc-600 hover:text-zinc-900">
        Raw JSON
      </summary>
      <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded-lg border border-zinc-200 bg-zinc-50 p-3 leading-relaxed text-zinc-700">
        {JSON.stringify(data, null, 2)}
      </pre>
    </details>
  )
}

function NmapSection({ o, campaignUI }: { o: Record<string, unknown>; campaignUI: boolean }) {
  const text =
    typeof o.textOverview === 'string'
      ? o.textOverview
      : typeof o.scanOverview === 'string'
        ? o.scanOverview
        : null
  const rawSummaries = (Array.isArray(o.hostSummaries) ? o.hostSummaries : []) as HostSummary[]
  // Normalise: backend sends `openPorts`, older payloads may use `ports`
  const summaries = rawSummaries.map(h => {
    const resolvedPorts = h.openPorts ?? h.ports ?? []
    return { ...h, ports: resolvedPorts, openPortCount: h.openPortCount ?? resolvedPorts.length }
  })

  return (
    <div className="space-y-4">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-800">Nmap overview</p>
        {text ? (
          campaignUI ? (
            <div
              className={cn(
                'mt-2 max-h-64 overflow-auto rounded-xl border border-emerald-200/70 bg-emerald-50/50 p-4',
                'text-sm leading-relaxed text-zinc-800'
              )}
            >
              {/\*\*|[*]\s/.test(text) ? <AgentMarkdown source={text} /> : <p className="whitespace-pre-wrap">{text}</p>}
            </div>
          ) : (
            <pre
              className={cn(
                'mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-xl border border-emerald-200/80 bg-emerald-50/80 p-3',
                'text-[11px] leading-relaxed text-zinc-800'
              )}
            >
              {text}
            </pre>
          )
        ) : (
          <p className="mt-2 text-xs text-zinc-500">No text overview in this audit row (older run or parse issue).</p>
        )}
      </div>

      {summaries.length > 0 && (
        <div className="space-y-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">Open ports by host</p>
          {summaries.map((h, i) => (
            <div
              key={`${h.ip ?? i}-${i}`}
              className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm"
            >
              <div className="border-b border-zinc-100 bg-zinc-50 px-3 py-2">
                <p className="font-mono text-sm font-semibold text-zinc-900">{h.ip ?? '—'}</p>
                {h.hostname && <p className="text-xs text-zinc-500">{h.hostname}</p>}
                {h.os && <p className="mt-0.5 text-[11px] text-zinc-600">OS: {h.os}</p>}
                <p className="mt-1 text-[11px] font-medium text-zinc-600">
                  {(h.openPortCount ?? h.ports?.length ?? 0) === 0
                    ? 'No open ports in this result'
                    : `${h.openPortCount ?? h.ports?.length} open port(s)`}
                </p>
              </div>
              {h.ports && h.ports.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[11px]">
                    <thead>
                      <tr className="border-b border-zinc-100 text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
                        <th className="px-3 py-2">Port</th>
                        <th className="px-3 py-2">Proto</th>
                        <th className="px-3 py-2">Service</th>
                        <th className="px-3 py-2">Version</th>
                      </tr>
                    </thead>
                    <tbody>
                      {h.ports.map((p, j) => (
                        <tr key={j} className="border-b border-zinc-50 last:border-0">
                          <td className="px-3 py-1.5 font-mono font-medium text-zinc-900">{p.port}</td>
                          <td className="px-3 py-1.5 font-mono text-zinc-600">{p.protocol}</td>
                          <td className="px-3 py-1.5 text-zinc-800">{p.service || '—'}</td>
                          <td className="max-w-[200px] truncate px-3 py-1.5 text-zinc-600" title={p.version ?? ''}>
                            {p.version || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
              {h.portsTruncated && (
                <p className="border-t border-zinc-100 px-3 py-2 text-[10px] text-amber-800">
                  Port list truncated in audit payload — see Nmap overview or raw JSON for full data.
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {!campaignUI && <JsonDetails data={o} />}
    </div>
  )
}

function ReportFindingSection({
  input,
  output,
  campaignUI,
}: {
  input: Record<string, unknown>
  output: Record<string, unknown>
  campaignUI: boolean
}) {
  const title = typeof input.title === 'string' ? input.title : 'Finding'
  const severity = typeof input.severity === 'string' ? input.severity : 'info'
  const cvss = typeof input.cvssScore === 'number' ? input.cvssScore : Number(input.cvssScore)
  const host = typeof input.affectedHost === 'string' ? input.affectedHost : '—'
  const description = typeof input.description === 'string' ? input.description : null
  const findingId =
    typeof output.findingId === 'string'
      ? output.findingId
      : typeof output.id === 'string'
        ? output.id
        : null

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">Reported finding</p>
            <p className="mt-1 text-base font-semibold leading-snug text-zinc-900">{title}</p>
            <p className={cn('mt-2 text-sm text-zinc-600', campaignUI ? '' : 'font-mono text-xs')}>
              Host <span className="font-semibold text-zinc-800">{host}</span>
            </p>
            {campaignUI && description && (
              <p className="mt-3 border-t border-zinc-200/80 pt-3 text-sm leading-relaxed text-zinc-700">{description}</p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SeverityBadge severity={severity} />
            {!Number.isNaN(cvss) && (
              <span className="rounded-full border border-zinc-200 bg-white px-2.5 py-0.5 text-[10px] font-bold text-zinc-700">
                CVSS {cvss.toFixed(1)}
              </span>
            )}
          </div>
        </div>
        {findingId && !campaignUI && (
          <p className="mt-3 border-t border-zinc-200 pt-3 font-mono text-[10px] text-zinc-500">
            Finding ID: <span className="text-zinc-800">{findingId}</span>
          </p>
        )}
      </div>
      {!campaignUI && <JsonDetails data={{ ...input, ...output }} />}
    </div>
  )
}

function CloseCampaignSection({
  input,
  output,
  campaignUI,
}: {
  input: Record<string, unknown>
  output: Record<string, unknown>
  campaignUI: boolean
}) {
  const summary = typeof input.summary === 'string' ? input.summary : null
  const count = output.findingsCount

  return (
    <div className="space-y-4">
      {summary && (
        <div className="rounded-xl border border-zinc-200/90 bg-linear-to-b from-white to-zinc-50/80 p-5 shadow-sm">
          {campaignUI ? (
            <AgentMarkdown source={summary} />
          ) : (
            <pre className="max-h-80 overflow-auto whitespace-pre-wrap text-[12px] leading-relaxed text-zinc-800">
              {summary}
            </pre>
          )}
        </div>
      )}
      {count != null && (
        <p className="text-sm text-zinc-600">
          <span className="font-semibold text-zinc-900">{String(count)}</span> findings in this campaign at close-out.
        </p>
      )}
      {!campaignUI && <JsonDetails data={{ ...input, ...output }} />}
    </div>
  )
}

function CreateCampaignSection({ input, campaignUI }: { input: Record<string, unknown>; campaignUI: boolean }) {
  const scopeFont = campaignUI ? 'text-[13px] font-medium text-zinc-800' : 'font-mono text-[11px] text-zinc-800'
  const name = typeof input.name === 'string' ? input.name : '—'
  const scope = Array.isArray(input.targetScope) ? (input.targetScope as string[]) : []
  const risk = typeof input.maxRiskLevel === 'string' ? input.maxRiskLevel : '—'
  const by = typeof input.createdBy === 'string' ? input.createdBy : null

  return (
    <div className="space-y-3">
      <dl className="grid gap-2 text-sm">
        <div className="flex flex-wrap gap-2">
          <dt className="font-medium text-zinc-500">Name</dt>
          <dd className="font-semibold text-zinc-900">{name}</dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Max risk</dt>
          <dd className="mt-0.5 capitalize text-zinc-900">{risk}</dd>
        </div>
        {by && (
          <div>
            <dt className="font-medium text-zinc-500">Created by</dt>
            <dd className={cn('mt-0.5 text-xs text-zinc-800', campaignUI ? '' : 'font-mono')}>{by}</dd>
          </div>
        )}
        <div>
          <dt className="mb-1 font-medium text-zinc-500">Target scope</dt>
          <dd className="flex flex-wrap gap-1.5">
            {scope.length === 0 ? (
              <span className="text-zinc-400">—</span>
            ) : (
              scope.map(s => (
                <span
                  key={s}
                  className={cn(
                    'rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5',
                    scopeFont
                  )}
                >
                  {s}
                </span>
              ))
            )}
          </dd>
        </div>
      </dl>
      {!campaignUI && <JsonDetails data={input} />}
    </div>
  )
}

function UpdateCampaignSection({ input, campaignUI }: { input: Record<string, unknown>; campaignUI: boolean }) {
  const status = typeof input.status === 'string' ? input.status : '—'
  const cid = typeof input.campaignId === 'string' ? input.campaignId : null
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <span className="rounded-full border border-zinc-200 bg-zinc-100 px-3 py-1 text-xs font-semibold capitalize text-zinc-800">
          {status}
        </span>
        {cid && !campaignUI && (
          <span className="rounded-full border border-zinc-200 bg-white px-3 py-1 font-mono text-[10px] text-zinc-600">
            {cid.slice(0, 8)}…
          </span>
        )}
      </div>
      {!campaignUI && <JsonDetails data={input} />}
    </div>
  )
}

function ResultBlock({ title, text, campaignUI }: { title: string; text: string; campaignUI: boolean }) {
  return (
    <div>
      {!campaignUI && title && (
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">{title}</p>
      )}
      {campaignUI ? (
        <div className="max-h-64 overflow-auto rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-4 text-sm leading-relaxed text-zinc-800">
          {/\*\*|\n\s*[\*\-]\s/.test(text) ? <AgentMarkdown source={text} /> : <p className="whitespace-pre-wrap">{text}</p>}
        </div>
      ) : (
        <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-[12px] leading-relaxed text-zinc-800">
          {text}
        </pre>
      )}
    </div>
  )
}

function GenericScannerSection({
  toolName,
  o,
  campaignUI,
}: {
  toolName: string
  o: Record<string, unknown>
  campaignUI: boolean
}) {
  const summary = typeof o.summary === 'string' ? o.summary : typeof o.textOverview === 'string' ? o.textOverview : null
  const findings = Array.isArray(o.keyFindings) ? (o.keyFindings as string[]) : []
  const discoveries = Array.isArray(o.discoveries) ? (o.discoveries as string[]) : []
  const injectable = typeof o.injectable === 'boolean' ? o.injectable : null
  const rawOutput = typeof o.rawOutput === 'string' ? o.rawOutput : typeof o.response === 'string' ? o.response : null

  return (
    <div className="space-y-4">
      {summary && (
        <div>
          {!campaignUI && <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-sky-700 mb-2">Scan Summary</p>}
          <div
            className={cn(
              'max-h-64 overflow-auto rounded-xl border p-4 text-sm leading-relaxed text-zinc-800',
              campaignUI ? 'border-zinc-200/80 bg-zinc-50/50' : 'border-sky-200 bg-sky-50'
            )}
          >
            {/\*\*|\n\s*[\*\-]\s/.test(summary) ? <AgentMarkdown source={summary} /> : <p className="whitespace-pre-wrap">{summary}</p>}
          </div>
        </div>
      )}

      {injectable !== null && (
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">Injectable Parameter Found:</span>
          {injectable ? (
            <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-800 border border-red-200">YES</span>
          ) : (
            <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-semibold text-zinc-600 border border-zinc-200">NO</span>
          )}
        </div>
      )}

      {findings.length > 0 && (
        <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-rose-800 mb-3">Key Findings / Vulnerabilities</p>
          <ul className="list-disc pl-5 text-xs text-rose-900 space-y-1.5 marker:text-rose-400">
            {findings.map((f, i) => (
              <li key={i} className="leading-relaxed">{f}</li>
            ))}
          </ul>
        </div>
      )}

      {discoveries.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-amber-800 mb-3">Directories / File Discoveries</p>
          <ul className="list-disc pl-5 text-xs text-amber-900 space-y-1.5 marker:text-amber-400">
            {discoveries.slice(0, 20).map((d, i) => (
              <li key={i} className="leading-relaxed font-mono">{d}</li>
            ))}
            {discoveries.length > 20 && (
              <li className="list-none pt-2 text-amber-700 italic">...and {discoveries.length - 20} more discoveries</li>
            )}
          </ul>
        </div>
      )}

      {!campaignUI && rawOutput && !summary && (
        <ResultBlock title="Raw Output" text={rawOutput} campaignUI={false} />
      )}

      {!campaignUI && <JsonDetails data={o} />}
    </div>
  )
}

function ConsoleOutputBlock({ output, maxHeight = 'max-h-96' }: { output: string; maxHeight?: string }) {
  return (
    <pre
      className={cn(
        'overflow-auto whitespace-pre-wrap rounded-xl border border-zinc-700/60 bg-zinc-900 p-4',
        'font-mono text-[11px] leading-relaxed text-green-300 shadow-inner',
        maxHeight
      )}
    >
      {output}
    </pre>
  )
}

function MsfExploitSection({
  o,
  inp,
  campaignUI,
}: {
  o: Record<string, unknown>
  inp: Record<string, unknown>
  campaignUI: boolean
}) {
  const sessionOpened = o.sessionOpened === true
  const activeSessionIds = Array.isArray(o.activeSessionIds) ? (o.activeSessionIds as string[]) : []
  const proof = typeof o.proof === 'string' && o.proof.length > 0 ? o.proof : null
  const output = typeof o.output === 'string' ? o.output : null
  const module = typeof inp.module === 'string' ? inp.module : null
  const target = typeof inp.target === 'string' ? inp.target : null
  const port = inp.port != null ? String(inp.port) : null
  const payload = typeof inp.payload === 'string' ? inp.payload : null

  return (
    <div className="space-y-4">
      {/* Status banner */}
      <div
        className={cn(
          'flex items-center gap-3 rounded-xl border px-4 py-3',
          sessionOpened
            ? 'border-red-300 bg-red-50 text-red-900'
            : 'border-zinc-200 bg-zinc-50 text-zinc-700'
        )}
      >
        <span className="text-lg">{sessionOpened ? '🔓' : '🔒'}</span>
        <div>
          <p className="text-sm font-semibold">
            {sessionOpened ? 'Session Opened — Exploitation Successful' : 'No Session Opened'}
          </p>
          {activeSessionIds.length > 0 && (
            <p className="mt-0.5 text-xs opacity-80">
              Active session IDs: {activeSessionIds.join(', ')}
            </p>
          )}
        </div>
      </div>

      {/* Module / target info */}
      {(module || target) && (
        <div className="flex flex-wrap gap-2">
          {module && (
            <span className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 font-mono text-[11px] text-violet-800">
              {module}
            </span>
          )}
          {target && (
            <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 font-mono text-[11px] text-zinc-700">
              {target}{port ? `:${port}` : ''}
            </span>
          )}
          {payload && (
            <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-mono text-[11px] text-amber-800">
              {payload}
            </span>
          )}
        </div>
      )}

      {/* Proof of compromise */}
      {proof && (
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-red-700 mb-2">Proof of Compromise</p>
          <ConsoleOutputBlock output={proof} maxHeight="max-h-48" />
        </div>
      )}

      {/* Full MSF console output */}
      {output && (
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500 mb-2">Console Output</p>
          <ConsoleOutputBlock output={output} />
        </div>
      )}

      {!campaignUI && <JsonDetails data={o} />}
    </div>
  )
}

function MsfCommandSection({
  o,
  inp,
  campaignUI,
}: {
  o: Record<string, unknown>
  inp: Record<string, unknown>
  campaignUI: boolean
}) {
  const output = typeof o.output === 'string' ? o.output : null
  const success = o.success === true
  const error = typeof o.error === 'string' ? o.error : null
  const command = typeof inp.command === 'string' ? inp.command : typeof inp.query === 'string' ? `search ${inp.query}` : null

  return (
    <div className="space-y-3">
      {/* Command + status */}
      <div className="flex flex-wrap items-center gap-2">
        {command && (
          <code className="rounded-lg border border-zinc-700/60 bg-zinc-900 px-3 py-1 font-mono text-[11px] text-green-300">
            msf6 &gt; {command}
          </code>
        )}
        <span
          className={cn(
            'rounded-full px-2 py-0.5 text-[10px] font-semibold',
            success
              ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border border-red-200 bg-red-50 text-red-800'
          )}
        >
          {success ? 'OK' : 'FAILED'}
        </span>
      </div>

      {error && !success && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
          {error}
        </p>
      )}

      {output ? <ConsoleOutputBlock output={output} /> : (!success && !error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 opacity-80 italic">
          No output received from msfconsole.
        </div>
      ))}

      {!campaignUI && <JsonDetails data={o} />}
    </div>
  )
}

function CommandOutputSection({
  o,
  inp,
  campaignUI,
}: {
  o: Record<string, unknown>
  inp: Record<string, unknown>
  campaignUI: boolean
}) {
  const stdout = typeof o.stdout === 'string' ? o.stdout : null
  const stderr = typeof o.stderr === 'string' ? o.stderr : null
  const returncode = typeof o.returncode === 'number' ? o.returncode : null
  const command = typeof inp.command === 'string' ? inp.command : null

  return (
    <div className="space-y-3">
      {/* Command + exit code */}
      <div className="flex flex-wrap items-center gap-2">
        {command && (
          <code className="rounded-lg border border-zinc-700/60 bg-zinc-900 px-3 py-1 font-mono text-[11px] text-green-300">
            $ {command}
          </code>
        )}
        {returncode !== null && (
          <span
            className={cn(
              'rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide',
              returncode === 0
                ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border border-red-200 bg-red-50 text-red-800'
            )}
          >
            EXIT {returncode}
          </span>
        )}
      </div>

      {stdout && (
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500 mb-2">stdout</p>
          <ConsoleOutputBlock output={stdout} />
        </div>
      )}

      {stderr && stderr.length > 0 && (
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-red-500 mb-2">stderr</p>
          <pre
            className={cn(
              'max-h-48 overflow-auto whitespace-pre-wrap rounded-xl border border-red-300/60 bg-red-950 p-4',
              'font-mono text-[11px] leading-relaxed text-red-300'
            )}
          >
            {stderr}
          </pre>
        </div>
      )}

      {!campaignUI && <JsonDetails data={o} />}
    </div>
  )
}

function SearchsploitSection({ o, campaignUI }: { o: Record<string, unknown>; campaignUI: boolean }) {
  const count = typeof o.count === 'number' ? o.count : 0
  const output = o.output
  const isArray = Array.isArray(output)

  return (
    <div className="space-y-4">
      {!campaignUI && (
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">SearchSploit Results</p>
      )}
      
      {isArray && output.length > 0 ? (
        <div className="overflow-hidden rounded-xl border border-violet-200 bg-white shadow-sm">
          <div className="border-b border-violet-100 bg-violet-50 px-3 py-2">
            <p className="text-[11px] font-medium text-violet-800">
              Found {count} matching exploit(s)
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[11px]">
              <thead>
                <tr className="border-b border-zinc-100 text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
                  <th className="px-3 py-2">Title</th>
                  <th className="px-3 py-2">Type</th>
                  <th className="px-3 py-2">Path</th>
                </tr>
              </thead>
              <tbody>
                {(output as any[]).map((ex, i) => (
                  <tr key={i} className="border-b border-zinc-50 last:border-0 hover:bg-zinc-50/50">
                    <td className="px-3 py-2 font-medium text-zinc-900">{ex.title || '—'}</td>
                    <td className="px-3 py-2 text-zinc-600 capitalize">{ex.type || '—'}</td>
                    <td className="px-3 py-2 font-mono text-[10px] text-zinc-500 max-w-[200px] truncate" title={ex.path}>
                      {ex.path || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : isArray && output.length === 0 ? (
        <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-3 text-xs text-zinc-600">
          No exploits found matching this query.
        </div>
      ) : typeof output === 'string' ? (
        <ConsoleOutputBlock output={output} />
      ) : null}

      {!campaignUI && <JsonDetails data={o} />}
    </div>
  )
}

export function AuditOutputCell({
  toolName,
  output,
  input,
  presentation = 'full',
}: {
  toolName: string
  output: unknown
  /** When provided, enables report_finding / close_campaign structured views */
  input?: unknown
  /** campaign: hide raw JSON, prose-style summaries, no code blocks where possible */
  presentation?: AuditOutputPresentation
}) {
  const campaignUI = presentation === 'campaign'
  const o = parseOutput(output)
  const inp = parseOutput(input) ?? {}

  if (!o) {
    const raw = typeof output === 'string' ? output : JSON.stringify(output, null, 2)
    if (campaignUI) {
      return (
        <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-4 text-sm leading-relaxed text-zinc-800">
          <p className="whitespace-pre-wrap">{raw}</p>
        </div>
      )
    }
    return (
      <div className="max-h-48 overflow-auto rounded-xl border border-zinc-200 bg-zinc-50 p-3">
        <pre className="whitespace-pre-wrap text-[11px] leading-relaxed text-zinc-700">{raw}</pre>
      </div>
    )
  }

  // ── Metasploit & command tools ──
  if (toolName === 'run_exploit') {
    return <MsfExploitSection o={o} inp={inp} campaignUI={campaignUI} />
  }

  if (toolName === 'run_msf_command' || toolName === 'msf_search') {
    return <MsfCommandSection o={o} inp={inp} campaignUI={campaignUI} />
  }

  if (toolName === 'run_command') {
    return <CommandOutputSection o={o} inp={inp} campaignUI={campaignUI} />
  }

  if (toolName === 'searchsploit') {
    return <SearchsploitSection o={o} campaignUI={campaignUI} />
  }

  if (toolName === 'nmap_scan') {
    return <NmapSection o={o} campaignUI={campaignUI} />
  }

  if (toolName === 'report_finding') {
    return <ReportFindingSection input={inp} output={o} campaignUI={campaignUI} />
  }

  if (toolName === 'close_campaign') {
    return <CloseCampaignSection input={inp} output={o} campaignUI={campaignUI} />
  }

  if (toolName === 'create_campaign') {
    return <CreateCampaignSection input={inp} campaignUI={campaignUI} />
  }

  if (toolName === 'update_campaign') {
    return <UpdateCampaignSection input={inp} campaignUI={campaignUI} />
  }

  if (
    typeof o.summary === 'string' ||
    Array.isArray(o.keyFindings) ||
    Array.isArray(o.discoveries) ||
    typeof o.injectable === 'boolean' ||
    typeof o.textOverview === 'string'
  ) {
    return <GenericScannerSection toolName={toolName} o={o} campaignUI={campaignUI} />
  }

  if (typeof o.result === 'string') {
    return (
      <div className="space-y-3">
        <ResultBlock title="Result" text={o.result} campaignUI={campaignUI} />
        {!campaignUI && <JsonDetails data={o} />}
      </div>
    )
  }

  if (typeof o.response === 'string') {
    return (
      <div className="space-y-3">
        <ResultBlock title="Agent Response" text={o.response} campaignUI={campaignUI} />
        {!campaignUI && <JsonDetails data={o} />}
      </div>
    )
  }

  if (typeof inp.request === 'string' && !campaignUI) {
    return (
      <div className="space-y-3">
        <ResultBlock title="Request" text={inp.request} campaignUI={false} />
        <JsonDetails data={o} />
      </div>
    )
  }

  if (campaignUI) {
    const human = humanizeOutputForCampaign(o, inp)
    if (human) {
      return <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/40 p-4 text-sm text-zinc-800">{human}</div>
    }
    const entries = Object.entries(o).filter(([, v]) => v !== undefined && v !== null)
    if (entries.length > 0) {
      return (
        <dl className="space-y-2 rounded-xl border border-zinc-200/80 bg-zinc-50/40 p-4 text-sm">
          {entries.map(([k, v]) => (
            <div key={k}>
              <dt className="text-xs font-medium capitalize text-zinc-500">{k.replace(/_/g, ' ')}</dt>
              <dd className="mt-0.5 text-zinc-800">{typeof v === 'object' ? JSON.stringify(v) : String(v)}</dd>
            </div>
          ))}
        </dl>
      )
    }
    return (
      <p className="rounded-xl border border-zinc-200/80 bg-zinc-50/40 p-4 text-[12px] font-mono whitespace-pre-wrap text-zinc-600">
        {JSON.stringify(o, null, 2)}
      </p>
    )
  }

  return (
    <div className="max-h-64 overflow-auto rounded-xl border border-zinc-200 bg-zinc-50 p-3">
      <pre className="whitespace-pre-wrap text-[11px] leading-relaxed text-zinc-800">
        {JSON.stringify(output, null, 2)}
      </pre>
    </div>
  )
}

/** Best-effort non-JSON display for campaign mode fallbacks */
function humanizeOutputForCampaign(o: Record<string, unknown>, _inp: Record<string, unknown>): ReactNode | null {
  if (typeof o.updated === 'boolean' && o.updated) {
    return <p className="text-zinc-700">Campaign status updated.</p>
  }
  if (typeof o.findingId === 'string') {
    return <p className="leading-relaxed text-zinc-700">Finding saved successfully.</p>
  }
  return null
}
