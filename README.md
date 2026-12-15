# Resume Builder — Engineer Edition

**Live demo:** https://resume-builder-zx1u.onrender.com (free hosting, so the first visit after a
quiet spell can take about 30 seconds to wake up)

![Resume Builder: form editor on the left, live A4 preview on the right](docs/screenshot.png)

A local-first resume builder for software engineers. Import an existing resume, choose a
template, edit on the left, watch the white A4 preview update live on the right, then export
a clean PDF. Includes a hybrid ATS checker and two optimization modes:

- **Optimize resume (no job description)** — improves ATS readability from the current
  resume alone. It rewrites the existing summary and existing experience bullets in place,
  keeping the same roles, bullet counts, order, skills, education, certifications, contact
  details, headline, and template. No facts, metrics, tools, or achievements are added.
- **Tailor to job** — the existing job-description workflow. It rewrites the summary,
  updates skills for the posting, can add missing requirements to Skills, and can append up
  to three job-aligned lines to the most recent experience role.
- **Local agent (default)** — deterministic, evidence-bound work in the browser. No API key,
  no server, no upload.
- **Optional model polish** — if you configure an OpenAI-compatible model in `.env`, the
  app's small Node backend asks it to write the summary and bullet wording. The local agent
  remains the fallback for every failure; model-written text is not independently verified,
  so review it before exporting.

There is no account or database, and the model API key never reaches the browser.

The app chrome is dark; the resume sheet and exported PDF stay white and print-ready.

## Features

- **Live preview + form editor** — every keystroke updates the A4 sheet instantly.
- **Five templates** — Modern (two-column sidebar), Classic (serif, ATS-friendly),
  Minimal, Bold (accent header band), Technical (compact engineering layout).
- **Accent colors** — six palettes (Indigo, Teal, Emerald, Rose, Amber, Slate) applied
  consistently across all templates.
- **Dark app UI** — editor, toolbars, drawers, and dialogs use a dark theme. The resume
  sheet and PDF output remain white for printing and parsing.
- **PDF download** — generates a clean, selectable-text A4 PDF directly in the browser
  (no print dialog), with the current tailored resume and any preserved extra sections.
- **Autosave** — resume, template, accent, and job description persist in `localStorage`.
- **Import an existing resume** — upload a PDF, DOCX, TXT, or Markdown file, or paste the
  text. Parsing runs entirely in the browser. The app detects contact details, summary,
  roles, projects, skills, education, certifications, and headings outside the built-in
  set (publications, languages, volunteer work, awards, interests, and similar). Two-column
  PDFs are read in column order, and right-aligned dates stay attached to their roles.
  Extra sections are preserved as editable custom sections instead of being dropped. It then
  shows a review screen with counts, detected content, and warnings. You choose one of the
  five templates, then either **Import & edit** or **Import & optimize**. Scanned PDFs
  without a text layer are rejected with a clear message (OCR is not included). The import
  can be undone from the toast.
- **Sample resume** — a complete software engineering example to start from.
- **Section reordering** — move Summary, Experience, Projects, Skills, Education,
  Certifications, and custom sections up or down. Items within each section can be
  reordered too.
- **Repeatable entries** — add, edit, reorder, and delete roles, projects, bullet
  highlights, skill groups, education, certifications, and custom sections.
- **ATS resume check** — a local, hybrid weighted audit with a 0–100 score: job keyword
  coverage, title alignment, evidence placement, metrics, readability, contact details,
  standard headings, and template safety.
- **Two optimization modes** — choose **Optimize resume** for a job-description-free ATS
  pass, or **AI agent** to tailor against a posting. The no-JD mode rewrites the existing
  summary and existing experience bullets in place without adding roles, bullets, metrics,
  skills, or facts. The job mode rewrites the summary for the target role and adds or
  reorders skills. By default it uses evidence that already exists in the resume. With
  **Add missing job requirements to Skills** enabled (the default), it also adds the
  posting’s missing requirement terms, clearly flags them as lacking resume evidence, and
  leaves them for you to review before exporting. With **Add job-description lines to
  experience** enabled (the default when a model backend is available), the model may append
  up to three new bullets to your most recent role. Existing jobs, existing bullets, projects,
  education, certifications, contact details, headline, and the selected template stay
  unchanged. The result is applied immediately and the drawer closes so the optimized sheet
  is visible in the main preview; use the top-bar **Download PDF** action when you are ready
  to export. PDF download, an ATS re-check, and one-click undo remain available; a persistent
  **Undo** button in the top bar restores the previous resume after an optimization or import.
- **Source-aware results** — the result card shows **Local agent** or **Model-polished**,
  along with any fallback notice. You always know which path produced the result.
- **Zoom controls** for the preview (50%–125%).

## Stack

- React 19 + Vite 6
- Tailwind CSS 4 (`@tailwindcss/vite`)
- lucide-react icons
- Node 20 built-in HTTP server for the optional model proxy
- No database, no client-side API keys, and no provider settings in the browser

## Requirements

- Node.js **20.12 or newer** (tested with Node 20.12.2)
- npm 10 or newer

## Getting started

### Local-only mode (no model)

```bash
npm install
npm run dev
```

Open the printed local URL (default http://localhost:5173). The resume agent runs
deterministically in the browser. No `.env` file, API key, or backend is required.

### Optional model backend

The model connection is server-side. The browser never receives the key.

1. Copy the environment template:

   ```bash
   cp .env.example .env
   ```

   On Windows PowerShell, use `Copy-Item .env.example .env`.

2. Fill in an OpenAI-compatible endpoint, model, and key. For a local Ollama server you can
   leave the key empty.

3. Start the API server in one terminal:

   ```bash
   npm run server
   ```

4. Start Vite in another terminal:

   ```bash
   npm run dev
   ```

5. Open http://localhost:5173, click **AI agent** or **Optimize**, and check that the
   drawer says **Model configured**. If it says **Local agent** or **Local ATS pass**, the
   backend is offline or not configured.

The Vite dev server proxies `/api` to `http://127.0.0.1:8787`. The proxy target is
hardcoded in `vite.config.js`; if you change `PORT` in `.env`, update the proxy target too.

### Production build

```bash
npm run build
npm start
```

Open http://127.0.0.1:8787. The Node server serves the built frontend from `dist/` and the
`/api` routes from the same origin, so no Vite proxy is involved.

`npm run preview` is only the static Vite preview server. It does not start the model
backend, so the app falls back to the local agent. Use `npm start` for the built app plus
API.

### Deploying to Render

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/karthikchavali7/resume-builder)

The app needs the Node server for the Gemini key and tailoring API, so GitHub Pages alone
is not enough. The included `render.yaml` deploys the full app to Render; Render runs the
same frontend and API from one origin.

1. Push this repository to GitHub.
2. In Render, choose **New → Blueprint** and select the repository.
3. Render reads `render.yaml`. In the service environment, set `LLM_API_KEY` to your
   Gemini key. This is a secret; never commit it.
4. Optionally set `APP_PASSWORD` to require HTTP Basic auth. If you leave it unset, the app
   opens directly and anyone with the link can use it; the per-IP tailoring limit stays on.
5. Deploy and open the Render URL.
6. Confirm `https://your-service.onrender.com/healthz` returns `{"ok":true}`.

Basic auth protects the page, API, and assets when `APP_PASSWORD` is set. `/healthz` is
intentionally public for Render's health check. For a no-password deployment, remove
`APP_PASSWORD` but keep `RATE_LIMIT_ENABLED=1`; the app will open directly, so anyone with
the link can use it. Tailoring requests are limited per IP (20 requests per 10 minutes by
default; adjust `RATE_LIMIT_MAX` and `RATE_LIMIT_WINDOW_MS`). The limiter is in memory and
resets when the service restarts.

The site requires HTTPS; Render provides it. For local use, leave `APP_PASSWORD` empty and
the server remains on `127.0.0.1:8787` without auth. CORS allows localhost origins for
development and the exact `APP_ORIGIN` if you set one.

## Model configuration

Copy `.env.example` to `.env`. The backend loads it directly; values already present in the
shell environment win. The browser never reads this file.

| Variable | Default | Purpose |
| --- | --- | --- |
| `LLM_BASE_URL` | `http://127.0.0.1:11434/v1` | OpenAI-compatible base URL. The server appends `/chat/completions` unless the URL already ends with it. |
| `LLM_MODEL` | empty | Required to enable model polish, e.g. `gpt-4o-mini`, `deepseek-chat`, or an Ollama model you have pulled. |
| `LLM_API_KEY` | empty | Required for remote endpoints. Optional for localhost/Ollama endpoints. Never exposed to the browser. |
| `LLM_TIMEOUT_MS` | `120000` | Per-request timeout, clamped to 5s–10m. The browser waits at least 30s, and 15s longer than this, before falling back locally. |
| `LLM_MAX_TOKENS` | `4096` | Response cap, clamped to 512–16384. |
| `LLM_TEMPERATURE` | `0.2` | Generation temperature, clamped to 0–1.5. |
| `LLM_JSON_MODE` | `1` | Requests OpenAI-style `response_format: { type: "json_object" }`. The client retries once without it if a provider rejects JSON mode. |
| `HOST` | `127.0.0.1` | Bind address. Keep the default unless you intentionally expose the server. Render sets this to `0.0.0.0`. |
| `PORT` | `8787` | API port. Also update the Vite proxy if you change it. Render supplies this automatically. |
| `APP_ORIGIN` | empty | Exact production browser origin allowed by CORS, e.g. `https://resume.example.com` (no trailing slash needed). Same-origin Render deployments do not need it. |
| `APP_USERNAME` | `friend` | Username for the friends-only Basic auth prompt. |
| `APP_PASSWORD` | empty | Enables Basic auth when set. Use a long, unique password for any shared deployment. |
| `RATE_LIMIT_ENABLED` | auth-based | Set to `1` to rate limit tailoring even when Basic auth is disabled. |
| `RATE_LIMIT_MAX` | `20` | Tailoring requests allowed per IP per window when rate limiting is enabled. |
| `RATE_LIMIT_WINDOW_MS` | `600000` | Rate-limit window in milliseconds. |
| `CLIENT_IP_HEADER` | empty (`true-client-ip` on Render) | Header a trusted proxy sets to the visitor's IP, used as the rate-limit key. Leave empty when the server faces the internet directly: clients could forge it. The client-supplied first `X-Forwarded-For` entry is never trusted. |

Examples:

```dotenv
# OpenAI
LLM_BASE_URL=https://api.openai.com/v1
LLM_MODEL=gpt-4o-mini
LLM_API_KEY=sk-...

# DeepSeek
LLM_BASE_URL=https://api.deepseek.com/v1
LLM_MODEL=deepseek-chat
LLM_API_KEY=...

# Groq
LLM_BASE_URL=https://api.groq.com/openai/v1
LLM_MODEL=llama-3.3-70b-versatile
LLM_API_KEY=...

# OpenRouter
LLM_BASE_URL=https://openrouter.ai/api/v1
LLM_MODEL=openai/gpt-4o-mini
LLM_API_KEY=...

# Google AI Studio / Gemini (OpenAI-compatible endpoint)
LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/
LLM_MODEL=gemini-flash-lite-latest
LLM_API_KEY=...

# Ollama (local, no key). Use a model you have pulled.
LLM_BASE_URL=http://127.0.0.1:11434/v1
LLM_MODEL=qwen2.5:3b
LLM_JSON_MODE=0
LLM_TIMEOUT_MS=180000
```

`qwen2.5:3b` is a good low-memory/friends-only choice (~1.9 GB download, 32K
context). For a machine with more RAM/VRAM, pull `qwen2.5:7b` instead and set
`LLM_MODEL=qwen2.5:7b`.

Any endpoint that implements `POST /chat/completions` with an OpenAI-style request and
response should work. Azure OpenAI's `api-key` header is not built in; use an
OpenAI-compatible gateway if you need it.

Gemini model IDs change over time, and a Flash model can return HTTP 503 during high demand.
If the example returns a model-not-found or 503 error, list the models available to your key
and switch `LLM_MODEL` to another model you can access:

```bash
curl https://generativelanguage.googleapis.com/v1beta/openai/models \
  -H "Authorization: Bearer $GEMINI_API_KEY"
```

Use the exact model ID in `LLM_MODEL`. Keep the key in `.env`/the shell environment; never put
it in a `VITE_` variable or any browser-side file.

The server retries once on `429`, `500`, `502`, `503`, or `504`. It does not retry a timeout,
so an unavailable provider fails over to the local agent promptly. Model errors are
sanitized, and the configured key is redacted if a provider echoes it.

## Resume optimization

There are two separate entry points in the top bar:

- **Optimize** — improve ATS readability without a job description.
- **AI agent** — tailor the resume to a pasted posting.

Both open the same drawer, where you can switch between **Optimize resume** and **Tailor to
job** at any time.

### Optimize resume (no job description)

1. Click **Optimize** in the top bar.
2. Click **Optimize resume**. No posting is required.
3. The optimizer rewrites the existing summary and, when the model backend is configured,
   existing experience bullets in place. It keeps the same roles, bullet counts, bullet
   order, skills, education, certifications, contact details, headline, and template.
4. The result is applied immediately; the drawer closes so you can review the optimized
   resume in the editor and preview. Review the rewritten bullets before exporting.
5. Use **Undo** in the top bar, the result card, or the toast to restore the previous resume.

The no-JD pass may improve action verbs, remove weak phrasing such as “Responsible for”,
tighten long bullets, and improve the summary. It cannot add missing metrics, tools,
employers, projects, skills, or achievements. If the model is unavailable, the local pass
can only fill a missing summary; existing summaries and bullets are left untouched and the
app tells you no safe local changes were found.

### Tailor to a job description

1. Click **AI agent** in the top bar.
2. Paste the full job description — title, required qualifications, preferred skills, and
   responsibilities.
3. Leave **Add missing job requirements to Skills** enabled if you want the posting’s
   unmatched terms added (including terms with no resume evidence), or clear it to keep
   skills evidence-bound. Leave **Add job-description lines to experience** enabled if you
   want the model to append up to three new bullets to your most recent role; this option
   requires the model backend.
4. Click **Optimize & tailor**. The result is applied immediately and the drawer closes so
   you can see the tailored resume in the editor and preview.
5. Reopen **AI resume agent** to review the before/after score, source badge, changes,
   warnings, and remaining gaps if needed.
6. Click **Download PDF** in the top bar to generate and download the tailored resume file.
7. Use **Undo** in the top bar, the result card, or the toast to restore the resume and
   template from immediately before the run. The top-bar control stays available until the
   next change, so the previous resume is always one click away.

The drawer checks `GET /api/health` when it opens. If the backend is offline or has no model
configured, it runs the local agent directly in the browser and never sends the resume to
the server.

### What the job-mode local agent changes

- **Summary** — rewrites it using only supported terms, and only where a summary mention
  improves ATS placement. It never invents a claim.
- **Skills** — by default, adds a term only when it is both required by the posting and
  already supported somewhere in your real resume (including aliases such as
  `K8s → Kubernetes` or `contract testing → integration testing`). Existing groups and items
  are preserved; the most relevant ones may move first. When **Add missing job requirements
  to Skills** is enabled, unmatched non-soft requirements are added too and flagged as
  lacking resume evidence.

Everything else stays unchanged: personal details, headline, experience, experience
bullets, projects, education, certifications, custom sections, section order, and the
selected template. Experience additions are model-only and are not generated by the local
agent.

This local pass always runs first, including when a model is configured.

### What the job-mode model may rewrite

When a model backend is configured, the model is allowed to improve the **summary** and,
when **Add job-description lines to experience** is enabled, append up to three new bullets
to the most recent experience role. It cannot change existing experience or bullets,
projects, skills, employers, roles, dates, education, certifications, contact details,
headline, or structure. It sees the deterministic baseline, the target posting, supported
keywords, the highest-priority unmatched target terms, and the list of unsupported gap terms
as context. The local analysis uses the full posting you provide; the model prompt contains
the first 16,000 characters and marks the rest truncated.

The summary and appended experience lines are applied directly. There is no independent
fact validation of model-written text, so review the result before exporting. When the
posting’s top unmatched target terms are still missing from experience, the server appends
one deterministic line naming them so the option remains useful even if the model declines.

### What the no-JD model may rewrite

The no-JD model prompt receives only the current resume and its local ATS warnings. It may
return a rewritten **summary** and a list of **existing experience bullets** identified by
role ID and index. The server accepts only in-range bullets on existing roles; it keeps the
role count, bullet count, and order fixed. The model is instructed not to add facts, numbers,
tools, skills, projects, employers, dates, achievements, or scope, and it cannot change any
other section or the template. Model-written text is not independently fact-checked, so
review every rewrite before exporting.

The no-JD result is rejected if the projected ATS score drops below the local baseline. If
the model returns no usable summary or bullet changes, the local result is returned with a
fallback notice.

### Model scope

The local agent's summary and skills are applied first; the model response replaces the
summary when it returns one and can append new experience lines to the most recent role.
Existing experience bullets, projects, skills, education, certifications, contact details,
headline, and template are never taken from the model. Any experience or project bullet
rewrite in the model response is ignored; only append-only additions are accepted.

The ATS guard still applies: model changes are rejected if the supported match count
decreases or the projected score drops below the local baseline. If no usable summary or
experience change remains, the local result is used with a fallback notice.

### Why the local agent remains the fallback

The model is an optional wording layer, not a dependency. On a missing backend, missing
configuration, timeout, network error, authentication error, provider outage, empty
response, invalid JSON, or ATS regression, the local result is returned. The app remains
usable with no model at all.

## API

The backend is intentionally small and has no database.

### `GET /api/health`

Reports whether a model is configured. It never returns the API key.

```json
{
  "ok": true,
  "configured": true,
  "provider": "openai-compatible",
  "model": "gpt-4o-mini",
  "baseUrlHost": "api.openai.com",
  "localEndpoint": false,
  "jsonMode": true,
  "timeoutMs": 120000,
  "reason": null,
  "features": {
    "localFallback": true,
    "factCheckedRewrites": false,
    "unsupportedSkillAdditions": true,
    "experienceAdditions": true,
    "resumeOnlyOptimization": true,
    "structuredContactFieldsOmitted": true,
    "freeTextContactDetailsScrubbed": false
  }
}
```

When no model is configured, `configured` is `false`, `reason` explains what is missing,
and the app stays on the local path.

### `POST /api/tailor`

```json
{
  "mode": "job",
  "resume": { "...": "resume object" },
  "jobDescription": "full posting text",
  "templateId": "modern",
  "includeUnsupportedSkills": true,
  "includeExperienceAdditions": true
}
```

Set `mode` to `"job"` (default) for the job-tailoring workflow. Set it to `"resume"` for the
no-JD optimizer; in that mode `jobDescription` is optional and ignored, and the response
rewrites only the summary and existing experience bullets. The
`includeUnsupportedSkills` and `includeExperienceAdditions` flags are ignored in resume mode.

Set `includeUnsupportedSkills` to `false` (or omit it) to keep skills evidence-bound;
`true` adds unmatched non-soft job requirements to Skills and flags them in the result.
Set `includeExperienceAdditions` to `true` to allow the model backend to append up to three
new lines to the most recent role. Existing bullets are always preserved.

The response is the full local optimizer result plus:

- `mode`: `"job"` or `"resume"`
- `source`: `"local"` or `"llm"`
- `model`: model name when the model path was used, otherwise `null`
- `fallbackReason`: a safe explanation when model use was attempted and failed
- `warnings`: scope or ignored-change warnings
- `experienceAdded`: new experience bullets appended to the most recent role
- `bulletsRewritten` and `bulletChanges`: existing bullets rewritten in place in resume mode
- `llm`: attempt metadata such as whether the model summary, experience additions, or bullet
  rewrites were applied

Model failures still return HTTP 200 with `source: "local"`, because the job was completed
locally. Invalid request bodies return 4xx. Optional Basic auth and an in-memory per-IP rate
limit are available; see the deployment section.

## How the ATS score works

Open **ATS check** in the top bar. Analysis runs locally and updates as you edit. The ATS
check itself never sends anything. Paste a job description to activate the job-specific
groups, or leave it blank to see the resume-only score. If you run **Optimize** or **AI
agent** with a model backend configured, the browser sends the full resume (and the posting
for job mode) to your server, and the server sends the model a copy with structured contact
fields omitted.

The score is a weighted sum of eight groups:

| Group | Max | What it checks |
| --- | ---: | --- |
| Job keyword match | 30 | Weighted coverage of the posting's requirements |
| Experience & impact | 27 | Bullet volume, metrics, action verbs, specificity, duplicates |
| ATS compatibility | 10 | Single-column layout, selectable text, standard headings, dates |
| Contact & links | 8 | Name, email, phone, location, professional links |
| Professional summary | 8 | Presence, length, targeted positioning |
| Skills | 8 | 8–16 relevant skills, grouped and labeled |
| Target title alignment | 5 | Headline and most recent role vs. the target title |
| Education | 4 | Degree, school, and completeness |

When a job description is absent, job keywords and title alignment are marked optional and
the score is re-normalized over the remaining groups. The same normalization applies when a
posting contains no detectable title.

### Keyword matching is hybrid, not just literal

- A curated software-engineering taxonomy (~90 skills across languages, frameworks, cloud,
  data, testing, architecture, security, AI/ML, practices, and leadership) maps common
  variants: `K8s → Kubernetes`, `postgres → PostgreSQL`, `rest endpoints → REST APIs`,
  `contract testing → integration testing`, `at scale → scalability`, and more.
- Requirements are extracted per job-description section: required qualifications carry
  more weight than responsibilities, and preferred items less. Frequency and must-have
  language also influence weight.
- Matching is boundary-aware and case-insensitive for normal terms, with a special
  case-sensitive rule for the language **Go** so it does not collide with the verb.
- Generic words (team, experience, build, responsibilities) are filtered out, so chips
  reflect skills and domain terms rather than filler.

### Placement matters

A keyword found in a real achievement bullet is worth far more than the same word in a
skills list. The scorer uses a placement hierarchy:

1. Experience bullet with a metric
2. Experience bullet
3. Project bullet
4. Summary
5. Headline
6. Skills list
7. Education/certifications

Cross-section corroboration adds a small bonus. A matching skills list alone will not reach a
high keyword score. Role titles and project tech-stack lines are scanned as experience and
project evidence, not just bullets. The report also shows how many matched keywords are
backed by work history, so skills-only stuffing is visible.

### Honest gaps

Keywords are marked **supported** when evidence exists anywhere in the resume, and **gap**
when it does not. The agent result lists every unsupported requirement: high-priority gaps
are rose, and lower-priority gaps are amber. The ATS report uses the same distinction. By
default the agent does not claim a gap. When you enable missing-skill additions or
job-description experience lines, those terms may be added explicitly and flagged for
review; the resulting resume is no longer limited to existing evidence. Scoring is heuristic
guidance — ATS vendors differ, and no checker can guarantee parsing or ranking. Always
inspect the exported PDF.

## Data & privacy

- **Local storage.** Resume content, template, accent, and job description are stored under
  the `resume-builder:v1` key in `localStorage`. Clearing site data removes everything; the
  **Clear** button resets resume content only.
- **Import and ATS check.** Uploaded files are read locally with `pdfjs-dist` (PDF) and
  `mammoth` (DOCX); the file never leaves the device. Import, ATS analysis, and the local
  agent run in the browser.
- **If a model is configured.** The browser sends the full resume and, in job mode, the
  posting to the app's server. The server then sends the configured provider a copy with the
  **structured contact fields omitted**: name, email, phone, location, and personal links.
  It still includes companies, roles, dates, bullets, skills, education, certifications, and
  the job description as context when one was provided. In resume-only mode, only the
  summary and existing experience bullets may be rewritten in place; the role count, bullet
  count, and order cannot change. In job mode, only the summary and, when enabled,
  append-only additions to the most recent role’s experience may be changed; existing
  bullets are immutable. Free-text contact details typed into the summary or a bullet are
  **not** automatically scrubbed, so remove them from body text if that matters. The
  provider's retention and training policies apply to that request.
- **No database.** The server does not store the resume or posting. It logs only high-level
  request metadata such as source, model name, rewrite counts, and timing.
- **Key handling.** `LLM_API_KEY` is read by the server from `.env` and is never included in
  `/api/health`, the browser bundle, or error messages. `.env` is gitignored. Never rename
  the key with a `VITE_` prefix, because Vite exposes `VITE_*` variables to the browser.
- **Access control.** For friends-only access, set `APP_PASSWORD`; the server then requires
  HTTP Basic auth over HTTPS. Credentials are checked in constant time and are not logged.
  If you intentionally run without a password, set `RATE_LIMIT_ENABLED=1` and treat the URL
  as public: anyone with the link can use the app. Keep `APP_PASSWORD` and `LLM_API_KEY` in
  the host's secret settings, not in the repository.
- **No tailoring training on scraped resumes.** The resume agent is prompt-based and is not
  trained on public or scraped resumes. A configured model receives the current request as
  runtime context, not as training data controlled by this app. The separate `training/`
  folder contains an experimental role classifier trained on ResumeAtlas; it is
  classification-only, is not used by the app, and cannot generate or rewrite resume text.

## What this app deliberately does not do

- **No tailoring model trained on public or scraped resume datasets.** Hundreds of resumes
  copied from the web raise copyright, consent, and privacy problems, and “ATS ≥ 90” scores
  are vendor-specific and often not reproducible. The experimental `training/` role
  classifier is classification-only and is not part of the resume agent.
- **No client-side API keys.** Provider settings live in `.env` on the server. The browser
  has no API-key field and never receives the key.
- **The local agent does not invent work experience.** Unsupported requirements remain gaps
  by default. The optional **Add missing job requirements to Skills** setting can copy
  requirement terms into Skills only; it never rewrites jobs, bullets, employers, roles,
  dates, or achievements, and it flags the added terms for review. That includes Java:
  unless your own resume contains real Java evidence, the local agent shows Java as a gap
  when the option is off.
- **No guarantee that a model is correct.** Model output is prompt-constrained but not
  independently verified, so review it. The local agent is the fallback. In resume-only
  mode the model may rewrite existing bullets, but the app rejects added or removed roles
  and bullets and never takes skills, projects, education, certifications, contact details,
  headline, or template from the model.
- **No shortlisting guarantee.** ATS matching here is a heuristic. A high score is one
  input; qualifications, competition, and recruiter judgment decide the rest.

## Troubleshooting

- **The drawer says “Local agent”** — the API server is not running, or `LLM_MODEL` is not
  set. Start `npm run server` and confirm `http://127.0.0.1:8787/api/health` reports
  `configured: true`. Restart the server after editing `.env`.
- **The drawer says the backend is reachable but not configured** — the server is running,
  but `LLM_MODEL` is empty or a remote endpoint is missing `LLM_API_KEY`.
- **401/403 from the provider** — check the key, model name, and account access. The server
  returns a safe error and applies the local result; it does not expose the key.
- **Provider rejects JSON mode** — set `LLM_JSON_MODE=0`, or rely on the automatic one-time
  retry without `response_format`.
- **Timeouts** — increase `LLM_TIMEOUT_MS`. The browser waits at least 30 seconds, or 15
  seconds longer than the server timeout, before falling back locally. The server does not
  retry a timeout.
- **Port conflict** — change `PORT` in `.env` and update the Vite proxy target in
  `vite.config.js` to match.
- **Ollama** — run `ollama serve`, pull the model you name in `LLM_MODEL`, and use the
  OpenAI-compatible base URL ending in `/v1`.
- **“No valid model changes”** — the model returned no usable summary change, or the ATS
  guard kept the local result. The local result was kept; inspect the warnings and try a
  different model or prompt-compatible endpoint.
- **The app works but the model never runs** — make sure you are using `npm run dev` with
  `npm run server` running, or the production `npm start` after `npm run build`.

## Project structure

```
server/
  index.js                     HTTP server, /api/health, /api/tailor, static dist hosting
  config.js                    .env-backed model/server configuration
  env.js                       Minimal dependency-free .env loader
  llm.js                       OpenAI-compatible chat client, retry and timeout handling
  prompt.js                    Contact-free prompt, schema, supported/gap context
  validate.js                  Applies the model summary and ignores out-of-scope changes
  tailor.js                    Local-first orchestration and model fallback
  json.js                      Tolerant model JSON parser

src/
  App.jsx                      App shell, state, autosave, apply/undo, dark shell
  components/
    TopBar.jsx                 Branding, template switcher, accent, agent entry point
    AccentPicker.jsx           Accent color popover
    Drawer.jsx                 Accessible right-side drawer shell
    ui.jsx                     Dark inputs, buttons, section/item cards
    editor/                    Resume forms and bullet editor
    preview/                   A4 sheet, templates, zoom toolbar, shared helpers
    tools/
      ImportDrawer.jsx         Upload/paste, parsed review, template chooser, import actions
      AtsDrawer.jsx            ATS report UI, keyword chips, optimize CTAs
      OptimizeDrawer.jsx       No-JD/job modes, backend status, source badges, undo, PDF
  data/resume.js               Sample data, blank data, section metadata
  lib/
    accents.js                 Accent palette
    api.js                     Frontend health/model request wrapper with abort support
    ats.js                     Weighted ATS scorer and report builders
    exportPdf.js               Direct, selectable-text A4 PDF generation with jsPDF
    importResume.js            Local PDF/DOCX/TXT/MD extraction and conservative parser
    jd.js                      Keyword taxonomy, JD extraction, evidence mapping
    optimize.js                Local optimizer: job tailoring, resume-only ATS pass, re-score
    tailor.js                  Deterministic skill validation and merge
    storage.js                 localStorage load/save + normalization
    templates.js               Template registry + ATS-safe flags
    utils.js                   IDs, date ranges, reordering
  index.css                    Tailwind, dark UI, A4 sheet, print, animations

test/                          Tailoring-scope regression tests (`npm test`)
training/                      Experimental ResumeAtlas role classifier (not used by the app)
```

## Adding a template

1. Create a component in `src/components/preview/templates/` that accepts `{ resume }`.
   Use the `accent-text`, `accent-dark-text`, `accent-light-text`, `accent-bg`,
   `accent-soft-bg`, and `accent-border` helper classes for theming.
2. Register it in `src/components/preview/ResumePreview.jsx`.
3. Add it to `TEMPLATES` in `src/lib/templates.js` with a `safe` flag. Set `safe: false`
   for multi-column or heavily graphical layouts; the ATS checker, resume agent, and import
   chooser use this flag to recommend a single-column export when needed.

## Notes

- The app is desktop-first; on small screens the editor and preview stack vertically, and
  the template tabs scroll horizontally.
- Import accepts PDF, DOCX, TXT, and Markdown up to 10 MB. Scanned PDFs without selectable
  text need OCR and are not supported; export a DOCX or paste the text instead.
- Long resumes flow onto additional A4 pages in the preview and in the downloaded PDF.
  The Modern sidebar is designed around a one-page resume.
- Use **Sample** to restore the demo resume and **Clear** to start from a blank page. Both can be
  undone with the top-bar **Undo** button.
- The optional model backend is an OpenAI-compatible HTTP client, not a provider SDK. Any
  compatible gateway should work; provider-specific auth headers may need a gateway.
