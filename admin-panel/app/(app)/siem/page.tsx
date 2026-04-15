import { ExternalLink } from 'lucide-react'
import { AppPageHeader } from '@/components/app-page-header'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

function dashboardUrl(): string {
  const fromEnv =
    process.env.WAZUH_DASHBOARD_URL?.trim() || process.env.NEXT_PUBLIC_WAZUH_DASHBOARD_URL?.trim()
  return fromEnv || 'https://localhost:5601'
}

export default function SiemPage() {
  const url = dashboardUrl()

  return (
    <div className="space-y-8">
      <AppPageHeader
        eyebrow="SIEM"
        title="Wazuh"
        description="Open the native Wazuh dashboard for agents, detections, and hunt workflows. In-app Alerts stays here for triaged rows."
      />

      <Card className="max-w-xl">
        <CardHeader className="rounded-t-2xl border-b border-zinc-100 bg-zinc-50/80 pb-5">
          <CardTitle className="text-lg text-zinc-900">Open dashboard</CardTitle>
          <CardDescription className="text-sm text-zinc-500">
            HTTPS on port 5601 by default (often a self-signed certificate).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-6">
          <p className="text-sm leading-relaxed text-zinc-600">
            Trust the certificate once in your browser if prompted. Point to another host with environment variables if
            needed.
          </p>
          <Button variant="lime" asChild size="lg" className="gap-2">
            <a href={url} target="_blank" rel="noopener noreferrer">
              Launch Wazuh
              <ExternalLink className="h-4 w-4 opacity-90" aria-hidden />
            </a>
          </Button>
          <p className="text-xs leading-relaxed text-zinc-500">
            <span className="font-mono text-zinc-800">{url}</span>
            <br />
            Override: <span className="font-mono text-zinc-700">WAZUH_DASHBOARD_URL</span> or{' '}
            <span className="font-mono text-zinc-700">NEXT_PUBLIC_WAZUH_DASHBOARD_URL</span>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
