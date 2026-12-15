# ResumeAtlas role-classifier baseline

This folder contains a small, reproducible **software/IT role classifier** trained on
[ResumeAtlas](https://huggingface.co/datasets/ahmedheakl/resume-atlas)
([paper on arXiv](https://arxiv.org/abs/2406.18125)).

It is an auxiliary classifier. It does **not** train the resume optimizer/tailor, and it
cannot generate or rewrite resume content. ResumeAtlas only has `(Category, Text)` labels.

## Dataset

Download `train.csv` from the Hugging Face dataset into:

```text
data/resume-atlas/train.csv
```

The script filters ResumeAtlas to these 15 software/IT categories:

`Python Developer`, `Java Developer`, `DotNet Developer`, `React Developer`,
`Web Designing`, `DevOps`, `Information Technology`, `SAP Developer`,
`Data Science`, `SQL Developer`, `Database`, `Network Security Engineer`,
`Blockchain`, `Testing`, `ETL Developer`.

## Run

```bash
python -m pip install -r training/requirements.txt
python training/train_role_classifier.py
```

Predict from a text file:

```bash
python training/predict_role.py --file path/to/resume.txt
```

Or pass text directly:

```bash
python training/predict_role.py --model logreg --text "JMeter LoadRunner performance testing Java SQL"
```

## Deduplication audit

The raw software subset has **4,192 rows**, but it is not clean:

| Step | Rows removed / merged | Remaining |
|---|---:|---:|
| Raw software/IT rows | — | 4,192 |
| Ambiguous-label duplicate groups | 292 | 3,900 |
| Exact duplicate texts | 352 | 3,548 |
| Near-duplicate texts (cosine ≥ 0.98) | 225 merged, 7 ambiguous dropped | 3,316 |
| Final clean set | — | **3,316** |

The exact duplicates include repeated template resumes such as QwikResume,
ResumeKraft, Novoresume/Nova, Hiration, Enhancv, and Kickresume samples.
Of the raw software rows, **3,024 / 4,192 (72%)** contain a known template watermark.
After deduplication, **2,416 / 3,316 (73%)** still contain one.

The final split is **2,321 train / 497 validation / 498 test**, stratified by category.

## Results

Best model: **TF-IDF + LinearSVC**.

| Model | Test accuracy | Macro F1 | Weighted F1 | Top-3 accuracy |
|---|---:|---:|---:|---:|
| LinearSVC | **90.96%** | **90.27%** | **90.85%** | **97.59%** |
| Logistic regression | 90.16% | 89.46% | 90.05% | 97.59% |

Validation scores are lower than test scores (LinearSVC: 86.92% accuracy, 85.84%
macro F1, 97.18% top-3), so treat the test result as a small-sample estimate, not a
production guarantee.

### Template audit

The test set contains 24 rows with a known template watermark and 474 without one:

| Test subset | Rows | Accuracy | Macro F1 |
|---|---:|---:|---:|
| Template watermark | 24 | 100.00% | 100.00% |
| No template watermark | 474 | 90.51% | 89.45% |

This suggests the model is not relying only on the template watermark, but the corpus
is still heavily template-based. It is not a substitute for a real-world holdout of
resumes from actual applicants.

### Weak class

`React Developer` is the weakest class: 14 test rows, precision 0.80, recall 0.57,
F1 0.67. `Blockchain` has only 6 test rows, so its perfect score is not meaningful.

## Artifacts

Generated in `training/artifacts/`:

- `role_classifier.joblib` — vectorizer, both models, labels
- `metrics.json` — full metrics, dedup audit, template audit
- `classification_report.txt` — per-class precision/recall/F1
- `confusion_matrix.csv`
- `clean_dataset.csv` — contact-token-scrubbed text used for training
- `splits.csv` — document ids and split assignment
- `labels.json`

`data/` and `training/artifacts/` are ignored by git.

## Limitations

- **Classification only:** no job descriptions, no tailored outputs, no section labels.
- **Preprocessed text:** ResumeAtlas is lowercased and stripped of punctuation, URLs,
  contact details, and stop words. It is unsuitable for parser/NER/tailoring training.
- **Label noise:** 127 normalized duplicate groups had conflicting categories and were
  removed. A resume can legitimately match multiple roles; this baseline forces one label.
- **Template-heavy:** most rows originate from public resume-builder samples, not a
  verified sample of real candidates.
- **PII/provenance:** the corpus was scraped and may contain personal data. The PII scrub
  removes contact-like tokens but not names. Do not redistribute the raw rows.
- **License:** the dataset card and code repo claim MIT, but the paper is
  CC BY-NC-ND and the underlying scraped resume content has unclear consent. Review
  before commercial use.
- **Not a hiring model:** do not use it for employment decisions.

## What this enables

A future app integration could use the top-3 predictions to suggest a role category and
preselect a keyword pack/template. It should remain optional and should never override
the user's stated target role.

The tailoring agent still needs a pretrained LLM backend plus the user's resume and
target job description. This classifier does not provide that capability.

## Synthetic SWE dataset baseline (`files/`)

`files/swe_resumes.jsonl` is a separate **synthetic** corpus of 8,000 resumes generated by
`files/generate_swe_resumes.py`. It has 8 software roles, 3 seniority levels, and a fixed
6,400 / 800 / 800 train/validation/test split. It has **no job descriptions and no expected
rewritten outputs**.

`training/train_swe_classifier.py` trains two classification heads on that corpus:

- role (8 classes), TF-IDF + Logistic Regression
- seniority (3 classes), TF-IDF + LinearSVC

Run:

```bash
python training/train_swe_classifier.py
```

Artifacts are written to `training/artifacts/swe_synthetic/` (ignored):

- `swe_classifier.joblib`
- `metrics.json`
- per-target classification reports and confusion matrices
- `clean_features.csv` (name/contact-like lines scrubbed)

Both heads reach 100% on the provided validation and test splits. That result is **not**
evidence of real-world performance: the generator uses role-specific titles and bullet
templates, so the corpus is highly separable. This is a classification baseline only. It
cannot generate, rewrite, or tailor resume text, and it does not remove the need for an LLM
backend.

## Tailoring-model dataset requirements

For the generative tailoring model, see `training/DATASET_REQUIREMENTS.md`. It defines the
required resume + job-description + approved-rewrite JSONL format, quality rules, licensing
and consent constraints, data volume, GPU requirements, and evaluation plan. A starter row is
in `training/tailoring_dataset.example.jsonl`; validate collected data with:

```bash
python training/validate_tailoring_dataset.py --data path/to/train.jsonl
```

After the rows pass, convert them into the app's exact chat prompt format. The converter
runs the local optimizer, fills each `before` field from the baseline, and rechecks every
target with the server's fact-checking layer:

```bash
node training/prepare_tailoring_dataset.mjs \
  --data path/to/train.jsonl \
  --out training/artifacts/tailoring/train.jsonl
```

The output contains `system`, `user`, and `assistant` messages and is ready for a
QLoRA/SFT training job. See `DATASET_REQUIREMENTS.md` for the required row shape, volume,
coverage, licensing, hardware, and evaluation plan.
