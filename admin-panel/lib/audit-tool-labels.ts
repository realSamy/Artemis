/** Title-case each snake segment: close_campaign → Close Campaign */
export function titleCaseSnake(value: string): string {
  return value
    .split('_')
    .filter(Boolean)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ')
}

/** Display name for audit agents: red_team_agent → Red Team Agent */
export function formatAuditAgentName(agentName: string): string {
  const s = agentName?.trim()
  if (!s) return '—'
  return titleCaseSnake(s)
}

/** Brand / non-standard labels for audit_log.tool_name (otherwise titleCaseSnake) */
const TOOL_LABEL_OVERRIDES: Record<string, string> = {
  sqlmap_scan: 'SQLMap',
  gobuster_scan: 'Gobuster',
  nuclei_scan: 'Nuclei',
  search_exploitdb: 'Exploit-DB search',
  search_github_poc: 'GitHub PoC search',
  suggest_detection_rule: 'Detection Rule',
  get_wazuh_alerts: 'Wazuh Alerts',
  respond_to_incident: 'Blue Team Response',
  correlate_events: 'Event Correlation',
}

export function auditToolTitle(toolName: string): string {
  return TOOL_LABEL_OVERRIDES[toolName] ?? titleCaseSnake(toolName)
}
