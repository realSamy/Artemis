import { BaseLlm, type BaseLlmConnection, type LlmRequest, type LlmResponse } from '@google/adk'

type AnthropicBlock =
  | { type: 'text'; text: string }
  | { type: 'tool_use'; id: string; name: string; input: Record<string, unknown> }
  | { type: 'tool_result'; tool_use_id: string; content: string; is_error?: boolean }

type AnthropicMessage = {
  role: 'user' | 'assistant'
  content: string | AnthropicBlock[]
}

type AnthropicResponse = {
  id: string
  model: string
  role: 'assistant'
  content: Array<Record<string, unknown>>
  stop_reason: string | null
  usage?: { input_tokens?: number; output_tokens?: number }
}

const ANTHROPIC_API_URL = 'https://api.anthropic.com/v1/messages'
const ANTHROPIC_API_VERSION = '2023-06-01'
const DEFAULT_MAX_TOKENS = 8192

function extractText(value: unknown): string {
  if (typeof value === 'string') return value
  if (Array.isArray(value)) {
    return value.map((part) => {
      if (typeof part === 'string') return part
      if (part && typeof part === 'object' && 'text' in part) {
        return String((part as { text?: unknown }).text ?? '')
      }
      return ''
    }).filter(Boolean).join('\n')
  }
  if (value && typeof value === 'object' && 'parts' in value) {
    return extractText((value as { parts?: unknown }).parts)
  }
  return ''
}

function toAnthropicMessages(request: LlmRequest): AnthropicMessage[] {
  const messages: AnthropicMessage[] = []

  for (const content of request.contents) {
    const role = content.role === 'model' ? 'assistant' : 'user'
    const blocks: AnthropicBlock[] = []

    for (const part of content.parts ?? []) {
      if (part.inlineData || part.fileData) {
        throw new Error('Anthropic provider currently supports text and tool content only; image and file parts are not supported.')
      }

      if (part.text) {
        blocks.push({ type: 'text', text: part.text })
      }

      if (part.functionCall) {
        const call = part.functionCall
        blocks.push({
          type: 'tool_use',
          id: call.id || `tool_${call.name}_${blocks.length}`,
          name: call.name,
          input: (call.args ?? {}) as Record<string, unknown>,
        })
      }

      if (part.functionResponse) {
        const result = part.functionResponse
        blocks.push({
          type: 'tool_result',
          tool_use_id: result.id || `tool_${result.name}`,
          content: JSON.stringify(result.response ?? {}),
        })
      }
    }

    if (blocks.length === 0) continue

    // Anthropic requires tool_result blocks to be in a user message.
    const hasToolResults = blocks.some((block) => block.type === 'tool_result')
    const messageRole = hasToolResults ? 'user' : role
    const previous = messages[messages.length - 1]
    if (previous?.role === messageRole && Array.isArray(previous.content)) {
      previous.content.push(...blocks)
    } else {
      messages.push({ role: messageRole, content: blocks })
    }
  }

  return messages
}

function normalizeJsonSchema(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalizeJsonSchema)
  if (!value || typeof value !== 'object') return value

  const source = value as Record<string, unknown>
  const normalized: Record<string, unknown> = {}
  for (const [key, child] of Object.entries(source)) {
    if (key === 'propertyOrdering' || key === 'nullable') continue
    if (key === 'type' && typeof child === 'string') {
      normalized.type = child.toLowerCase()
    } else {
      normalized[key] = normalizeJsonSchema(child)
    }
  }
  return normalized
}

function toAnthropicTools(request: LlmRequest): Array<Record<string, unknown>> {
  const declarations = (request.config?.tools ?? []).flatMap((tool: any) =>
    Array.isArray(tool.functionDeclarations) ? tool.functionDeclarations : [],
  )

  return declarations
    .filter((declaration: any) => declaration.name)
    .map((declaration: any) => ({
      name: declaration.name,
      description: declaration.description ?? '',
      input_schema: normalizeJsonSchema(declaration.parametersJsonSchema ?? declaration.parameters ?? { type: 'object', properties: {} }),
    }))
}

function toAdkParts(response: AnthropicResponse): Array<Record<string, unknown>> {
  const parts: Array<Record<string, unknown>> = []

  for (const block of response.content) {
    if (block.type === 'text' && typeof block.text === 'string') {
      parts.push({ text: block.text })
    } else if (block.type === 'tool_use' && typeof block.name === 'string') {
      parts.push({
        functionCall: {
          id: String(block.id ?? ''),
          name: block.name,
          args: (block.input ?? {}) as Record<string, unknown>,
        },
      })
    }
  }

  return parts
}

/**
 * Anthropic Messages API adapter for Google ADK.
 *
 * Uses Node's built-in fetch, so no additional runtime dependency is needed.
 * ADK's live/bidirectional connection API is not supported by Anthropic Messages.
 */
export class AnthropicLlm extends BaseLlm {
  private readonly apiKey: string
  private readonly maxTokens: number

  constructor(options: { model: string; apiKey?: string; maxTokens?: number }) {
    super({ model: options.model })
    const apiKey = options.apiKey ?? process.env.ANTHROPIC_API_KEY
    if (!apiKey?.trim()) {
      throw new Error(
        'ARTEMIS_LLM_PROVIDER=anthropic requires ANTHROPIC_API_KEY to be set.',
      )
    }
    this.apiKey = apiKey.trim()
    this.maxTokens = options.maxTokens ?? DEFAULT_MAX_TOKENS
  }

  override async *generateContentAsync(
    llmRequest: LlmRequest,
    _stream = false,
    abortSignal?: AbortSignal,
  ): AsyncGenerator<LlmResponse, void> {
    this.maybeAppendUserContent(llmRequest)

    const config = llmRequest.config ?? {}
    const system = extractText(config.systemInstruction)
    const messages = toAnthropicMessages(llmRequest)
    if (messages.length === 0) {
      throw new Error('Anthropic request has no supported text or tool content.')
    }

    const tools = toAnthropicTools(llmRequest)
    const body: Record<string, unknown> = {
      model: llmRequest.model ?? this.model,
      max_tokens: config.maxOutputTokens ?? this.maxTokens,
      messages,
    }

    if (system) body.system = system
    if (tools.length) body.tools = tools
    if (typeof config.temperature === 'number') body.temperature = config.temperature
    if (typeof config.topP === 'number') body.top_p = config.topP
    if (typeof config.stopSequences?.length === 'number' && config.stopSequences.length) {
      body.stop_sequences = config.stopSequences
    }

    const response = await fetch(ANTHROPIC_API_URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': this.apiKey,
        'anthropic-version': ANTHROPIC_API_VERSION,
      },
      body: JSON.stringify(body),
      signal: abortSignal,
    })

    if (!response.ok) {
      const errorBody = await response.text()
      // Never include request headers or credentials in surfaced errors.
      throw new Error(
        `Anthropic API request failed (${response.status}): ${errorBody.slice(0, 1000)}`,
      )
    }

    const result = (await response.json()) as AnthropicResponse
    const parts = toAdkParts(result)

    yield {
      content: parts.length ? { role: 'model', parts } as any : undefined,
      finishReason: result.stop_reason === 'max_tokens' ? 'MAX_TOKENS' as any : 'STOP' as any,
      usageMetadata: result.usage ? {
        promptTokenCount: result.usage.input_tokens,
        candidatesTokenCount: result.usage.output_tokens,
        totalTokenCount: (result.usage.input_tokens ?? 0) + (result.usage.output_tokens ?? 0),
      } as any : undefined,
      modelVersion: result.model,
      customMetadata: { anthropicMessageId: result.id },
    }
  }

  override async connect(_llmRequest: LlmRequest): Promise<BaseLlmConnection> {
    throw new Error('Anthropic Messages API does not support ADK live connections.')
  }
}
