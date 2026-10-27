#!/usr/bin/env python3
"""Predict software/IT role categories for a resume text file.

This is an inference helper for the ResumeAtlas baseline, not a resume
tailoring model. It applies the same general preprocessing style used for
ResumeAtlas (lowercase, strip contact/URL/punctuation noise, remove common
stop words) before calling the saved TF-IDF classifier.

Usage:
    python training/predict_role.py --file path/to/resume.txt
    python training/predict_role.py --text "Java developer with JMeter..."
    type resume.txt | python training/predict_role.py
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

import joblib
import numpy as np
from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS

CONTRACTIONS = {
    "i'm": "i am",
    "i've": "i have",
    "i'll": "i will",
    "i'd": "i would",
    "you're": "you are",
    "you've": "you have",
    "we're": "we are",
    "they're": "they are",
    "it's": "it is",
    "don't": "do not",
    "doesn't": "does not",
    "didn't": "did not",
    "can't": "cannot",
    "won't": "will not",
    "isn't": "is not",
    "aren't": "are not",
    "wasn't": "was not",
    "weren't": "were not",
}


def preprocess(text: str) -> str:
    text = str(text).lower().replace("\u2019", "'")
    for source, target in CONTRACTIONS.items():
        text = text.replace(source, target)
    text = re.sub(r"https?://\S+|www\.\S+", " ", text)
    text = re.sub(r"\S+@\S+", " ", text)
    text = re.sub(r"[@#]\w+", " ", text)
    text = re.sub(r"[^a-z0-9\s]", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    tokens = [token for token in text.split() if token not in ENGLISH_STOP_WORDS]
    return " ".join(tokens)


def softmax(scores: np.ndarray) -> np.ndarray:
    shifted = scores - scores.max(axis=1, keepdims=True)
    exp = np.exp(shifted)
    return exp / exp.sum(axis=1, keepdims=True)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--file", type=Path, help="UTF-8 text file to classify")
    parser.add_argument("--text", type=str, help="Resume text passed directly")
    parser.add_argument(
        "--model",
        default="best",
        help="'best', 'linear_svc', or 'logreg'",
    )
    parser.add_argument("--top-k", type=int, default=3)
    parser.add_argument(
        "--artifact",
        type=Path,
        default=Path("training/artifacts/role_classifier.joblib"),
    )
    args = parser.parse_args()

    if args.file and args.text:
        raise SystemExit("Use either --file or --text, not both.")
    if args.file:
        text = args.file.read_text(encoding="utf-8", errors="replace")
    elif args.text:
        text = args.text
    else:
        text = sys.stdin.read()

    if not text.strip():
        raise SystemExit("No resume text supplied.")

    bundle = joblib.load(args.artifact)
    vectorizer = bundle["vectorizer"]
    labels = bundle["labels"]
    model_name = bundle["best_model"] if args.model == "best" else args.model
    if model_name not in bundle.get("models", {}) and model_name != bundle["best_model"]:
        raise SystemExit(
            f"Unknown model '{model_name}'. "
            f"Available: {sorted(bundle.get('models', {}))}"
        )
    model = bundle.get("models", {}).get(model_name, bundle["model"])

    cleaned = preprocess(text)
    if not cleaned:
        raise SystemExit("Resume text became empty after preprocessing.")

    matrix = vectorizer.transform([cleaned])
    if hasattr(model, "predict_proba"):
        scores = model.predict_proba(matrix)[0]
        score_label = "probability"
    else:
        scores = model.decision_function(matrix)[0]
        scores = softmax(np.asarray([scores]))[0]
        score_label = "relative_score_not_calibrated"

    order = np.argsort(scores)[::-1][: args.top_k]
    predictions = [
        {
            "category": str(model.classes_[index]),
            "score": round(float(scores[index]), 4),
        }
        for index in order
    ]

    print(
        json.dumps(
            {
                "model": model_name,
                "score_type": score_label,
                "predictions": predictions,
                "preprocessed_chars": len(cleaned),
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
