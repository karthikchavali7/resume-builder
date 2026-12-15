const DEFAULTS = {
  port: 8787,
  timeoutMs: 120_000,
  maxTokens: 4096,
  temperature: 0.2,
}

const toText = (value) => String(value ?? '').trim()

const toNumber = (value, fallback) => {
  const text = toText(value)
  if (!text) return fallback
  const parsed = Number(text)
  return Number.isFinite(parsed) ? parsed : fallback
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

const toBoolean = (value, fallback) => {
  const normalized = toText(value).toLowerCase()
  if (!normalized) return fallback
  if (['1', 'true', 'yes', 'on'].includes(normalized)) return true
  if (['0', 'false', 'no', 'off'].includes(normalized)) return false
  return fallback
}

function isLocalEndpoint(baseUrl) {
  return /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)(?::\d+)?(?:\/|$)/i.test(
    baseUrl,
  )
}

/**
 * Reads backend configuration from environment variables. The API key is kept
 * server-side and is never included in health responses.
 */
export function readConfig(env = process.env) {
  const baseUrl = toText(env.LLM_BASE_URL) || 'http://127.0.0.1:11434/v1'
  const model = toText(env.LLM_MODEL)
  const apiKey = toText(env.LLM_API_KEY)
  const localEndpoint = isLocalEndpoint(baseUrl)
  const authPassword = toText(env.APP_PASSWORD)
  const rateLimitEnabled = toBoolean(env.RATE_LIMIT_ENABLED, Boolean(authPassword))

  let parsedUrl = null
  try {
    parsedUrl = new URL(baseUrl)
  } catch {
    parsedUrl = null
  }
  const validBaseUrl =
    Boolean(parsedUrl) && ['http:', 'https:'].includes(parsedUrl.protocol)

  const missing = []
  if (!model) missing.push('LLM_MODEL')
  if (!validBaseUrl) missing.push('a valid LLM_BASE_URL')
  if (!apiKey && !localEndpoint) missing.push('LLM_API_KEY')

  const configured = Boolean(model && validBaseUrl && (apiKey || localEndpoint))
  let reason = null
  if (!configured) {
    if (!model) {
      reason =
        'Set LLM_MODEL in .env to enable model-written wording. The local agent stays available either way.'
    } else if (!validBaseUrl) {
      reason = 'LLM_BASE_URL must be a valid http(s) URL. The local agent will be used.'
    } else if (!apiKey && !localEndpoint) {
      reason =
        'LLM_API_KEY is required for a remote model endpoint. The local agent will be used.'
    }
  }

  return {
    host: toText(env.HOST) || '127.0.0.1',
    port: Math.round(clamp(toNumber(env.PORT, DEFAULTS.port), 1, 65535)),
    appOrigin: toText(env.APP_ORIGIN),
    auth: {
      enabled: Boolean(authPassword),
      username: toText(env.APP_USERNAME) || 'friend',
      password: authPassword,
    },
    rateLimit: {
      enabled: rateLimitEnabled,
      max: Math.round(clamp(toNumber(env.RATE_LIMIT_MAX, 20), 1, 1_000)),
      // Header a trusted proxy sets to the visitor's IP. Leave empty unless
      // the app runs behind such a proxy, or clients could forge it.
      // Render sets RENDER=true and its edge always sends True-Client-IP.
      ipHeader: /^[a-z0-9-]{1,64}$/i.test(toText(env.CLIENT_IP_HEADER))
        ? toText(env.CLIENT_IP_HEADER).toLowerCase()
        : toBoolean(env.RENDER, false)
          ? 'true-client-ip'
          : '',
      windowMs: Math.round(
        clamp(toNumber(env.RATE_LIMIT_WINDOW_MS, 10 * 60 * 1000), 1_000, 86_400_000),
      ),
    },
    llm: {
      baseUrl,
      baseUrlHost: parsedUrl?.host ?? '',
      model,
      apiKey,
      localEndpoint,
      configured,
      missing,
      reason,
      timeoutMs: Math.round(
        clamp(toNumber(env.LLM_TIMEOUT_MS, DEFAULTS.timeoutMs), 5_000, 600_000),
      ),
      maxTokens: Math.round(
        clamp(toNumber(env.LLM_MAX_TOKENS, DEFAULTS.maxTokens), 512, 16_384),
      ),
      temperature: clamp(toNumber(env.LLM_TEMPERATURE, DEFAULTS.temperature), 0, 1.5),
      jsonMode: toBoolean(env.LLM_JSON_MODE, true),
    },
  }
}
