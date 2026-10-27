#!/usr/bin/env python3
"""Structural and fact-conservation checks for tailoring training JSONL.

This validator is intentionally conservative and heuristic. It does not replace the
app's TypeScript fact-check layer, which also checks taxonomy terms, names, credentials,
gap keywords, and ATS regressions. It catches the most common dataset mistakes early.

Usage:
    python training/validate_tailoring_dataset.py
    python training/validate_tailoring_dataset.py --data data/tailoring/train.jsonl
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from collections import Counter
from pathlib import Path

SPLITS = {"train", "validation", "test"}
SOURCES = {"synthetic", "consented", "licensed"}
CONTACT_RE = re.compile(
    r"(?:\S+@\S+|(?:https?://|www\.)\S+|\+?\d[\d\s().-]{7,}\d)", re.IGNORECASE
)
NUMBER_RE = re.compile(r"(?<![\w.])\d[\d,]*(?:\.\d+)?%?")
WORD_RE = re.compile(r"\S+")
NAME_RE = re.compile(r"[A-Z][a-zA-Z'’-]+(?:\s+[A-Z][a-zA-Z'’-]+)+")


def normalize(text: str) -> str:
    return re.sub(r"\s+", " ", str(text or "")).strip()


def numbers(text: str) -> set[str]:
    return {
        re.sub(r"[,\s]", "", match.group(0))
        for match in NUMBER_RE.finditer(str(text or ""))
    }


def resume_text(resume: dict) -> str:
    parts: list[str] = []
    personal = resume.get("personal") or {}
    parts.extend(
        normalize(personal.get(key))
        for key in ("title", "location", "website", "github", "linkedin")
    )
    parts.append(normalize(resume.get("summary")))
    for role in resume.get("experience") or []:
        parts.extend(
            [
                normalize(role.get("role")),
                normalize(role.get("company")),
                normalize(role.get("location")),
                normalize(role.get("start")),
                normalize(role.get("end")),
            ]
        )
        parts.extend(normalize(bullet) for bullet in role.get("bullets") or [])
    for project in resume.get("projects") or []:
        parts.extend(
            [
                normalize(project.get("name")),
                normalize(project.get("tech")),
                normalize(project.get("link")),
            ]
        )
        parts.extend(normalize(bullet) for bullet in project.get("bullets") or [])
    for group in resume.get("skills") or []:
        parts.extend([normalize(group.get("category")), normalize(group.get("items"))])
    for item in resume.get("education") or []:
        parts.extend(
            [
                normalize(item.get("degree")),
                normalize(item.get("school")),
                normalize(item.get("location")),
                normalize(item.get("start")),
                normalize(item.get("end")),
                normalize(item.get("details")),
            ]
        )
    for item in resume.get("certifications") or []:
        parts.extend(
            [
                normalize(item.get("name")),
                normalize(item.get("issuer")),
                normalize(item.get("year")),
                normalize(item.get("link")),
            ]
        )
    return "\n".join(part for part in parts if part)


def contains_phrase(source: str, phrase: str) -> bool:
    return normalize(phrase).lower() in normalize(source).lower()


def check_contact(text: str, where: str, errors: list[str]) -> None:
    if CONTACT_RE.search(str(text or "")):
        errors.append(f"{where}: target text appears to contain contact details or a URL")


def validate_row(row: dict, line_number: int) -> list[str]:
    errors: list[str] = []
    prefix = f"line {line_number}"

    for key in (
        "id",
        "split",
        "source",
        "license",
        "consent",
        "language",
        "resume",
        "job_description",
        "target",
    ):
        if key not in row:
            errors.append(f"{prefix}: missing {key}")

    if errors:
        return errors

    if row["split"] not in SPLITS:
        errors.append(f"{prefix}: split must be one of {sorted(SPLITS)}")
    if row["source"] not in SOURCES:
        errors.append(f"{prefix}: source must be one of {sorted(SOURCES)}")
    if not normalize(row.get("language")):
        errors.append(f"{prefix}: language is empty")
    if not normalize(row.get("license")):
        errors.append(f"{prefix}: license is empty")
    if not normalize(row.get("consent")):
        errors.append(f"{prefix}: consent is empty")
    if len(normalize(row.get("job_description"))) < 100:
        errors.append(f"{prefix}: job_description is too short")

    resume = row.get("resume")
    if not isinstance(resume, dict):
        return errors + [f"{prefix}: resume must be an object"]
    if not normalize(resume.get("summary")):
        errors.append(f"{prefix}: resume.summary is empty")
    if not isinstance(resume.get("experience"), list):
        errors.append(f"{prefix}: resume.experience must be a list")
    if not isinstance(resume.get("projects"), list):
        errors.append(f"{prefix}: resume.projects must be a list")

    ids: set[str] = set()
    for section in ("experience", "projects", "skills", "education", "certifications"):
        for item in resume.get(section) or []:
            item_id = str(item.get("id") or "")
            if not item_id:
                errors.append(f"{prefix}: resume.{section} item is missing id")
            elif item_id in ids:
                errors.append(f"{prefix}: duplicate resume id {item_id}")
            else:
                ids.add(item_id)

    target = row.get("target")
    if not isinstance(target, dict):
        return errors + [f"{prefix}: target must be an object"]

    summary = normalize(target.get("summary"))
    if not summary:
        errors.append(f"{prefix}: target.summary is empty")
    elif not 10 <= len(WORD_RE.findall(summary)) <= 120:
        errors.append(f"{prefix}: target.summary must be 10-120 words")
    elif len(summary) > 900:
        errors.append(f"{prefix}: target.summary exceeds 900 characters")

    evidence = target.get("summaryEvidence") or []
    if not isinstance(evidence, list):
        errors.append(f"{prefix}: target.summaryEvidence must be a list")
    else:
        source = resume_text(resume)
        for phrase in evidence:
            if not isinstance(phrase, str) or not normalize(phrase):
                errors.append(f"{prefix}: empty summary evidence phrase")
            elif not contains_phrase(source, phrase):
                errors.append(f"{prefix}: summary evidence not found in resume: {phrase!r}")

    if summary:
        check_contact(summary, f"{prefix}: target.summary", errors)
        extra = numbers(summary) - numbers(resume_text(resume))
        if extra:
            errors.append(f"{prefix}: target.summary adds numbers {sorted(extra)}")

    bullets = target.get("bullets") or []
    if not isinstance(bullets, list):
        errors.append(f"{prefix}: target.bullets must be a list")
        bullets = []

    by_id: dict[tuple[str, str], dict] = {}
    for section in ("experience", "projects"):
        for item in resume.get(section) or []:
            by_id[(section, str(item.get("id")))] = item

    source = resume_text(resume)
    for index, rewrite in enumerate(bullets):
        where = f"{prefix}: target.bullets[{index}]"
        if not isinstance(rewrite, dict):
            errors.append(f"{where} must be an object")
            continue
        section = rewrite.get("section")
        item_id = str(rewrite.get("id") or "")
        if section not in ("experience", "projects"):
            errors.append(f"{where}: invalid section {section!r}")
            continue
        item = by_id.get((section, item_id))
        if not item:
            errors.append(f"{where}: unknown {section} id {item_id!r}")
            continue
        original_bullets = item.get("bullets") or []
        bullet_index = rewrite.get("index")
        if not isinstance(bullet_index, int) or isinstance(bullet_index, bool):
            errors.append(f"{where}: index must be an integer")
            continue
        if bullet_index < 0 or bullet_index >= len(original_bullets):
            errors.append(f"{where}: index {bullet_index} is out of range")
            continue
        after = normalize(rewrite.get("after"))
        if not after:
            errors.append(f"{where}: after is empty")
            continue
        words = len(WORD_RE.findall(after))
        if not 5 <= words <= 40:
            errors.append(f"{where}: after must be 5-40 words")
        if len(after) > 400:
            errors.append(f"{where}: after exceeds 400 characters")
        check_contact(after, f"{where}.after", errors)
        extra = numbers(after) - numbers(source)
        if extra:
            errors.append(f"{where}: after adds numbers {sorted(extra)}")
        rewrite_evidence = rewrite.get("evidence") or []
        if not isinstance(rewrite_evidence, list) or not rewrite_evidence:
            errors.append(f"{where}: evidence must be a non-empty list")
        else:
            for phrase in rewrite_evidence:
                if not isinstance(phrase, str) or not normalize(phrase):
                    errors.append(f"{where}: empty evidence phrase")
                elif not contains_phrase(source, phrase):
                    errors.append(f"{where}: evidence not found in resume: {phrase!r}")

    review = row.get("review") or {}
    if not isinstance(review, dict):
        errors.append(f"{prefix}: review must be an object")
    else:
        status = normalize(review.get("status"))
        if status not in {"human_reviewed", "example_only"}:
            errors.append(f"{prefix}: review.status must be human_reviewed or example_only")
        if status == "human_reviewed":
            if not normalize(review.get("reviewer")):
                errors.append(f"{prefix}: human_reviewed row needs a reviewer")
            if not normalize(review.get("date")):
                errors.append(f"{prefix}: human_reviewed row needs a date")

    personal = resume.get("personal") or {}
    if any(
        normalize(personal.get(key))
        for key in ("name", "email", "phone", "website", "github", "linkedin")
    ):
        errors.append(
            f"{prefix}: remove personal contact details from training resumes "
            "(keep a synthetic id instead)"
        )

    return errors


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--data",
        type=Path,
        default=Path("training/tailoring_dataset.example.jsonl"),
    )
    args = parser.parse_args()

    if not args.data.exists():
        raise SystemExit(f"Dataset not found: {args.data}")

    rows: list[dict] = []
    errors: list[str] = []
    with args.data.open(encoding="utf-8") as handle:
        for line_number, line in enumerate(handle, start=1):
            if not line.strip():
                continue
            try:
                row = json.loads(line)
            except json.JSONDecodeError as error:
                errors.append(f"line {line_number}: invalid JSON: {error}")
                continue
            if not isinstance(row, dict):
                errors.append(f"line {line_number}: row must be an object")
                continue
            errors.extend(validate_row(row, line_number))
            rows.append(row)

    if not rows:
        errors.append("dataset has no rows")
    ids = [str(row.get("id") or "") for row in rows if row.get("id")]
    duplicates = [item for item, count in Counter(ids).items() if count > 1]
    if duplicates:
        errors.append(f"duplicate example ids: {duplicates}")

    print(f"Checked {len(rows)} rows from {args.data}")
    print("Split counts:", dict(Counter(row.get("split") for row in rows)))
    print("Source counts:", dict(Counter(row.get("source") for row in rows)))
    if errors:
        print(f"\nFAIL: {len(errors)} issue(s)")
        for error in errors[:100]:
            print(f"- {error}")
        if len(errors) > 100:
            print(f"... and {len(errors) - 100} more")
        sys.exit(1)

    print("\nPASS structural and basic fact-conservation checks")
    print(
        "Note: the app's TypeScript validator still checks taxonomy terms, names, "
        "credentials, gap terms, schema bindings, and ATS regressions."
    )


if __name__ == "__main__":
    main()
