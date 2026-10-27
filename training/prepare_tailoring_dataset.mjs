/**
 * Convert collected resume+JD+approved-target rows into chat-format training data.
 *
 * For each row:
 *   1. run the same deterministic optimizer used by the app,
 *   2. bind each approved bullet target to its exact baseline bullet,
 *   3. validate the target with the app's fact-checking layer,
 *   4. build the exact system/user prompt used at inference,
 *   5. append the approved JSON as the assistant message.
 *
 * This script does not call any model or API.
 *
 * Usage:
 *   node training/prepare_tailoring_dataset.mjs \
 *     --data training/tailoring_dataset.example.jsonl \
 *     --out training/artifacts/tailoring/prepared.jsonl
 */

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { optimizeResumeForJob } from '../src/lib/optimize.js'
import { buildMessages } from '../server/prompt.js'
import { applyModelPlan } from '../server/validate.js'

const normalize = (value) => String(value ?? '').replace(/\s+/g, ' ').trim()

function parseArgs(argv) {
  const args = {
    data: 'training/tailoring_dataset.example.jsonl',
    out: 'training/artifacts/tailoring/prepared.jsonl',
    template: 'modern',
    skipInvalid: false,
  }
  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index]
    if (value === '--data') args.data = argv[++index]
    else if (value === '--out') args.out = argv[++index]
    else if (value === '--template') args.template = argv[++index]
    else if (value === '--skip-invalid') args.skipInvalid = true
    else throw new Error(`Unknown argument: ${value}`)
  }
  return args
}

function readRows(text) {
  const rows = []
  for (const [index, line] of text.split(/\r?\n/).entries()) {
    if (!line.trim()) continue
    try {
      rows.push({ line: index + 1, data: JSON.parse(line) })
    } catch (error) {
      throw new Error(`Line ${index + 1} is not valid JSON: ${error.message}`)
    }
  }
  return rows
}

function sectionItems(resume, section) {
  return section === 'experience' ? resume.experience ?? [] : resume.projects ?? []
}

function bindTargetBullet({ resume, baseline, targetBullet }) {
  const section = targetBullet?.section
  if (section !== 'experience' && section !== 'projects') {
    throw new Error(`unknown section ${section}`)
  }
  const item = sectionItems(resume, section).find(
    (entry) => entry.id === targetBullet.id,
  )
  if (!item) throw new Error(`unknown ${section} id ${targetBullet.id}`)
  const originalBullets = item.bullets ?? []
  const index = targetBullet.index
  if (!Number.isInteger(index) || index < 0 || index >= originalBullets.length) {
    throw new Error(`${section} ${targetBullet.id} index ${index} is out of range`)
  }
  const originalText = normalize(originalBullets[index])
  const baselineItem = sectionItems(baseline.optimizedResume, section).find(
    (entry) => entry.id === targetBullet.id,
  )
  if (!baselineItem) throw new Error(`baseline is missing ${section} id ${targetBullet.id}`)
  const baselineIndex = (baselineItem.bullets ?? []).findIndex(
    (bullet) => normalize(bullet) === originalText,
  )
  if (baselineIndex < 0) {
    throw new Error(
      `baseline has no bullet matching ${section} ${targetBullet.id} index ${index}`,
    )
  }
  const before = normalize(baselineItem.bullets[baselineIndex])
  const after = normalize(targetBullet.after)
  if (!after) throw new Error('approved bullet after text is empty')
  if (before.toLowerCase() === after.toLowerCase()) {
    throw new Error(`approved bullet is unchanged: ${section} ${targetBullet.id} index ${index}`)
  }
  return {
    section,
    id: targetBullet.id,
    index: baselineIndex,
    before,
    after,
    evidence: targetBullet.evidence,
  }
}

function prepareRow({ row, template }) {
  if (!row.resume || !row.job_description || !row.target) {
    throw new Error('missing resume, job_description, or target')
  }
  const jobDescription = String(row.job_description).trim()
  const baseline = optimizeResumeForJob({
    resume: row.resume,
    jobDescription,
    templateId: row.templateId || template,
  })

  const bulletRewrites = (row.target.bullets ?? []).map((targetBullet) =>
    bindTargetBullet({ resume: row.resume, baseline, targetBullet }),
  )

  const candidate = {
    summary: normalize(row.target.summary),
    summaryEvidence: Array.isArray(row.target.summaryEvidence)
      ? row.target.summaryEvidence
      : [],
    bulletRewrites,
  }

  const applied = applyModelPlan({
    baseline,
    originalResume: row.resume,
    candidate,
  })

  const baselineSummary = normalize(baseline.optimizedResume.summary)
  const targetSummary = normalize(row.target.summary)
  const summaryTargetChanged = targetSummary.toLowerCase() !== baselineSummary.toLowerCase()

  if (summaryTargetChanged && !applied.summaryChanged) {
    const rejected = applied.rejectedRewrites.find((entry) => entry.section === 'summary')
    throw new Error(
      `summary rejected by the fact checker${rejected ? `: ${rejected.reason}` : ''}${
        applied.warnings.length ? ` (${applied.warnings.join(' | ')})` : ''
      }`,
    )
  }

  const acceptedByKey = new Map(
    applied.acceptedRewrites.map((entry) => [
      `${entry.section}:${entry.id}:${entry.index}`,
      entry,
    ]),
  )

  const approvedRewrites = bulletRewrites.map((rewrite) => {
    const key = `${rewrite.section}:${rewrite.id}:${rewrite.index}`
    const accepted = acceptedByKey.get(key)
    if (!accepted) {
      const rejected = applied.rejectedRewrites.find(
        (entry) =>
          entry.section === rewrite.section &&
          entry.id === rewrite.id &&
          entry.index === rewrite.index,
      )
      throw new Error(
        `bullet rejected by the fact checker: ${key}${rejected ? ` (${rejected.reason})` : ''}`,
      )
    }
    return {
      section: accepted.section,
      id: accepted.id,
      index: accepted.index,
      before: accepted.before,
      after: accepted.after,
      evidence: rewrite.evidence,
    }
  })

  if (applied.warnings.length) {
    throw new Error(`fact-check warnings: ${applied.warnings.join(' | ')}`)
  }

  const assistant = {
    summary: summaryTargetChanged ? normalize(applied.resume.summary) : targetSummary,
    summaryEvidence: summaryTargetChanged ? row.target.summaryEvidence ?? [] : [],
    bulletRewrites: approvedRewrites,
  }

  return {
    id: row.id,
    split: row.split,
    source: row.source,
    messages: [
      ...buildMessages({
        resume: row.resume,
        baseline,
        jobDescription,
      }),
      {
        role: 'assistant',
        content: JSON.stringify(assistant),
      },
    ],
    metadata: {
      targetRole: row.target_role ?? null,
      seniority: row.seniority ?? null,
      license: row.license ?? null,
      consent: row.consent ?? null,
      summaryChanged: summaryTargetChanged,
      bulletsRewritten: approvedRewrites.length,
    },
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const dataPath = path.resolve(args.data)
  const outPath = path.resolve(args.out)
  const rows = readRows(await readFile(dataPath, 'utf8'))
  const prepared = []
  const errors = []

  for (const { line, data } of rows) {
    try {
      prepared.push(prepareRow({ row: data, template: args.template }))
    } catch (error) {
      const message = `line ${line} (${data?.id ?? 'no id'}): ${error.message}`
      errors.push(message)
      if (!args.skipInvalid) {
        console.error(`FAIL ${message}`)
      }
    }
  }

  if (errors.length && !args.skipInvalid) {
    console.error(`\n${errors.length} row(s) failed. Fix them before training.`)
    process.exitCode = 1
    return
  }

  await mkdir(path.dirname(outPath), { recursive: true })
  const body = prepared.map((row) => JSON.stringify(row)).join('\n') + '\n'
  await writeFile(outPath, body, 'utf8')
  console.log(`Prepared ${prepared.length} row(s) from ${rows.length} input row(s).`)
  console.log(`Output: ${outPath}`)
  if (errors.length) {
    console.log(`Skipped ${errors.length} invalid row(s):`)
    for (const error of errors) console.log(`- ${error}`)
  }
  const splits = prepared.reduce((counts, row) => {
    counts[row.split] = (counts[row.split] ?? 0) + 1
    return counts
  }, {})
  console.log('Split counts:', splits)
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
