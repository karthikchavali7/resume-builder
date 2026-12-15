import assert from 'node:assert/strict'
import test from 'node:test'
import { readConfig } from '../server/config.js'
import { clientKey, createRateLimiter } from '../server/security.js'

const request = (headers = {}, remoteAddress = '10.0.0.1') => ({
  headers,
  socket: { remoteAddress },
})

test('a forged X-Forwarded-For does not change the client key', () => {
  assert.equal(clientKey(request({ 'x-forwarded-for': '1.2.3.4' })), '10.0.0.1')
  assert.equal(
    clientKey(request({ 'x-forwarded-for': '1.2.3.4, 9.9.9.9' }), 'true-client-ip'),
    '9.9.9.9',
  )
})

test('the trusted proxy header wins when configured', () => {
  const req = request({ 'true-client-ip': '5.6.7.8', 'x-forwarded-for': '1.2.3.4, 5.6.7.8' })
  assert.equal(clientKey(req, 'true-client-ip'), '5.6.7.8')
})

test('rotating fake X-Forwarded-For values cannot bypass the limit', () => {
  const check = createRateLimiter({ max: 2, windowMs: 60_000 })
  const results = [1, 2, 3].map((n) =>
    check(request({ 'x-forwarded-for': `1.1.1.${n}` })).allowed,
  )
  assert.deepEqual(results, [true, true, false])
})

test('Render deployments trust True-Client-IP by default', () => {
  assert.equal(readConfig({ RENDER: 'true' }).rateLimit.ipHeader, 'true-client-ip')
  assert.equal(readConfig({}).rateLimit.ipHeader, '')
  assert.equal(readConfig({ CLIENT_IP_HEADER: 'bad header!' }).rateLimit.ipHeader, '')
})
