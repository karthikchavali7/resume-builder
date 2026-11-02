import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { readConfig } from './config.js'
import { loadEnv } from './env.js'
import {
  createRateLimiter,
  isAuthorized,
  sendAuthChallenge,
} from './security.js'
import { tailorResume } from './tailor.js'

const PROJECT_ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)))
const DIST_DIR = join(PROJECT_ROOT, 'dist')
const MAX_BODY_BYTES = 2 * 1024 * 1024
const MAX_JD_CHARS = 30_000

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
}

function httpError(status, message) {
  const error = new Error(message)
  error.status = status
  return error
}

function isAllowedOrigin(origin, config) {
  if (!origin) return false
  const configuredOrigin = String(config.appOrigin ?? '').replace(/\/+$/, '')
  if (configuredOrigin && origin === configuredOrigin) return true
  try {
    const parsed = new URL(origin)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false
    return ['localhost', '127.0.0.1', '[::1]', '0.0.0.0'].includes(parsed.hostname)
  } catch {
    return false
  }
}

function corsHeaders(req, config) {
  const origin = req.headers.origin
  if (!isAllowedOrigin(origin, config)) return {}
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Accept',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  }
}

function sendJson(req, res, status, payload, cors, extraHeaders = {}) {
  if (res.writableEnded || res.destroyed) return
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...cors,
    ...extraHeaders,
  })
  res.end(body)
}

function sendOptions(res, cors) {
  if (res.writableEnded) return
  res.writeHead(204, {
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...cors,
  })
  res.end()
}

async function readJsonBody(req) {
  const chunks = []
  let total = 0

  for await (const chunk of req) {
    total += chunk.length
    if (total > MAX_BODY_BYTES) {
      throw httpError(413, 'The request body is too large.')
    }
    chunks.push(chunk)
  }

  if (total === 0) throw httpError(400, 'A JSON request body is required.')

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw httpError(400, 'The request body must be valid JSON.')
  }
}

function validateTailorPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw httpError(400, 'Expected a JSON object.')
  }
  if (!body.resume || typeof body.resume !== 'object' || Array.isArray(body.resume)) {
    throw httpError(400, 'A resume object is required.')
  }

  const mode = body.mode === 'resume' ? 'resume' : 'job'
  let jobDescription = ''
  if (mode === 'job') {
    if (typeof body.jobDescription !== 'string') {
      throw httpError(400, 'A job description string is required.')
    }

    jobDescription = body.jobDescription.trim()
    if (jobDescription.length < 40) {
      throw httpError(
        400,
        'Paste a fuller job description — at least a few requirements and responsibilities.',
      )
    }
    if (jobDescription.length > MAX_JD_CHARS) {
      throw httpError(
        413,
        `The job description is too long. Limit it to ${MAX_JD_CHARS.toLocaleString()} characters.`,
      )
    }
  }

  return {
    mode,
    resume: body.resume,
    jobDescription,
    templateId:
      typeof body.templateId === 'string' && body.templateId.trim()
        ? body.templateId.trim()
        : 'modern',
    includeUnsupportedSkills: mode === 'job' && body.includeUnsupportedSkills === true,
    includeExperienceAdditions: mode === 'job' && body.includeExperienceAdditions === true,
  }
}

function healthPayload(config) {
  return {
    ok: true,
    configured: config.llm.configured,
    provider: 'openai-compatible',
    model: config.llm.model || null,
    baseUrlHost: config.llm.baseUrlHost || null,
    localEndpoint: config.llm.localEndpoint,
    jsonMode: config.llm.jsonMode,
    timeoutMs: config.llm.timeoutMs,
    reason: config.llm.reason,
    features: {
      localFallback: true,
      factCheckedRewrites: false,
      unsupportedSkillAdditions: true,
      experienceAdditions: true,
      resumeOnlyOptimization: true,
      structuredContactFieldsOmitted: true,
      freeTextContactDetailsScrubbed: false,
      authRequired: config.auth.enabled,
    },
  }
}

async function handleTailor(req, res, config, cors) {
  const startedAt = Date.now()
  let payload

  try {
    payload = validateTailorPayload(await readJsonBody(req))
  } catch (error) {
    const status = Number.isInteger(error.status) ? error.status : 400
    sendJson(req, res, status, { error: error.message }, cors)
    return
  }

  const controller = new AbortController()
  const abort = () => controller.abort()
  req.once('aborted', abort)
  res.once('close', () => {
    if (!res.writableEnded) abort()
  })

  try {
    const result = await tailorResume({
      ...payload,
      config,
      signal: controller.signal,
    })

    sendJson(req, res, 200, result, cors)
    console.log(
      `[api] tailor mode=${result.mode ?? payload.mode} source=${result.source} model=${
        result.model ?? '-'
      } ` +
        `summary=${result.llm?.summaryChanged ? 'model' : 'local'} ${
          result.mode === 'resume'
            ? `bullets=${result.bulletsRewritten ?? 0}`
            : `experience=${result.llm?.experienceAdditions ?? 0}`
        } ms=${Date.now() - startedAt}`,
    )
  } catch (error) {
    if (error?.name === 'AbortError' || res.destroyed) return

    const status = Number.isInteger(error.status) ? error.status : 500
    if (status >= 500) console.error('[api] tailor failed', error)
    else console.warn(`[api] tailor rejected: ${error.message}`)

    sendJson(
      req,
      res,
      status,
      {
        error:
          status >= 500
            ? 'The optimization service failed. The local agent can still run in the browser.'
            : error.message,
      },
      cors,
    )
  } finally {
    req.off('aborted', abort)
  }
}

async function serveFile(req, res, filePath, cacheControl) {
  const data = await readFile(filePath)
  if (res.writableEnded || res.destroyed) return

  res.writeHead(200, {
    'Content-Type': MIME_TYPES[extname(filePath).toLowerCase()] ?? 'application/octet-stream',
    'Content-Length': data.length,
    'Cache-Control': cacheControl,
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'X-Frame-Options': 'DENY',
  })

  if (req.method === 'HEAD') res.end()
  else res.end(data)
}

async function serveStatic(req, res, url) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendJson(req, res, 405, { error: 'Method not allowed.' }, {})
    return
  }

  let pathname
  try {
    pathname = decodeURIComponent(url.pathname)
  } catch {
    sendJson(req, res, 400, { error: 'Invalid URL.' }, {})
    return
  }

  const relative = pathname.replace(/^\/+/, '')
  const filePath = resolve(DIST_DIR, relative || 'index.html')
  if (filePath !== DIST_DIR && !filePath.startsWith(`${DIST_DIR}${sep}`)) {
    sendJson(req, res, 403, { error: 'Forbidden.' }, {})
    return
  }

  try {
    await serveFile(
      req,
      res,
      filePath,
      relative.startsWith('assets/')
        ? 'public, max-age=31536000, immutable'
        : 'no-cache',
    )
    return
  } catch {
    if (relative.startsWith('assets/')) {
      sendJson(req, res, 404, { error: 'Asset not found.' }, {})
      return
    }
  }

  try {
    await serveFile(req, res, join(DIST_DIR, 'index.html'), 'no-cache')
  } catch {
    sendJson(
      req,
      res,
      404,
      {
        error:
          'Frontend build not found. Run "npm run build" first, or use "npm run dev" with the API server.',
      },
      {},
    )
  }
}

export function createAppServer(config) {
  const checkRateLimit = config.rateLimit.enabled
    ? createRateLimiter(config.rateLimit)
    : () => ({ allowed: true })

  const server = createServer(async (req, res) => {
    let cors = {}

    try {
      const url = new URL(req.url ?? '/', 'http://localhost')
      cors = corsHeaders(req, config)

      if (url.pathname === '/healthz' && req.method === 'GET') {
        sendJson(req, res, 200, { ok: true }, {})
        return
      }

      if (
        (url.pathname === '/api' || url.pathname.startsWith('/api/')) &&
        req.method === 'OPTIONS'
      ) {
        sendOptions(res, cors)
        return
      }

      if (!isAuthorized(req, config.auth)) {
        sendAuthChallenge(res)
        return
      }

      if (url.pathname === '/api/health' && req.method === 'GET') {
        sendJson(req, res, 200, healthPayload(config), cors)
        return
      }

      if (url.pathname === '/api/tailor' && req.method === 'POST') {
        const rate = checkRateLimit(req)
        if (!rate.allowed) {
          sendJson(
            req,
            res,
            429,
            {
              error: `Too many tailoring requests. Try again in ${rate.retryAfter} seconds.`,
            },
            cors,
            { 'Retry-After': String(rate.retryAfter) },
          )
          return
        }
        await handleTailor(req, res, config, cors)
        return
      }

      if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
        sendJson(req, res, 404, { error: 'API route not found.' }, cors)
        return
      }

      await serveStatic(req, res, url)
    } catch (error) {
      console.error('[server] request failed', error)
      if (!res.headersSent) {
        sendJson(req, res, 500, { error: 'Internal server error.' }, cors)
      } else if (!res.writableEnded) {
        res.end()
      }
    }
  })

  server.on('clientError', (error, socket) => {
    if (socket.writable) {
      socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n')
    }
  })

  return server
}

export function startServer(config) {
  const server = createAppServer(config)
  return new Promise((resolveServer, reject) => {
    const onError = (error) => {
      server.off('listening', onListening)
      reject(error)
    }
    const onListening = () => {
      server.off('error', onError)
      resolveServer(server)
    }
    server.once('error', onError)
    server.once('listening', onListening)
    server.listen(config.port, config.host)
  })
}

const isDirectRun =
  Boolean(process.argv[1]) && pathToFileURL(resolve(process.argv[1])).href === import.meta.url

if (isDirectRun) {
  loadEnv(join(PROJECT_ROOT, '.env'))
  const config = readConfig()

  startServer(config)
    .then((server) => {
      console.log(`[server] API listening on http://${config.host}:${config.port}`)
      if (config.llm.configured) {
        console.log(
          `[server] Model backend ready: ${config.llm.model} via ${config.llm.baseUrlHost}`,
        )
      } else {
        console.log(
          `[server] Model backend not configured — local agent only. ${
            config.llm.reason ?? ''
          }`.trim(),
        )
      }
      console.log(
        config.auth.enabled
          ? '[server] Optional Basic auth enabled.'
          : config.rateLimit.enabled
            ? '[server] Auth disabled; per-IP rate limiting is on.'
            : '[server] Auth disabled; anyone with the URL can use this instance.',
      )

      const shutdown = () => {
        console.log('[server] Shutting down.')
        server.close(() => process.exit(0))
      }
      process.once('SIGINT', shutdown)
      process.once('SIGTERM', shutdown)
    })
    .catch((error) => {
      if (error?.code === 'EADDRINUSE') {
        console.error(
          `[server] Port ${config.port} is already in use. Set PORT in .env to use another port.`,
        )
      } else {
        console.error('[server] Could not start:', error)
      }
      process.exitCode = 1
    })
}
