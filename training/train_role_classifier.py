#!/usr/bin/env python3
"""Train and evaluate a software/IT role classifier on ResumeAtlas.

This is deliberately a small, reproducible baseline:
  * filter ResumeAtlas to software/IT categories
  * remove exact and near-duplicate resumes before splitting
  * remove contact-like tokens as a best-effort PII scrub
  * train TF-IDF + LogisticRegression and TF-IDF + LinearSVC
  * report accuracy, macro-F1, weighted-F1 and top-3 accuracy

It does NOT train a resume tailoring/generation model. ResumeAtlas only has
(Category, Text) classification labels.

Usage:
    python training/train_role_classifier.py
    python training/train_role_classifier.py --data data/resume-atlas/train.csv
"""

from __future__ import annotations

import argparse
import json
import re
from collections import defaultdict
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
)
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.model_selection import train_test_split
from sklearn.svm import LinearSVC

# Core software/IT categories in ResumeAtlas. Adjacent roles such as
# Business Analyst and PMO are intentionally excluded from this baseline.
SOFTWARE_CATEGORIES = [
    "Python Developer",
    "Java Developer",
    "DotNet Developer",
    "React Developer",
    "Web Designing",
    "DevOps",
    "Information Technology",
    "SAP Developer",
    "Data Science",
    "SQL Developer",
    "Database",
    "Network Security Engineer",
    "Blockchain",
    "Testing",
    "ETL Developer",
]

CONTACT_DOMAINS = (
    "gmailcom",
    "yahoocom",
    "hotmailcom",
    "outlookcom",
    "resumekraftcom",
    "qwikresumecom",
    "resumecom",
    "examplecom",
    "linkedincom",
    "inforesumekraftcom",
)

CONTACT_WORDS = {"email", "phone", "address", "linkedin", "www", "http", "https"}

# Public resume-builder/template watermarks seen in the scraped corpus.
TEMPLATE_PATTERN = (
    "qwikresume|resumekraft|novoresume|sampleexample|hiration|"
    "enhancv|kickresume|resumegenius|deyjob"
)


def normalize_for_dedup(text: str) -> str:
    """Normalize numbers so OCR/phone-number variations collapse together."""
    text = str(text).lower()
    text = re.sub(r"\d+", " # ", text)
    text = re.sub(r"[^a-z#]+", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def scrub_pii(text: str) -> str:
    """Best-effort removal of contact-like tokens from already-tokenized text.

    ResumeAtlas has already removed punctuation, so regular email/phone regexes
    do not work reliably. This removes long digit runs, common mail domains and
    contact-section words. It does not remove names.
    """
    kept = []
    for token in str(text).split():
        if re.fullmatch(r"\d{7,}", token):
            continue
        if any(domain in token for domain in CONTACT_DOMAINS):
            continue
        if token in CONTACT_WORDS:
            continue
        kept.append(token)
    return " ".join(kept)


def find(parent: list[int], x: int) -> int:
    while parent[x] != x:
        parent[x] = parent[parent[x]]
        x = parent[x]
    return x


def union(parent: list[int], a: int, b: int) -> None:
    ra, rb = find(parent, a), find(parent, b)
    if ra != rb:
        parent[rb] = ra


def near_duplicate_clusters(texts: pd.Series, threshold: float) -> list[int]:
    """Return a cluster id per row using TF-IDF cosine similarity.

    This is conservative: only pairs at or above ``threshold`` are merged.
    It is meant to catch repeated template/OCR resumes before splitting.
    """
    vectorizer = TfidfVectorizer(
        ngram_range=(1, 2),
        min_df=2,
        max_features=30_000,
        sublinear_tf=True,
    )
    matrix = vectorizer.fit_transform(texts)
    parent = list(range(matrix.shape[0]))

    for start in range(0, matrix.shape[0], 256):
        end = min(start + 256, matrix.shape[0])
        sims = cosine_similarity(matrix[start:end], matrix)
        for row in range(end - start):
            sims[row, start + row] = 0.0
            matches = np.where(sims[row] >= threshold)[0]
            for col in matches:
                if start + row < col:
                    union(parent, start + row, int(col))

    return [find(parent, i) for i in range(matrix.shape[0])]


def deduplicate(df: pd.DataFrame, threshold: float) -> tuple[pd.DataFrame, dict]:
    """Drop exact/near-duplicate resumes and ambiguous-label groups."""
    work = df.copy()
    work["norm"] = work["Text"].map(normalize_for_dedup)

    label_counts = work.groupby("norm")["Category"].nunique()
    ambiguous_norms = set(label_counts[label_counts > 1].index)
    ambiguous_rows = int(work["norm"].isin(ambiguous_norms).sum())

    work = work[~work["norm"].isin(ambiguous_norms)]
    rows_after_ambiguous = len(work)
    work = work.drop_duplicates(["norm", "Category"]).reset_index(drop=True)

    exact_rows = len(work)
    clusters = near_duplicate_clusters(work["norm"], threshold)
    work["_cluster"] = clusters

    grouped: dict[int, list[int]] = defaultdict(list)
    for idx, cluster in enumerate(clusters):
        grouped[cluster].append(idx)

    keep: list[int] = []
    near_multi_label_rows = 0
    near_duplicate_rows = 0
    for indices in grouped.values():
        labels = {work.loc[i, "Category"] for i in indices}
        if len(labels) > 1:
            near_multi_label_rows += len(indices)
            continue
        keep.append(indices[0])
        near_duplicate_rows += len(indices) - 1

    cleaned = work.loc[keep].drop(columns=["_cluster"]).reset_index(drop=True)
    cleaned["Text_clean"] = cleaned["Text"].map(scrub_pii)
    cleaned = cleaned[cleaned["Text_clean"].str.len() >= 100].reset_index(drop=True)

    stats = {
        "rows_before": int(len(df)),
        "ambiguous_label_groups": int(len(ambiguous_norms)),
        "ambiguous_label_rows_removed": int(ambiguous_rows),
        "rows_after_ambiguous_removed": int(rows_after_ambiguous),
        "exact_duplicate_rows_removed": int(rows_after_ambiguous - exact_rows),
        "rows_after_exact_dedup": exact_rows,
        "near_duplicate_rows_merged": int(near_duplicate_rows),
        "near_duplicate_multi_label_rows_dropped": int(near_multi_label_rows),
        "rows_after_all_dedup": int(len(cleaned)),
        "near_duplicate_threshold": threshold,
    }
    return cleaned, stats


def top_k_accuracy(model, matrix, y_true: np.ndarray, classes: np.ndarray, k: int) -> float:
    if hasattr(model, "predict_proba"):
        scores = model.predict_proba(matrix)
    else:
        scores = model.decision_function(matrix)
    top_k = np.argsort(scores, axis=1)[:, -k:]
    hit = 0
    for row, label in enumerate(y_true):
        predicted_labels = classes[top_k[row]]
        if label in predicted_labels:
            hit += 1
    return hit / len(y_true)


def evaluate(model, matrix, y_true, classes, labels) -> dict:
    pred = model.predict(matrix)
    report = classification_report(
        y_true,
        pred,
        labels=labels,
        output_dict=True,
        zero_division=0,
    )
    return {
        "accuracy": float(accuracy_score(y_true, pred)),
        "macro_f1": float(f1_score(y_true, pred, average="macro", zero_division=0)),
        "weighted_f1": float(f1_score(y_true, pred, average="weighted", zero_division=0)),
        "top3_accuracy": float(top_k_accuracy(model, matrix, y_true, classes, 3)),
        "per_class": report,
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--data",
        type=Path,
        default=Path("data/resume-atlas/train.csv"),
        help="Path to ResumeAtlas train.csv",
    )
    parser.add_argument(
        "--out",
        type=Path,
        default=Path("training/artifacts"),
        help="Directory for model and metrics",
    )
    parser.add_argument("--near-dup-threshold", type=float, default=0.98)
    parser.add_argument("--max-features", type=int, default=60_000)
    parser.add_argument("--test-size", type=float, default=0.15)
    parser.add_argument("--val-size", type=float, default=0.15)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    if not args.data.exists():
        raise SystemExit(f"Dataset not found: {args.data}")

    raw = pd.read_csv(args.data)
    required = {"Category", "Text"}
    if not required.issubset(raw.columns):
        raise SystemExit(f"Expected columns {sorted(required)}, got {raw.columns.tolist()}")

    software = raw[raw["Category"].isin(SOFTWARE_CATEGORIES)].copy()
    if software.empty:
        raise SystemExit("No software/IT rows found.")

    template_before = int(
        software["Text"].str.contains(TEMPLATE_PATTERN, case=False, regex=True).sum()
    )
    cleaned, dedup_stats = deduplicate(software, args.near_dup_threshold)
    template_after = int(
        cleaned["Text"].str.contains(TEMPLATE_PATTERN, case=False, regex=True).sum()
    )
    if cleaned["Category"].nunique() < 2:
        raise SystemExit("Not enough categories after filtering.")

    cleaned["doc_id"] = [
        f"ra_{i:05d}" for i in range(len(cleaned))
    ]

    train_df, temp_df = train_test_split(
        cleaned,
        test_size=args.test_size + args.val_size,
        stratify=cleaned["Category"],
        random_state=args.seed,
    )
    relative_val = args.val_size / (args.test_size + args.val_size)
    val_df, test_df = train_test_split(
        temp_df,
        test_size=1.0 - relative_val,
        stratify=temp_df["Category"],
        random_state=args.seed,
    )

    vectorizer = TfidfVectorizer(
        ngram_range=(1, 2),
        min_df=2,
        max_features=args.max_features,
        sublinear_tf=True,
        strip_accents="unicode",
    )
    X_train = vectorizer.fit_transform(train_df["Text_clean"])
    X_val = vectorizer.transform(val_df["Text_clean"])
    X_test = vectorizer.transform(test_df["Text_clean"])

    labels = sorted(cleaned["Category"].unique())
    candidates = {
        "logreg": LogisticRegression(
            C=4.0,
            max_iter=5_000,
            class_weight="balanced",
            random_state=args.seed,
        ),
        "linear_svc": LinearSVC(
            C=1.0,
            class_weight="balanced",
            random_state=args.seed,
        ),
    }

    results: dict[str, dict] = {}
    fitted_models = {}
    best_name = None
    best_score = -1.0
    best_model = None
    for name, model in candidates.items():
        model.fit(X_train, train_df["Category"])
        fitted_models[name] = model
        val_metrics = evaluate(
            model,
            X_val,
            val_df["Category"].to_numpy(),
            model.classes_,
            labels,
        )
        test_metrics = evaluate(
            model,
            X_test,
            test_df["Category"].to_numpy(),
            model.classes_,
            labels,
        )
        results[name] = {
            "validation": val_metrics,
            "test": test_metrics,
        }
        if val_metrics["macro_f1"] > best_score:
            best_score = val_metrics["macro_f1"]
            best_name = name
            best_model = model

    assert best_model is not None and best_name is not None

    test_template_mask = test_df["Text_clean"].str.contains(
        TEMPLATE_PATTERN, case=False, regex=True
    )
    test_breakdown = {}
    for audit_name, mask in (
        ("template_watermark", test_template_mask),
        ("no_template_watermark", ~test_template_mask),
    ):
        mask_array = mask.to_numpy()
        if not mask_array.any():
            continue
        test_breakdown[audit_name] = {
            "rows": int(mask_array.sum()),
            **evaluate(
                best_model,
                X_test[mask_array],
                test_df["Category"].to_numpy()[mask_array],
                best_model.classes_,
                labels,
            ),
        }

    args.out.mkdir(parents=True, exist_ok=True)
    joblib.dump(
        {
            "vectorizer": vectorizer,
            "model": best_model,
            "models": fitted_models,
            "labels": labels,
            "best_model": best_name,
        },
        args.out / "role_classifier.joblib",
    )
    (args.out / "labels.json").write_text(
        json.dumps(labels, indent=2), encoding="utf-8"
    )
    (args.out / "metrics.json").write_text(
        json.dumps(
            {
                "dataset": str(args.data),
                "filter": "software/IT categories",
                "categories": labels,
                "template_watermark_rows": {
                    "before_dedup": template_before,
                    "after_dedup": template_after,
                },
                "dedup": dedup_stats,
                "split": {
                    "train": int(len(train_df)),
                    "validation": int(len(val_df)),
                    "test": int(len(test_df)),
                    "seed": args.seed,
                },
                "models": results,
                "best_model": best_name,
                "test_breakdown": test_breakdown,
            },
            indent=2,
        ),
        encoding="utf-8",
    )

    test_pred = best_model.predict(X_test)
    (args.out / "classification_report.txt").write_text(
        classification_report(
            test_df["Category"],
            test_pred,
            labels=labels,
            zero_division=0,
        ),
        encoding="utf-8",
    )
    pd.DataFrame(
        confusion_matrix(test_df["Category"], test_pred, labels=labels),
        index=labels,
        columns=labels,
    ).to_csv(args.out / "confusion_matrix.csv")

    cleaned[["doc_id", "Category", "Text_clean"]].to_csv(
        args.out / "clean_dataset.csv", index=False
    )
    split_map = pd.concat(
        [
            train_df[["doc_id", "Category"]].assign(split="train"),
            val_df[["doc_id", "Category"]].assign(split="validation"),
            test_df[["doc_id", "Category"]].assign(split="test"),
        ]
    )
    split_map.to_csv(args.out / "splits.csv", index=False)

    print("=== Dedup audit ===")
    for key, value in dedup_stats.items():
        print(f"{key}: {value}")
    print("\n=== Class counts after dedup ===")
    print(cleaned["Category"].value_counts().to_string())
    print("\n=== Split ===")
    print(f"train={len(train_df)} validation={len(val_df)} test={len(test_df)}")
    print("\n=== Test results ===")
    for name in results:
        metrics = results[name]["test"]
        print(
            f"{name}: accuracy={metrics['accuracy']:.4f} "
            f"macro_f1={metrics['macro_f1']:.4f} "
            f"weighted_f1={metrics['weighted_f1']:.4f} "
            f"top3={metrics['top3_accuracy']:.4f}"
        )
    print("\n=== Template watermark audit ===")
    print(f"template rows before dedup: {template_before}")
    print(f"template rows after dedup: {template_after}")
    for name, metrics in test_breakdown.items():
        print(
            f"{name}: n={metrics['rows']} accuracy={metrics['accuracy']:.4f} "
            f"macro_f1={metrics['macro_f1']:.4f}"
        )
    print(f"\nBest model: {best_name}")
    print(f"Artifacts: {args.out.resolve()}")


if __name__ == "__main__":
    main()
