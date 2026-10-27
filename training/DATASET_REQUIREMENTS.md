# Tailoring Model — Dataset and Training Requirements

This document defines the minimum data and compute needed to fine-tune an open-weight
instruct model for the resume tailoring agent. It is not a classifier dataset. Every
training example must contain a job description and an approved, fact-preserving rewrite.

## 1. What we are training

Recommended first version:

- Base model: an open-weight instruct model, fine-tuned with **QLoRA**.
- Task: given the original resume, the deterministic baseline, and a job description,
  produce the JSON plan used by the app:
  - improved summary,
  - evidence phrase for the summary,
  - rewrites for existing bullets only.
- The app's existing validator remains in place. The model does not get to bypass it.

Suggested base-model candidates (choose based on license and GPU):

| Model class | Why | Notes |
|---|---|---|
| Qwen2.5-7B-Instruct | Apache 2.0, strong JSON/instruction following | Good default |
| Mistral-7B-Instruct | Apache 2.0 | Good alternative |
| Llama 3.1 8B Instruct | Strong quality | Review the Llama license |
| Qwen2.5-3B-Instruct | Lower VRAM | Faster/cheaper, weaker writing |

Do not train from scratch. A 7B model trained from random weights on this amount of data
will not produce useful English, let alone trustworthy resume rewrites.

## 2. The dataset we need

One JSONL row represents **one resume + one job description + one reviewed target**. The
snippet below is abbreviated for readability; `training/tailoring_dataset.example.jsonl`
contains a complete, valid row.

```json
{
  "id": "swe-000001",
  "split": "train",
  "source": "synthetic",
  "license": "CC0-1.0",
  "consent": "not_applicable_synthetic",
  "language": "en",
  "domain": "software",
  "target_role": "Senior Backend Engineer",
  "seniority": "senior",
  "resume": {
    "personal": {
      "name": "",
      "title": "Backend Engineer",
      "email": "",
      "phone": "",
      "location": "Austin, TX",
      "website": "",
      "github": "",
      "linkedin": ""
    },
    "summary": "Backend engineer with 6 years of experience building Python and Django services at Northstar Labs.",
    "experience": [
      {
        "id": "role-1",
        "role": "Backend Engineer",
        "company": "Northstar Labs",
        "location": "Austin, TX",
        "start": "Jan 2021",
        "end": "Present",
        "bullets": [
          "Built REST APIs in Python and Django serving 50,000 requests per day.",
          "Reduced PostgreSQL query latency from 800 ms to 120 ms by adding indexes.",
          "Deployed services on AWS with Docker and GitHub Actions."
        ]
      }
    ],
    "projects": [],
    "skills": [
      {
        "id": "skills-1",
        "category": "Languages",
        "items": "Python, SQL, JavaScript"
      }
    ],
    "education": [
      {
        "id": "edu-1",
        "degree": "B.S. in Computer Science",
        "school": "State University",
        "location": "Austin, TX",
        "start": "Aug 2012",
        "end": "May 2016",
        "details": ""
      }
    ],
    "certifications": [],
    "sectionOrder": ["summary", "experience", "projects", "skills", "education", "certifications"]
  },
  "job_description": "We are hiring a Senior Backend Engineer... Python, Django, PostgreSQL, AWS, Docker, Kubernetes, Kafka...",
  "target": {
    "summary": "Backend engineer with 6 years of experience building Python and Django REST APIs and PostgreSQL-backed services on AWS. Reduced database latency and automated deployments with Docker and GitHub Actions.",
    "summaryEvidence": [
      "Backend engineer with 6 years of experience building Python and Django services at Northstar Labs."
    ],
    "bullets": [
      {
        "section": "experience",
        "id": "role-1",
        "index": 1,
        "after": "Cut PostgreSQL query latency from 800 ms to 120 ms by adding targeted indexes.",
        "evidence": [
          "Reduced PostgreSQL query latency from 800 ms to 120 ms by adding indexes."
        ]
      }
    ]
  },
  "review": {
    "status": "human_reviewed",
    "reviewer": "initials",
    "date": "2026-10-25"
  },
  "notes": "Kubernetes and Kafka are job-description gaps and must not be claimed."
}
```

The training converter (`training/prepare_tailoring_dataset.mjs`) runs the local optimizer to
obtain the baseline wording and fills in the `before` field for each approved bullet rewrite.
The collector does **not** need to copy the baseline. The approved `after` must still be a
rewrite of an existing bullet. `target.bullets[].index` refers to the bullet position in the
original resume, not the reordered baseline; the converter maps it to the baseline index.

### Required fields

- `id`: globally unique.
- `split`: `train`, `validation`, or `test`.
- `source`: `synthetic`, `consented`, or `licensed`.
- `license` and `consent`: provenance records.
- `resume`: structured resume matching the app schema, with stable IDs.
- `job_description`: full posting text.
- `target.summary`: approved summary.
- `target.summaryEvidence`: exact phrase(s) from the original resume. Required when the
  summary changes; an empty list is valid when the summary is intentionally unchanged.
- `target.bullets`: approved bullet rewrites. Use an empty list when the correct output is a
  no-change example.
- `review`: human review status, reviewer, date.
- `notes`: gaps or special handling.

### Target rules

Every approved output must:

1. Preserve every number, date, employer, school, degree, certification, tool, and metric.
2. Avoid adding any number, tool, employer, school, credential, or achievement that is not in
   the original resume.
3. Avoid claiming a gap skill from the job description unless the resume already proves it.
4. Keep the same bullets. Do not add, remove, merge, split, or reorder bullets.
5. Use only evidence phrases copied exactly from the original resume.
6. Stay in English unless the dataset explicitly declares another language.
7. Contain no contact details, URLs, or email addresses in the target text.

## 3. How much data

Use a pilot first, then scale.

| Stage | Examples | Purpose |
|---|---:|---|
| Pilot | 200 | Verify schema, prompt format, and labeling quality |
| Minimum useful adapter | 1,000 | Narrow software-engineering style adapter |
| Recommended | 3,000–5,000 | Better coverage and less overfitting |
| Broad production | 10,000+ | Multiple domains, languages, and edge cases |

A single example can cover one resume and one job description. Do not count multiple bullets
from the same resume as independent examples; split by resume/person to avoid leakage.

Minimum coverage for a software-engineering-only pilot:

- 8 roles: backend, frontend, full stack, DevOps, ML, mobile, QA, data.
- 3 seniority levels: junior, mid, senior.
- At least 8 examples per role/seniority cell for the 200-example pilot.
- 20–30% of examples where the job description asks for a skill the resume does **not** have.
  The target must not claim that skill.
- 10% examples where the baseline is already good and the correct output is unchanged or
  minimally changed.
- 10% edge cases: career gap, bootcamp/non-CS background, title mismatch, short resume,
  long resume, long job description, internal tooling, open-source projects.
- Job descriptions should be 200–1,500 words and contain 5–15 requirements.
- Resumes should be 300–1,200 words and contain real, varied evidence.

Do not collect 8,000 examples before validating 200. A small, clean pilot is more useful
than a large noisy corpus.

## 4. Data sources and licensing

Acceptable:

- Synthetic resumes and synthetic job descriptions generated by us.
- Your own resumes with written permission.
- Customer data collected with explicit consent and a documented deletion policy.
- Public datasets with a license that clearly permits training and commercial use.

Not acceptable without explicit written permission:

- Scraped resumes.
- Job-board postings copied against their terms.
- Public resume datasets whose license/consent is unclear.
- Data containing real names, emails, phone numbers, or other personal data unless the
  collection has consent and a documented retention policy.

The earlier project rule still applies: do not train the tailoring model on public resume
datasets without verified permission. The synthetic `files/` corpus is acceptable as input
material, but it has no job descriptions or approved target rewrites.

## 5. Privacy and safety

- Remove names, emails, phones, addresses, links, and social handles before training.
- Replace names with synthetic IDs such as `candidate_001`.
- Remove age, gender, ethnicity, disability, religion, marital status, and other protected
  attributes.
- Do not use the model for hiring decisions.
- Do not use the data to infer or score protected characteristics.
- Keep a source/license/consent record for every example.
- Document how long real data is retained and how deletion requests are handled.
- Do not put real data in a public repository.

## 6. Splitting and leakage

- Split by person/resume, never by bullet or summary.
- Use 80% train, 10% validation, 10% test.
- Deduplicate exact and near-duplicate resumes before splitting.
- Do not put the same resume in train and test just because the job description differs.
- Keep a template-watermark audit if using public/synthetic sources.
- The test set must contain examples the model has never seen.

## 7. Hardware and software

Training a 7B model with QLoRA:

- NVIDIA GPU with **16 GB VRAM minimum**; **24 GB recommended**.
- 32 GB system RAM or more.
- About 100 GB free disk for the base model, adapters, and checkpoints.
- CUDA-capable PyTorch, Transformers, PEFT, TRL, bitsandbytes, accelerate, datasets.

This machine currently does **not** have PyTorch, Transformers, or a CUDA training setup.
It can prepare data and evaluate small models, but it is not a practical 7B training host.

If you do not have a local GPU:

- Rent a GPU for training (RunPod, Lambda, Vast.ai, or a similar provider).
- Use Colab/Kaggle for a small pilot, subject to their GPU/time limits.
- Train a 3B model instead of 7B on a smaller GPU; expect lower writing quality.

An API key is not required for open-weight training. You will need internet access to download
the base model and enough compute to train and later serve it.

## 8. Training and evaluation plan

After the pilot data exists:

1. Convert each row into the exact prompt format used by `server/prompt.js`.
2. Run `optimizeResumeForJob()` to build the baseline for each row.
3. Fill each target bullet's `before` from the baseline by ID and index.
4. Validate the target with the existing fact-check layer.
5. Format as chat messages and train with prompt tokens masked.
6. Evaluate on the held-out test split.
7. Compare against:
   - the local deterministic agent,
   - the base model with the same prompt and no fine-tuning,
   - the fine-tuned model.
8. Keep the existing validator and local fallback regardless of model quality.

Metrics:

- schema validity,
- fact preservation (numbers, names, tools, credentials),
- gap-claim rate,
- ATS score change versus baseline,
- human preference and faithfulness on a blinded sample.

Do not deploy the adapter if it is not better than the base model plus the existing
guardrails. A fine-tuned model that writes more fluently but invents more facts is a
regression.

## 9. Collection order

Start with raw material first:

1. 200 resume + job-description pairs across the coverage matrix.
2. Confirm source/license/consent.
3. Generate baselines and create approved targets.
4. Run the validator.
5. Review a random 20% by hand.
6. Only then expand to 1,000+ examples.

If you can only collect raw resumes/JDs, that is still useful, but supervised training cannot
start until someone creates approved target outputs.

## 10. What I need from you before building the training run

1. **GPU:** Do you have an NVIDIA GPU? Which model and how much VRAM? If not, are you willing
   to rent one?
2. **Domain/language:** Software engineering only, or broader roles? English only?
3. **Source rights:** Will the resumes and job descriptions be synthetic, owned, consented, or
   licensed? Do not send real personal data without consent.
4. **Labeling capacity:** Can you or someone else write/review the target summaries and bullet
   rewrites? How many examples per week?
5. **Base model license:** Is Apache 2.0/MIT acceptable, or do you need a specific model?
6. **Target deployment:** Will the trained model run on your own GPU server, or will you use a
   hosting provider's GPU endpoint? Users should not install anything.
