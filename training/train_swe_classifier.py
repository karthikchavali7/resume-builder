#!/usr/bin/env python3
"""Train role and seniority classifiers on the synthetic SWE resume dataset.

This is classification-only. It does not train a resume tailoring/generation
model, and the dataset has no job descriptions or expected rewritten outputs.

Usage:
    python training/train_swe_classifier.py
    python training/train_swe_classifier.py --data files/swe_resumes.jsonl
"""

from __future__ import annotations

import argparse
import json
import re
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
from sklearn.svm import LinearSVC

TARGETS = ("role", "seniority")

EMAIL_RE = re.compile(r"\S+@\S+")
URL_RE = re.compile(r"(?:https?://|www\.)\S+", re.IGNORECASE)
PHONE_RE = re.compile(r"\+?\d[\d\s().-]{7,}\d")
NAME_RE = re.compile(r"[A-Z][a-zA-Z'’-]+(?:\s+[A-Z][a-zA-Z'’-]+)+")


def preprocess_resume(text: str) -> str:
    """Remove contact/name lines and normalize resume text for TF-IDF.

    This keeps the model's input close to what would be available at inference
    time, while avoiding teaching it contact details or the synthetic names.
    """
    kept: list[str] = []
    for index, raw_line in enumerate(str(text or "").splitlines()):
        line = raw_line.strip()
        if not line:
            continue
        if index == 0 and NAME_RE.fullmatch(line):
            continue
        if EMAIL_RE.search(line) or URL_RE.search(line) or PHONE_RE.search(line):
            continue
        kept.append(line)

    normalized = " ".join(kept).lower()
    normalized = re.sub(r"[^a-z0-9+#.]+", " ", normalized)
    return re.sub(r"\s+", " ", normalized).strip()


def top_k_accuracy(model, matrix, y_true: np.ndarray, k: int) -> float:
    if hasattr(model, "predict_proba"):
        scores = model.predict_proba(matrix)
    else:
        scores = model.decision_function(matrix)
    top_k = np.argsort(scores, axis=1)[:, -k:]
    hits = 0
    for row, label in enumerate(y_true):
        if label in model.classes_[top_k[row]]:
            hits += 1
    return hits / len(y_true)


def evaluate(model, matrix, y_true, labels) -> dict:
    predictions = model.predict(matrix)
    return {
        "accuracy": float(accuracy_score(y_true, predictions)),
        "macro_f1": float(f1_score(y_true, predictions, average="macro", zero_division=0)),
        "weighted_f1": float(
            f1_score(y_true, predictions, average="weighted", zero_division=0)
        ),
        "top3_accuracy": float(top_k_accuracy(model, matrix, y_true, 3)),
        "per_class": classification_report(
            y_true,
            predictions,
            labels=labels,
            output_dict=True,
            zero_division=0,
        ),
    }


def load_rows(path: Path) -> list[dict]:
    rows: list[dict] = []
    with path.open(encoding="utf-8") as handle:
        for line_number, line in enumerate(handle, start=1):
            if not line.strip():
                continue
            try:
                row = json.loads(line)
            except json.JSONDecodeError as error:
                raise SystemExit(f"Invalid JSON on line {line_number}: {error}") from error
            rows.append(row)
    return rows


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", type=Path, default=Path("files/swe_resumes.jsonl"))
    parser.add_argument(
        "--out", type=Path, default=Path("training/artifacts/swe_synthetic")
    )
    parser.add_argument("--max-features", type=int, default=60_000)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    if not args.data.exists():
        raise SystemExit(f"Dataset not found: {args.data}")

    rows = load_rows(args.data)
    if not rows:
        raise SystemExit("Dataset is empty.")

    required = {"text", "role", "seniority", "split"}
    missing = required - set(rows[0])
    if missing:
        raise SystemExit(f"Missing required fields: {sorted(missing)}")

    frame = pd.DataFrame(rows)
    frame["features"] = frame["text"].map(preprocess_resume)
    frame = frame[frame["features"].str.len() >= 100].reset_index(drop=True)

    split_values = set(frame["split"])
    if not {"train", "val", "test"}.issubset(split_values):
        raise SystemExit(f"Expected train/val/test splits, found {sorted(split_values)}")

    train = frame[frame["split"] == "train"].reset_index(drop=True)
    val = frame[frame["split"] == "val"].reset_index(drop=True)
    test = frame[frame["split"] == "test"].reset_index(drop=True)

    vectorizer = TfidfVectorizer(
        ngram_range=(1, 2),
        min_df=2,
        max_features=args.max_features,
        sublinear_tf=True,
        strip_accents="unicode",
    )
    x_train = vectorizer.fit_transform(train["features"])
    x_val = vectorizer.transform(val["features"])
    x_test = vectorizer.transform(test["features"])

    results: dict[str, dict] = {}
    bundles: dict[str, dict] = {}

    for target in TARGETS:
        labels = sorted(train[target].unique())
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
        fitted = {}
        target_results = {}
        best_name = None
        best_score = -1.0
        best_model = None

        for name, model in candidates.items():
            model.fit(x_train, train[target])
            fitted[name] = model
            val_metrics = evaluate(model, x_val, val[target], labels)
            test_metrics = evaluate(model, x_test, test[target], labels)
            target_results[name] = {
                "validation": val_metrics,
                "test": test_metrics,
            }
            if val_metrics["macro_f1"] > best_score:
                best_name = name
                best_score = val_metrics["macro_f1"]
                best_model = model

        assert best_model is not None and best_name is not None
        results[target] = {
            "labels": labels,
            "best_model": best_name,
            "models": target_results,
        }
        bundles[target] = {
            "model": best_model,
            "models": fitted,
            "labels": labels,
            "best_model": best_name,
        }

        args.out.mkdir(parents=True, exist_ok=True)
        predictions = best_model.predict(x_test)
        (args.out / f"classification_report_{target}.txt").write_text(
            classification_report(
                test[target],
                predictions,
                labels=labels,
                zero_division=0,
            ),
            encoding="utf-8",
        )
        pd.DataFrame(
            confusion_matrix(test[target], predictions, labels=labels),
            index=labels,
            columns=labels,
        ).to_csv(args.out / f"confusion_matrix_{target}.csv")

    args.out.mkdir(parents=True, exist_ok=True)
    joblib.dump(
        {
            "vectorizer": vectorizer,
            "targets": bundles,
            "preprocess": "training.train_swe_classifier.preprocess_resume",
        },
        args.out / "swe_classifier.joblib",
    )

    metrics = {
        "dataset": str(args.data),
        "dataset_note": "Synthetic SWE resumes generated by files/generate_swe_resumes.py",
        "rows": {
            "total": int(len(frame)),
            "train": int(len(train)),
            "validation": int(len(val)),
            "test": int(len(test)),
        },
        "features": {
            "type": "TF-IDF word 1-2 grams",
            "max_features": args.max_features,
            "min_df": 2,
        },
        "targets": results,
    }
    (args.out / "metrics.json").write_text(
        json.dumps(metrics, indent=2), encoding="utf-8"
    )
    (args.out / "labels.json").write_text(
        json.dumps({target: results[target]["labels"] for target in TARGETS}, indent=2),
        encoding="utf-8",
    )
    train[["id", "role", "seniority", "split", "features"]].to_csv(
        args.out / "clean_features.csv", index=False
    )

    print("=== Rows ===")
    print(f"train={len(train)} validation={len(val)} test={len(test)}")
    print("\n=== Test results ===")
    for target in TARGETS:
        best = results[target]["best_model"]
        score = results[target]["models"][best]["test"]
        print(
            f"{target}: {best} accuracy={score['accuracy']:.4f} "
            f"macro_f1={score['macro_f1']:.4f} "
            f"weighted_f1={score['weighted_f1']:.4f} "
            f"top3={score['top3_accuracy']:.4f}"
        )
    print(f"\nArtifacts: {args.out.resolve()}")


if __name__ == "__main__":
    main()
