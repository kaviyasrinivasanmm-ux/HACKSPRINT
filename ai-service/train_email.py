"""
Email Phishing Classification Training Script for HACKSPRINT.
Trains a separate email model on `ai-service/data/raw/phishing_emails/`
(it4lia/PhishingEmailCuratedDatasets_Cleaned: 181,907 samples x 53 features).

Does NOT modify the URL model (`models/threat_clf.joblib`) or `train.py`.
"""
import os
import sys
import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import train_test_split

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)


def load_email_dataset(data_dir: str):
    npz_path = os.path.join(data_dir, "email_clean.npz")
    x_path = os.path.join(data_dir, "email_clean_X.npy")
    y_path = os.path.join(data_dir, "email_clean_y.npy")
    meta_path = os.path.join(data_dir, "email_clean_metadata.parquet")

    for p in (npz_path, x_path, y_path, meta_path):
        if not os.path.exists(p):
            raise FileNotFoundError(f"Required email dataset file missing: {p}")

    idx = np.load(npz_path, allow_pickle=True)
    expected_rows = int(idx["_rows"])
    expected_features = int(idx["_features"])

    X = np.load(x_path)
    y = np.load(y_path)
    meta = pd.read_parquet(meta_path)

    assert X.shape == (expected_rows, expected_features), (
        f"X shape mismatch: {X.shape} vs ({expected_rows}, {expected_features})"
    )
    assert X.shape[0] == len(y) == len(meta), (
        f"Row count mismatch: X={X.shape[0]}, y={len(y)}, meta={len(meta)}"
    )
    assert set(np.unique(y)).issubset({0, 1}), f"Unexpected labels: {np.unique(y)}"

    nan_count = int(np.isnan(X).sum())
    inf_count = int(np.isinf(X).sum())
    assert nan_count == 0 and inf_count == 0, (
        f"Found invalid values: NaN={nan_count}, Inf={inf_count}"
    )

    print("=== PhishingEmailCuratedDatasets_Cleaned Loaded ===")
    print(f"Total samples : {X.shape[0]:,}")
    print(f"Features      : {X.shape[1]}")
    print(f"Metadata cols : {len(meta.columns)}")
    print(f"NaN / Inf     : {nan_count} / {inf_count}")
    counts = {int(k): int(v) for k, v in zip(*np.unique(y, return_counts=True))}
    print(f"Labels (0=Legitimate, 1=Phishing): {counts}")
    return X, y


def main():
    data_dir = os.path.join(BASE_DIR, "data", "raw", "phishing_emails")
    X, y = load_email_dataset(data_dir)

    # Stratified 80/20 split (prevent data leakage)
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )
    print(f"\nTrain samples: {len(X_train):,} | Test samples: {len(X_test):,}")

    # Train RandomForestClassifier (matches the dataset notebook benchmark)
    eval_clf = RandomForestClassifier(
        n_estimators=100,
        random_state=42,
        n_jobs=-1,
    )
    eval_clf.fit(X_train, y_train)
    y_pred = eval_clf.predict(X_test)

    acc = accuracy_score(y_test, y_pred)
    prec = precision_score(y_test, y_pred, zero_division=0)
    rec = recall_score(y_test, y_pred, zero_division=0)
    f1 = f1_score(y_test, y_pred, zero_division=0)
    cm = confusion_matrix(y_test, y_pred)

    print("\n=== Email Model Evaluation on Held-Out Test Set ===")
    print(f"Accuracy  : {acc:.4f}")
    print(f"Precision : {prec:.4f}")
    print(f"Recall    : {rec:.4f}")
    print(f"F1-Score  : {f1:.4f}")
    print("Confusion Matrix (rows=actual [0,1], cols=pred [0,1]):")
    print(cm)
    print("\nDetailed Classification Report:")
    print(
        classification_report(
            y_test,
            y_pred,
            target_names=["Legitimate (0)", "Phishing (1)"],
            zero_division=0,
        )
    )

    # Refit on full 181,907 dataset for production model
    final_clf = RandomForestClassifier(
        n_estimators=100,
        random_state=42,
        n_jobs=-1,
    )
    final_clf.fit(X, y)

    out_dir = os.path.join(BASE_DIR, "models")
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, "email_clf.joblib")
    joblib.dump(final_clf, out_path, compress=3)
    print(f"Saved email classifier to {out_path}")


if __name__ == "__main__":
    main()
