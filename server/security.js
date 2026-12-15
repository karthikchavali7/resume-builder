import { timingSafeEqual } from 'node:crypto'

function constantTimeEqual(left, right) {
  const a = Buffer.from(String(left ?? ''), 'utf8')
  const b = Buffer.from(String(right ?? ''), 'utf8')
  const length = Math.max(a.length, b.length, 1)
  const paddedA = Buffer.alloc(length)
  const paddedB = Buffer.alloc(length)
  a.copy(paddedA)
  b.copy(paddedB)
  return timingSafeEqual(paddedA, paddedB) && a.length === b.length
}

export function basicCredentials(req) {
  const header = String(req.headers.authorization ?? '')
  const match = header.match(/^Basic\s+(.+)$/i)
  if (!match) return null

  try {
    const decoded = Buffer.from(match[1], 'base64').toString('utf8')
    const separator = decoded.indexOf(':')
    if (separator < 0) return null
    return {
      username: decoded.slice(0, separator),
      password: decoded.slice(separator + 1),
    }
  } catch {
    return null
  }
}

export function isAuthorized(req, auth) {
  if (!auth?.enabled) return true
  const credentials = basicCredentials(req)
  if (!credentials) return false
  const usernameMatches = constantTimeEqual(credentials.username, auth.username)
  const passwordMatches = constantTimeEqual(credentials.password, auth.password)
  return usernameMatches && passwordMatches
}

export function sendAuthChallenge(res) {
  if (res.writableEnded || res.destroyed) return
  res.writeHead(401, {
    'WWW-Authenticate': 'Basic realm="Resume Builder", charset="UTF-8"',
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  })
  res.end('Authentication required.')
}

/**
 * Works out which client a request comes from. The first X-Forwarded-For
 * entry is written by the client, so trusting it would let anyone dodge the
 * limit by sending a new fake IP each time. Instead:
 * - with `ipHeader` set (CLIENT_IP_HEADER, e.g. "true-client-ip" on Render,
 *   whose edge overwrites it), use that header;
 * - otherwise use the TCP peer address.
 */
export function clientKey(req, ipHeader = '') {
  if (ipHeader) {
    const value = String(req.headers[ipHeader.toLowerCase()] ?? '')
      .split(',')[0]
      .trim()
    if (value) return value
    // The proxy did not send the header: the last X-Forwarded-For hop is the
    // one the nearest proxy added, which a client cannot forge.
    const hops = String(req.headers['x-forwarded-for'] ?? '')
      .split(',')
      .map((hop) => hop.trim())
      .filter(Boolean)
    if (hops.length) return hops[hops.length - 1]
  }
  return req.socket?.remoteAddress || 'unknown'
}

/**
 * Simple in-memory sliding-window limiter. It is intentionally small and
 * resets on restart; use edge-level protection for a larger public deployment.
 */
export function createRateLimiter({ max = 20, windowMs = 10 * 60 * 1000, ipHeader = '' } = {}) {
  const buckets = new Map()

  return function checkRateLimit(req) {
    const now = Date.now()
    const key = clientKey(req, ipHeader)
    const timestamps = (buckets.get(key) ?? []).filter(
      (timestamp) => now - timestamp < windowMs,
    )

    if (timestamps.length >= max) {
      const retryAfter = Math.max(
        1,
        Math.ceil((windowMs - (now - timestamps[0])) / 1000),
      )
      return { allowed: false, retryAfter }
    }

    timestamps.push(now)
    buckets.set(key, timestamps)

    if (buckets.size > 2_000) {
      for (const [bucketKey, values] of buckets) {
        const fresh = values.filter((timestamp) => now - timestamp < windowMs)
        if (fresh.length) buckets.set(bucketKey, fresh)
        else buckets.delete(bucketKey)
      }
    }

    return { allowed: true, remaining: Math.max(0, max - timestamps.length) }
  }
}
