'use client'

import { SeverityBadge } from './severity-badge'
import { formatDate } from '@/lib/utils'
import { useState } from 'react'

interface ApprovalCardProps {
  id: string
  agentName: string
  actionDescription: string
  command: string
  riskLevel: string
  campaignId: string
  requestedAt: string
  status: string
}

export function ApprovalCard({
  id, agentName, actionDescription, command, riskLevel, requestedAt, status,
}: ApprovalCardProps) {
  const [responding, setResponding] = useState(false)
  const [currentStatus, setCurrentStatus] = useState(status)

  async function handleResponse(decision: 'approve' | 'deny') {
    setResponding(true)
    try {
      await fetch(`/api/approvals/${id}/${decision}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: `${decision}d via admin panel` }),
      })
      setCurrentStatus(decision === 'approve' ? 'approved' : 'denied')
    } catch {
      // Handle error silently
    } finally {
      setResponding(false)
    }
  }

  return (
    <div className="rounded-lg border border-border bg-card p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">{actionDescription}</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Agent: <span className="text-purple-400">{agentName}</span>
          </p>
        </div>
        <SeverityBadge severity={riskLevel} />
      </div>

      <pre className="rounded bg-zinc-900 p-2 text-xs text-green-300 overflow-x-auto font-mono">
        {command}
      </pre>

      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">{formatDate(requestedAt)}</span>

        {currentStatus === 'pending' ? (
          <div className="flex gap-2">
            <button
              onClick={() => handleResponse('approve')}
              disabled={responding}
              className="rounded-md bg-green-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-50"
            >
              Approve
            </button>
            <button
              onClick={() => handleResponse('deny')}
              disabled={responding}
              className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
            >
              Deny
            </button>
          </div>
        ) : (
          <span className={`text-xs font-medium ${currentStatus === 'approved' ? 'text-green-500' : 'text-red-500'}`}>
            {currentStatus.toUpperCase()}
          </span>
        )}
      </div>
    </div>
  )
}
