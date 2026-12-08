import { OllamaModel } from '@yagolopez/adk-utils'
import { AnthropicLlm } from './anthropic.js'

export type ResolvedModel = string | InstanceType<typeof OllamaModel> | AnthropicLlm

/**
 * Model for @google/adk LlmAgent.
 *
 * - `ARTEMIS_LLM_PROVIDER=gemini` — use `GEMINI_MODEL` as a Google Gemini model id.
 * - `ARTEMIS_LLM_PROVIDER=ollama` — use Ollama via @yagolopez/adk-utils.
 * - `ARTEMIS_LLM_PROVIDER=anthropic` — use the Anthropic Messages API with `ANTHROPIC_API_KEY`.
 * - `ARTEMIS_LLM_PROVIDER=auto` (default) — if `OLLAMA_API_BASE` is set, use Ollama; otherwise Gemini.
 *
 * From Docker, point Ollama on the host at `http://host.docker.internal:11434`.
 */
export function getModel(): ResolvedModel {
  const provider = (process.env.ARTEMIS_LLM_PROVIDER ?? 'auto').toLowerCase()
  const ollamaBaseUrl = process.env.OLLAMA_API_BASE?.trim()

  if (provider === 'anthropic') {
    return new AnthropicLlm({
      model: process.env.ANTHROPIC_MODEL?.trim() || 'claude-sonnet-4-6',
    })
  }

  const modelName = process.env.GEMINI_MODEL ?? 'gemini-2.5-pro'

  if (provider === 'gemini') {
    return modelName
  }

  if (provider === 'ollama') {
    if (!ollamaBaseUrl) {
      throw new Error(
        'ARTEMIS_LLM_PROVIDER=ollama requires OLLAMA_API_BASE (e.g. http://localhost:11434 or http://host.docker.internal:11434 in Docker).',
      )
    }
    return new OllamaModel(modelName, ollamaBaseUrl)
  }

  if (provider !== 'auto') {
    throw new Error(
      `Unsupported ARTEMIS_LLM_PROVIDER="${provider}". Use auto, gemini, ollama, or anthropic.`,
    )
  }

  if (ollamaBaseUrl) {
    return new OllamaModel(modelName, ollamaBaseUrl)
  }

  return modelName
}
