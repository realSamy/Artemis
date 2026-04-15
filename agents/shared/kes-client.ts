const KES_URL = process.env.KES_URL ?? 'http://localhost:8001'
const KES_SECRET = process.env.KES_SECRET ?? ''

const headers: Record<string, string> = {
  'Content-Type': 'application/json',
  'x-secret': KES_SECRET,
}

export interface ExecResult {
  command: string
  stdout: string
  stderr: string
  returncode: number
  timedOut: boolean
}

export interface MsfRunResult {
  command: string
  output: string
  promptMatched?: string
  success: boolean
  error?: string
}

export async function kesExec(command: string, timeout = 60): Promise<ExecResult> {
  const res = await fetch(`${KES_URL}/execute`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ command, timeout }),
  })
  if (!res.ok) {
    const err = await res.json() as { detail?: string }
    throw new Error(`KES error ${res.status}: ${err.detail}`)
  }
  return res.json() as Promise<ExecResult>
}

export async function kesStream(command: string): Promise<ReadableStream<string>> {
  const res = await fetch(`${KES_URL}/execute/stream`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ command }),
  })
  if (!res.ok) throw new Error(`KES stream error: ${res.status}`)
  return res.body!.pipeThrough(new TextDecoderStream())
}

export async function msfStart(): Promise<string> {
  const res = await fetch(`${KES_URL}/msf/start`, {
    method: 'POST',
    headers,
    body: JSON.stringify({}),
  })
  const data = await res.json() as { session_id: string }
  return data.session_id
}

export async function msfRun(
  sessionId: string,
  command: string,
  customPrompt?: string
): Promise<MsfRunResult> {
  const res = await fetch(`${KES_URL}/msf/run`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ session_id: sessionId, command, custom_prompt: customPrompt }),
  })
  return res.json() as Promise<MsfRunResult>
}

export async function msfClose(sessionId: string): Promise<void> {
  await fetch(`${KES_URL}/msf/session/${sessionId}`, {
    method: 'DELETE',
    headers,
  })
}
