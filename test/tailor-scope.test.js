import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { createServer } from 'vite'

const JOB_DESCRIPTION = `Senior Platform Engineer. We are hiring an engineer with 8+ years
of experience building distributed systems and reliable cloud platforms. Required skills
include TypeScript, React, Node.js, AWS, Kubernetes, Terraform, PostgreSQL, Redis, GraphQL,
CI/CD, observability, system design, and mentoring. You will lead teams, improve
reliability, and ship secure services at scale.`

const MOBILE_JOB_DESCRIPTION = `Senior Android Engineer. We are hiring a mobile engineer with
6+ years of experience building native Android applications. Required skills include Kotlin,
Swift, Android, unit testing, Jetpack Compose, REST APIs, Git, CI/CD, and Agile delivery. You
will build secure mobile experiences, partner with product and design, and ship reliable apps
at scale. Strong communication and mentoring skills are preferred.`

let vite
let createSampleResume
let createBlankResume
let optimizeResumeForJob
let optimizeResumeForAts
let applyModelPlan
let applyResumePlan

before(async () => {
  vite = await createServer({
    appType: 'custom',
    logLevel: 'silent',
    server: { middlewareMode: true },
  })
  ;({ createSampleResume, createBlankResume } = await vite.ssrLoadModule(
    '/src/data/resume.js',
  ))
  ;({ optimizeResumeForJob, optimizeResumeForAts } = await vite.ssrLoadModule(
    '/src/lib/optimize.js',
  ))
  ;({ applyModelPlan, applyResumePlan } = await vite.ssrLoadModule('/server/validate.js'))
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

test('missing job requirements are not added unless the option is enabled', () => {
  const original = sampleResume()
  const result = optimizeResumeForJob({
    resume: original,
    jobDescription: MOBILE_JOB_DESCRIPTION,
    templateId: 'modern',
  })
  const skillText = result.optimizedResume.skills
    .flatMap((group) => group.items.split(','))
    .join(', ')
    .toLowerCase()

  for (const term of ['kotlin', 'swift', 'android', 'unit testing']) {
    assert.equal(skillText.includes(term), false, `${term} must not be added by default`)
    assert.ok(
      result.gaps.some((gap) => gap.toLowerCase() === term),
      `${term} must remain a gap`,
    )
  }
  assert.equal(result.unsupportedSkillsAdded.length, 0)
})

test('enabled option adds exact missing job requirements to skills', () => {
  const original = sampleResume()
  const snapshot = structuredClone(original)
  const result = optimizeResumeForJob({
    resume: original,
    jobDescription: MOBILE_JOB_DESCRIPTION,
    templateId: 'modern',
    includeUnsupportedSkills: true,
  })
  const skillText = result.optimizedResume.skills
    .flatMap((group) => group.items.split(','))
    .map((term) => term.trim())
    .join(', ')

  for (const term of ['Kotlin', 'Swift', 'Android', 'Unit testing']) {
    assert.ok(skillText.includes(term), `${term} must be added to skills`)
    assert.ok(result.skillsAdded.includes(term), `${term} must be reported as added`)
    assert.ok(
      result.unsupportedSkillsAdded.includes(term),
      `${term} must be flagged as unsupported`,
    )
    assert.equal(result.gaps.includes(term), false, `${term} must no longer be a gap`)
  }

  assert.ok(
    result.notes.some((note) => note.includes('without resume evidence')),
    'the result must warn about terms added without evidence',
  )
  for (const key of Object.keys(snapshot)) {
    if (key === 'summary' || key === 'skills') continue
    assert.deepEqual(result.optimizedResume[key], snapshot[key], `${key} must be unchanged`)
  }
})

test('model experience additions are append-only and preserve existing bullets', () => {
  const original = sampleResume()
  const baseline = optimizeResumeForJob({
    resume: original,
    jobDescription: MOBILE_JOB_DESCRIPTION,
    templateId: 'modern',
    includeExperienceAdditions: true,
  })
  const latestRole = original.experience[0]
  const added = 'Built Kotlin and Swift features for Android and iOS workflows.'
  const applied = applyModelPlan({
    baseline,
    originalResume: original,
    candidate: {
      summary: baseline.optimizedResume.summary,
      experienceAdditions: [
        {
          roleId: latestRole.id,
          bullets: [added, original.experience[0].bullets[0], ''],
        },
      ],
    },
  })

  assert.equal(applied.experienceChanged, true)
  assert.deepEqual(applied.addedExperienceBullets, [added])
  assert.deepEqual(applied.resume.experience[0].bullets, [...latestRole.bullets, added])
  assert.deepEqual(applied.resume.experience.slice(1), original.experience.slice(1))
  assert.equal(applied.summaryChanged, false)
  assert.equal(applied.ignoredExperienceAdditions, 2)
})

test('model experience additions are ignored when the option is disabled', () => {
  const original = sampleResume()
  const baseline = optimizeResumeForJob({
    resume: original,
    jobDescription: MOBILE_JOB_DESCRIPTION,
    templateId: 'modern',
  })
  const applied = applyModelPlan({
    baseline,
    originalResume: original,
    candidate: {
      summary: baseline.optimizedResume.summary,
      experienceAdditions: [
        {
          roleId: original.experience[0].id,
          bullets: ['An unapproved experience claim.'],
        },
      ],
    },
  })

  assert.equal(applied.experienceChanged, false)
  assert.deepEqual(applied.resume.experience, original.experience)
  assert.equal(applied.ignoredExperienceAdditions, 1)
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

test('resume-only local optimization fills a missing summary without touching other sections', () => {
  const original = sampleResume()
  original.summary = ''
  const snapshot = structuredClone(original)
  const result = optimizeResumeForAts({ resume: original, templateId: 'modern' })

  assert.equal(result.mode, 'resume')
  assert.equal(result.templateId, 'modern')
  assert.equal(result.jobDescription, '')
  assert.ok(result.optimizedResume.summary.length > 0)
  assert.ok(result.optimizedResume.summary.includes(original.personal.title))
  assert.equal(result.summary.changed, true)
  assert.deepEqual(
    result.changes.map((change) => change.id),
    ['summary'],
  )

  for (const key of Object.keys(snapshot)) {
    if (key === 'summary') continue
    assert.deepEqual(result.optimizedResume[key], snapshot[key], `${key} must be unchanged`)
  }
})

test('resume-only local optimization leaves an existing summary and bullet counts alone', () => {
  const original = sampleResume()
  const snapshot = structuredClone(original)
  const result = optimizeResumeForAts({ resume: original, templateId: 'modern' })

  assert.equal(result.optimizedResume.summary, snapshot.summary)
  assert.equal(result.summary.changed, false)
  assert.equal(result.changes.length, 0)
  assert.equal(result.bulletsRewritten, 0)
  assert.deepEqual(result.optimizedResume, snapshot)
})

test('resume-only local optimization does not invent a summary for an empty resume', () => {
  const original = createBlankResume()
  const result = optimizeResumeForAts({ resume: original, templateId: 'modern' })

  assert.equal(result.mode, 'resume')
  assert.equal(result.optimizedResume.summary, '')
  assert.equal(result.summary.changed, false)
  assert.equal(result.changes.length, 0)
  assert.deepEqual(result.optimizedResume, original)
})

test('resume-only model plan rewrites existing bullets in place and preserves scope', () => {
  const original = sampleResume()
  const baseline = optimizeResumeForAts({ resume: original, templateId: 'modern' })
  const role = original.experience[0]
  const before = role.bullets[0]
  const after = 'Led the same platform work with clearer, stronger wording.'
  const applied = applyResumePlan({
    baseline,
    candidate: {
      summary: baseline.optimizedResume.summary,
      bulletRewrites: [
        { roleId: role.id, index: 0, after },
        { roleId: role.id, index: 0, after: 'A duplicate rewrite should be ignored.' },
        { roleId: role.id, index: 999, after: 'Out of range.' },
        { roleId: 'missing-role', index: 0, after: 'Unknown role.' },
      ],
    },
  })

  assert.equal(applied.summaryChanged, false)
  assert.equal(applied.bulletsRewritten, 1)
  assert.deepEqual(applied.bulletChanges, [
    { roleId: role.id, index: 0, before, after },
  ])
  assert.equal(applied.ignoredRewrites, 3)
  assert.equal(applied.resume.experience[0].bullets.length, role.bullets.length)
  assert.equal(applied.resume.experience[0].bullets[0], after)
  assert.deepEqual(applied.resume.experience.slice(1), original.experience.slice(1))
  assert.deepEqual(applied.resume.projects, original.projects)
  assert.deepEqual(applied.resume.skills, original.skills)
  assert.deepEqual(applied.resume.education, original.education)
  assert.deepEqual(applied.resume.certifications, original.certifications)
  assert.deepEqual(applied.resume.personal, original.personal)
})

test('resume-only model plan cannot add roles, bullets, or skills', () => {
  const original = sampleResume()
  const baseline = optimizeResumeForAts({ resume: original, templateId: 'modern' })
  const applied = applyResumePlan({
    baseline,
    candidate: {
      summary: baseline.optimizedResume.summary,
      experience: [
        ...baseline.optimizedResume.experience,
        { id: 'invented-role', role: 'Invented role', bullets: ['Invented bullet'] },
      ],
      experienceAdditions: [
        { roleId: original.experience[0].id, bullets: ['Invented extra bullet'] },
      ],
      skills: [{ category: 'Invented', items: 'InventedSkill' }],
    },
  })

  assert.equal(applied.bulletsRewritten, 0)
  assert.deepEqual(applied.resume.experience, baseline.optimizedResume.experience)
  assert.deepEqual(applied.resume.skills, baseline.optimizedResume.skills)
  assert.equal(
    applied.resume.experience.flatMap((role) => role.bullets).length,
    original.experience.flatMap((role) => role.bullets).length,
  )
})
