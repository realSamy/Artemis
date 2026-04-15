import { db } from '@/lib/db'
import { AlertConsole } from '@/components/alert-console'

async function getAlerts() {
  try {
    const result = await db.query(
      `SELECT id, timestamp, agent_name, rule_description, severity, src_ip, rule_mitre, ai_triage
       FROM siem_alerts ORDER BY timestamp DESC LIMIT 200`
    )
    return result.rows.map(r => ({
      id: r.id,
      timestamp: r.timestamp,
      agentName: r.agent_name,
      ruleDescription: r.rule_description,
      severity: r.severity,
      srcIp: r.src_ip,
      ruleMitre: r.rule_mitre,
      aiTriage: r.ai_triage,
    }))
  } catch {
    return []
  }
}

export default async function AlertsPage() {
  const alerts = await getAlerts()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">SIEM Alerts</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Real-time Wazuh alert console with AI triage classification
        </p>
      </div>

      {alerts.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <p className="text-lg">No alerts to display</p>
          <p className="text-sm mt-1">Alerts will appear here when Wazuh SIEM generates them</p>
        </div>
      ) : (
        <AlertConsole alerts={alerts} />
      )}
    </div>
  )
}
