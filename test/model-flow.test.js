import assert from 'node:assert/strict'
import test, { after, before, afterEach } from 'node:test'
import { createServer } from 'vite'

// These tests replace fetch with a fake model endpoint, so they never call a
// real provider.
const JOB = `Site Reliability Engineer. Requirements: Linux, Docker, Kubernetes, CI/CD,
Prometheus, Grafana, Splunk, load testing with JMeter, Python or Bash, AWS, Terraform,
incident response. You will improve reliability and latency of production services.`

const config = {
  llm: {
    configured: true,
    baseUrl: 'https://model.invalid/v1',
    baseUrlHost: 'model.invalid',
    model: 'fake-model',
    apiKey: 'test-key',
    timeoutMs: 5_000,
    maxTokens: 1024,
    temperature: 0,
    jsonMode: true,
  },
}

let vite
let tailorResume
let requestChatCompletion
let createSampleResume
const realFetch = globalThis.fetch

before(async () => {
  vite = await createServer({ appType: 'custom', logLevel: 'silent', server: { middlewareMode: true } })
  ;({ tailorResume } = await vite.ssrLoadModule('/server/tailor.js'))
  ;({ requestChatCompletion } = await vite.ssrLoadModule('/server/llm.js'))
  ;({ createSampleResume } = await vite.ssrLoadModule('/src/data/resume.js'))
})

after(async () => {
  await vite?.close()
})

afterEach(() => {
  globalThis.fetch = realFetch
})

const modelReply = (content, status = 200) =>
  new Response(
    status === 200
      ? JSON.stringify({ model: 'fake-model', choices: [{ message: { content: JSON.stringify(content) } }] })
      : JSON.stringify({ error: { code: status, message: 'This model is currently experiencing high demand.' } }),
    { status, headers: { 'Content-Type': 'application/json' } },
  )

test('busy-provider 503s are retried before falling back', async () => {
  let calls = 0
  globalThis.fetch = async () => {
    calls += 1
    return calls < 3 ? modelReply(null, 503) : modelReply({ ok: true })
  }
  const result = await requestChatCompletion({ llm: config.llm, messages: [] })
  assert.equal(calls, 3)
  assert.match(result.content, /"ok":true/)
})

test('an unchanged summary is not labelled model-polished, and no template line is added', async () => {
  const resume = createSampleResume()
  const role = resume.experience[0]
  globalThis.fetch = async () =>
    modelReply({
      summary: resume.summary,
      summaryEvidence: [],
      experienceAdditions: [
        { roleId: role.id, bullets: ['Kept production services reliable with Docker and Kubernetes.'] },
      ],
      notes: [],
    })

  const result = await tailorResume({
    mode: 'job',
    resume,
    jobDescription: JOB,
    templateId: 'modern',
    includeUnsupportedSkills: true,
    includeExperienceAdditions: true,
    config,
  })

  const labels = result.changes.map((change) => change.label)
  if (result.optimizedResume.summary === resume.summary) {
    assert.ok(!labels.includes('Model-polished summary'), labels.join(' | '))
  }
  const added = result.optimizedResume.experience[0].bullets.slice(role.bullets.length)
  assert.ok(added.every((bullet) => !/^Delivered production work aligned with/.test(bullet)), added.join(' | '))
})
