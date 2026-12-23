"""
PhishStorm URL Classification Training Script for HACKSPRINT.
Trains a URL-only phishing classifier on `ai-service/data/urlset.csv` (PhishStorm).
Preserves `ai-service/data/synthetic_samples.csv` untouched for non-URL categories.
"""
import os
import sys
import joblib
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import FeatureUnion, Pipeline
from sklearn.preprocessing import StandardScaler

# Ensure `app.services.url_features` is importable when running `python train.py`
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from app.services.url_features import (  # noqa: E402
    UrlLexicalTransformer,
    is_valid_url_string,
    normalize_url_for_model,
)


def build_url_pipeline() -> Pipeline:
    features = FeatureUnion([
        (
            "char_tfidf",
            TfidfVectorizer(
                analyzer="char_wb",
                ngram_range=(3, 5),
                max_features=35000,
                sublinear_tf=True,
            ),
        ),
        (
            "word_tfidf",
            TfidfVectorizer(
                token_pattern=r"[A-Za-z0-9]+",
                ngram_range=(1, 2),
                max_features=15000,
                sublinear_tf=True,
            ),
        ),
        (
            "lexical",
            Pipeline([
                ("extract", UrlLexicalTransformer()),
                ("scale", StandardScaler()),
            ]),
        ),
    ])

    return Pipeline([
        ("features", features),
        ("clf", LogisticRegression(max_iter=1000, C=2.0, solver="lbfgs")),
    ])


def load_and_clean_phishstorm(csv_path: str) -> pd.DataFrame:
    if not os.path.exists(csv_path):
        raise FileNotFoundError(
            f"PhishStorm dataset not found at '{csv_path}'. "
            "Refusing to substitute synthetic data."
        )

    df = pd.read_csv(csv_path, encoding="latin-1", on_bad_lines="skip", low_memory=False)
    raw_count = len(df)

    if "domain" not in df.columns or "label" not in df.columns:
        raise ValueError(
            f"Expected 'domain' and 'label' columns in PhishStorm dataset, found: {list(df.columns)}"
        )

    # Use ONLY the URL string (`domain`) and `label` (skip incompatible precomputed ranking features)
    df = df[["domain", "label"]].copy()

    # Drop missing values
    df = df.dropna(subset=["domain", "label"])
    after_na = len(df)

    # Map label to integer 0 (legitimate) / 1 (phishing) and drop invalid labels
    df["label"] = pd.to_numeric(df["label"], errors="coerce")
    df = df[df["label"].isin([0, 1])].copy()
    df["label"] = df["label"].astype(int)

    # Normalize URLs and filter invalid URL strings
    df["url_norm"] = df["domain"].astype(str).map(normalize_url_for_model)
    df = df[df["url_norm"].map(is_valid_url_string)].copy()
    after_valid = len(df)

    # Remove duplicate normalized URLs
    df = df.drop_duplicates(subset=["url_norm"]).reset_index(drop=True)
    final_count = len(df)

    print("=== PhishStorm Dataset Loading & Cleaning ===")
    print(f"Raw records loaded        : {raw_count}")
    print(f"Removed (nulls)           : {raw_count - after_na}")
    print(f"Removed (invalid URL/lbl) : {after_na - after_valid}")
    print(f"Removed (duplicates)      : {after_valid - final_count}")
    print(f"Total clean records used  : {final_count}")
    print("Label distribution (0=Legitimate, 1=Phishing):")
    print(df["label"].value_counts().to_dict())
    return df


def main():
    csv_path = os.path.join(BASE_DIR, "data", "urlset.csv")
    df = load_and_clean_phishstorm(csv_path)

    X = df["url_norm"].tolist()
    y = df["label"].tolist()

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )
    print(f"\nTrain samples: {len(X_train)} | Test samples: {len(X_test)}")

    # Fit ONLY on X_train to prevent any data leakage
    eval_pipeline = build_url_pipeline()
    eval_pipeline.fit(X_train, y_train)
    y_pred = eval_pipeline.predict(X_test)

    acc = accuracy_score(y_test, y_pred)
    prec = precision_score(y_test, y_pred, zero_division=0)
    rec = recall_score(y_test, y_pred, zero_division=0)
    f1 = f1_score(y_test, y_pred, zero_division=0)
    cm = confusion_matrix(y_test, y_pred)

    print("\n=== Evaluation Metrics on Held-Out Test Set ===")
    print(f"Accuracy  : {acc:.4f}")
    print(f"Precision : {prec:.4f}")
    print(f"Recall    : {rec:.4f}")
    print(f"F1-Score  : {f1:.4f}")
    print("Confusion Matrix (rows=actual [0,1], cols=pred [0,1]):")
    print(cm)
    print("\nDetailed Classification Report:")
    print(classification_report(y_test, y_pred, target_names=["Legitimate (0)", "Phishing (1)"], zero_division=0))

    # Refit final production pipeline on full cleaned dataset
    final_pipeline = build_url_pipeline()
    final_pipeline.fit(X, y)

    out_dir = os.path.join(BASE_DIR, "models")
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, "threat_clf.joblib")
    joblib.dump(final_pipeline, out_path)
    print(f"Saved PhishStorm URL model to {out_path}")


if __name__ == "__main__":
    main()
