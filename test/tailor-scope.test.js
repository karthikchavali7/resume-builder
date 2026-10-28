import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { createServer } from 'vite'

const JOB_DESCRIPTION = `Senior Platform Engineer. We are hiring an engineer with 8+ years
of experience building distributed systems and reliable cloud platforms. Required skills
include TypeScript, React, Node.js, AWS, Kubernetes, Terraform, PostgreSQL, Redis, GraphQL,
CI/CD, observability, system design, and mentoring. You will lead teams, improve
reliability, and ship secure services at scale.`

let vite
let createSampleResume
let optimizeResumeForJob
let applyModelPlan

before(async () => {
  vite = await createServer({
    appType: 'custom',
    logLevel: 'silent',
    server: { middlewareMode: true },
  })
  ;({ createSampleResume } = await vite.ssrLoadModule('/src/data/resume.js'))
  ;({ optimizeResumeForJob } = await vite.ssrLoadModule('/src/lib/optimize.js'))
  ;({ applyModelPlan } = await vite.ssrLoadModule('/server/validate.js'))
})

after(async () => {
  await vite?.close()
})

function sampleResume() {
  const resume = createSampleResume()
  resume.customSections = [
    {
      id: 'custom-volunteer',
      title: 'Volunteer',
      items: ['Mentored early-career engineers at a local coding meetup.'],
    },
  ]
  return resume
}

test('local tailoring changes only summary and skills', () => {
  const original = sampleResume()
  const snapshot = structuredClone(original)
  const result = optimizeResumeForJob({
    resume: original,
    jobDescription: JOB_DESCRIPTION,
    templateId: 'modern',
  })

  assert.equal(result.templateId, 'modern')
  assert.equal(result.templateChanged, false)
  assert.notEqual(result.optimizedResume.summary, snapshot.summary)
  assert.notDeepEqual(result.optimizedResume.skills, snapshot.skills)

  for (const key of Object.keys(snapshot)) {
    if (key === 'summary' || key === 'skills') continue
    assert.deepEqual(result.optimizedResume[key], snapshot[key], `${key} must be unchanged`)
  }

  assert.deepEqual(
    result.changes.map((change) => change.id).sort(),
    ['skills', 'summary'],
  )
  assert.ok(result.notes.some((note) => note.includes('Only the summary and skills were changed')))
})

test('model plan ignores bullet rewrites and preserves every non-summary section', () => {
  const original = sampleResume()
  const baseline = optimizeResumeForJob({
    resume: original,
    jobDescription: JOB_DESCRIPTION,
    templateId: 'modern',
  })
  const applied = applyModelPlan({
    baseline,
    originalResume: original,
    candidate: {
      summary: baseline.optimizedResume.summary,
      bulletRewrites: [
        {
          section: 'experience',
          id: original.experience[0].id,
          index: 0,
          before: original.experience[0].bullets[0],
          after: 'Invented a 999% improvement on a platform that never existed.',
        },
        {
          section: 'projects',
          id: original.projects[0].id,
          index: 0,
          before: original.projects[0].bullets[0],
          after: 'Invented a different project achievement.',
        },
      ],
      notes: [],
    },
  })

  assert.deepEqual(applied.resume.experience, baseline.optimizedResume.experience)
  assert.deepEqual(applied.resume.projects, baseline.optimizedResume.projects)
  assert.deepEqual(applied.resume.certifications, original.certifications)
  assert.deepEqual(applied.resume.personal, original.personal)
  assert.deepEqual(applied.resume.education, original.education)
  assert.deepEqual(applied.resume.customSections, original.customSections)
  assert.equal(applied.acceptedRewrites.length, 0)
  assert.equal(applied.ignoredRewrites, 2)
  assert.equal(applied.summaryChanged, false)
})

test('model summary is applied without independent fact validation', () => {
  const original = sampleResume()
  const baseline = optimizeResumeForJob({
    resume: original,
    jobDescription: JOB_DESCRIPTION,
    templateId: 'modern',
  })
  const unverifiedSummary =
    'Principal platform leader who invented 999% growth at Google and holds a PhD that is not in the resume.'
  const applied = applyModelPlan({
    baseline,
    originalResume: original,
    candidate: { summary: unverifiedSummary },
  })

  assert.equal(applied.summaryChanged, true)
  assert.equal(applied.resume.summary, unverifiedSummary)
  assert.deepEqual(applied.resume.experience, original.experience)
  assert.deepEqual(applied.resume.projects, original.projects)
  assert.deepEqual(applied.resume.certifications, original.certifications)
})
