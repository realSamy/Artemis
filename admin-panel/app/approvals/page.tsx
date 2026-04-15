import { db } from '@/lib/db'
import { ApprovalCard } from '@/components/approval-card'

async function getApprovals() {
  try {
    const result = await db.query(
      "SELECT * FROM approval_requests ORDER BY CASE status WHEN 'pending' THEN 0 ELSE 1 END, requested_at DESC LIMIT 50"
    )
    return result.rows
  } catch {
    return []
  }
}

export default async function ApprovalsPage() {
  const approvals = await getApprovals()

  const pending = approvals.filter((a: Record<string, unknown>) => a.status === 'pending')
  const history = approvals.filter((a: Record<string, unknown>) => a.status !== 'pending')

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Approval Queue</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Human-in-the-loop gate for high-risk agent actions
        </p>
      </div>

      <div>
        <h2 className="text-sm font-semibold mb-3 flex items-center gap-2">
          Pending
          {pending.length > 0 && (
            <span className="rounded-full bg-red-500 px-2 py-0.5 text-[10px] text-white">{pending.length}</span>
          )}
        </h2>
        {pending.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4">No pending approvals</p>
        ) : (
          <div className="space-y-3">
            {pending.map((a: Record<string, unknown>) => (
              <ApprovalCard
                key={a.id as string}
                id={a.id as string}
                agentName={a.agent_name as string}
                actionDescription={a.action_description as string}
                command={a.command as string}
                riskLevel={a.risk_level as string}
                campaignId={a.campaign_id as string}
                requestedAt={String(a.requested_at)}
                status={a.status as string}
              />
            ))}
          </div>
        )}
      </div>

      {history.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold mb-3">History</h2>
          <div className="space-y-3">
            {history.map((a: Record<string, unknown>) => (
              <ApprovalCard
                key={a.id as string}
                id={a.id as string}
                agentName={a.agent_name as string}
                actionDescription={a.action_description as string}
                command={a.command as string}
                riskLevel={a.risk_level as string}
                campaignId={a.campaign_id as string}
                requestedAt={String(a.requested_at)}
                status={a.status as string}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
