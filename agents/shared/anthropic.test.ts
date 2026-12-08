import { afterEach, describe, expect, it, vi } from 'vitest'
import type { LlmRequest } from '@google/adk'
import { AnthropicLlm } from './anthropic.js'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('AnthropicLlm', () => {
  it('requires an Anthropic API key', () => {
    vi.stubEnv('ANTHROPIC_API_KEY', '')
    expect(() => new AnthropicLlm({ model: 'claude-sonnet-4-6' })).toThrow(
      'requires ANTHROPIC_API_KEY',
    )
  })

  it('sends ADK tools and converts Claude tool calls back to ADK parts', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'test-api-key')

    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      expect(new Headers(init?.headers).get('x-api-key')).toBe('test-api-key')
      const body = JSON.parse(String(init?.body))
      expect(body.model).toBe('claude-sonnet-4-6')
      expect(body.system).toBe('Follow the agent instructions.')
      expect(body.tools[0].input_schema.type).toBe('object')
      expect(body.tools[0].input_schema.properties.target.type).toBe('string')

      return new Response(JSON.stringify({
        id: 'msg_test',
        model: 'claude-sonnet-4-6',
        role: 'assistant',
        content: [{
          type: 'tool_use',
          id: 'toolu_test',
          name: 'scan_target',
          input: { target: '192.0.2.10' },
        }],
        stop_reason: 'tool_use',
        usage: { input_tokens: 12, output_tokens: 8 },
      }), { status: 200, headers: { 'content-type': 'application/json' } })
    })
    vi.stubGlobal('fetch', fetchMock)

    const llm = new AnthropicLlm({ model: 'claude-sonnet-4-6' })
    const request = {
      model: 'claude-sonnet-4-6',
      contents: [{ role: 'user', parts: [{ text: 'Scan the approved target.' }] }],
      config: {
        systemInstruction: 'Follow the agent instructions.',
        tools: [{
          functionDeclarations: [{
            name: 'scan_target',
            description: 'Scan a target in the authorized scope.',
            parameters: {
              type: 'OBJECT',
              properties: { target: { type: 'STRING' } },
              required: ['target'],
            },
          }],
        }],
      },
      liveConnectConfig: {},
      toolsDict: {},
    } as unknown as LlmRequest

    const iterator = llm.generateContentAsync(request)
    const result = await iterator.next()

    expect(fetchMock).toHaveBeenCalledOnce()
    expect(result.done).toBe(false)
    expect(result.value?.content?.parts?.[0]).toMatchObject({
      functionCall: {
        id: 'toolu_test',
        name: 'scan_target',
        args: { target: '192.0.2.10' },
      },
    })
    expect(result.value?.usageMetadata).toMatchObject({
      promptTokenCount: 12,
      candidatesTokenCount: 8,
      totalTokenCount: 20,
    })
  })
})
