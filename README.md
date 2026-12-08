# Autonomous Red-Team & Enterprise Monitoring Intelligence System

<p align="center">
  <img src="assets/github-branding.png" alt="Artemis Branding" width="100%">
</p>

## LLM provider configuration

Artemis agents support Gemini, Ollama, and Anthropic Claude.

Set one provider in your root `.env` file:

```dotenv
# Anthropic Claude
ARTEMIS_LLM_PROVIDER=anthropic
ANTHROPIC_API_KEY=sk-ant-your-api-key
ANTHROPIC_MODEL=claude-sonnet-4-6
```

For Gemini, set `ARTEMIS_LLM_PROVIDER=gemini` and configure `GEMINI_MODEL` plus the Google API key. For Ollama, set `ARTEMIS_LLM_PROVIDER=ollama`, `GEMINI_MODEL` to the Ollama model tag, and `OLLAMA_API_BASE` to the Ollama server URL.

The default `auto` provider keeps the existing behavior: it selects Ollama when `OLLAMA_API_BASE` is set, otherwise Gemini. Claude uses the Anthropic Messages API directly and does not require Google credentials. The current Claude adapter supports text and ADK function tools; multimodal inputs, streaming, and ADK live connections are not supported.

Keep API keys in `.env` or a secret manager. Do not commit real keys to Git.

---

