"""
SMS / WhatsApp Scam Detection Training Script for HACKSPRINT.
Combines:
  1. UCI SMS Spam Collection (`data/raw/sms_whatsapp/SMSSpamCollection`)
  2. Synthetic WhatsApp-style dataset (`data/raw/sms_whatsapp/whatsapp_synthetic.csv`)

Compares Multinomial Naive Bayes and Logistic Regression on TF-IDF features,
selects the best model by held-out F1-score, and saves the complete pipeline
as `models/message_clf.joblib`.

Does NOT modify `train.py` (URL) or `train_email.py` (Email).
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
from sklearn.naive_bayes import MultinomialNB
from sklearn.pipeline import Pipeline

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from app.services.message_features import (  # noqa: E402
    MessageTextNormalizer,
    normalize_message_text,
)


def load_sms_and_whatsapp_datasets(data_dir: str) -> pd.DataFrame:
    sms_path = os.path.join(data_dir, "SMSSpamCollection")
    wa_path = os.path.join(data_dir, "whatsapp_synthetic.csv")

    if not os.path.exists(sms_path):
        raise FileNotFoundError(f"UCI SMS Spam Collection not found at: {sms_path}")
    if not os.path.exists(wa_path):
        raise FileNotFoundError(f"Synthetic WhatsApp dataset not found at: {wa_path}")

    # 1. Load UCI SMSSpamCollection (tab-separated: ham/spam \t message)
    sms_df = pd.read_csv(
        sms_path,
        sep="\t",
        header=None,
        names=["raw_label", "text"],
        quoting=3,
        encoding="utf-8",
    )
    sms_raw_count = len(sms_df)
    sms_df = sms_df.dropna(subset=["raw_label", "text"]).copy()
    sms_df["label"] = sms_df["raw_label"].str.strip().str.lower().map({"ham": 0, "spam": 1})
    sms_df = sms_df.dropna(subset=["label"]).copy()
    sms_df["label"] = sms_df["label"].astype(int)
    sms_df["source"] = "uci_sms"

    # 2. Load synthetic WhatsApp dataset
    wa_df = pd.read_csv(wa_path, encoding="utf-8")
    wa_raw_count = len(wa_df)
    assert {"label", "text"}.issubset(wa_df.columns), "whatsapp_synthetic.csv must have label & text"
    wa_df = wa_df.dropna(subset=["label", "text"]).copy()
    wa_df["label"] = pd.to_numeric(wa_df["label"], errors="coerce")
    wa_df = wa_df[wa_df["label"].isin([0, 1])].copy()
    wa_df["label"] = wa_df["label"].astype(int)
    wa_df["source"] = "whatsapp_synthetic"

    combined = pd.concat(
        [sms_df[["text", "label", "source"]], wa_df[["text", "label", "source"]]],
        ignore_index=True,
    )
    combined["text"] = combined["text"].astype(str).str.strip()
    combined = combined[combined["text"].str.len() > 0].copy()
    combined["norm_text"] = combined["text"].map(normalize_message_text)
    combined = combined[combined["norm_text"].str.len() > 0].copy()

    before_dedup = len(combined)
    combined = combined.drop_duplicates(subset=["norm_text"]).reset_index(drop=True)
    after_dedup = len(combined)

    print("=== SMS + WhatsApp Dataset Summary ===")
    print(f"UCI SMS raw rows          : {sms_raw_count}")
    print(f"WhatsApp synthetic rows   : {wa_raw_count}")
    print(f"Combined before dedup     : {before_dedup}")
    print(f"Exact duplicates removed  : {before_dedup - after_dedup}")
    print(f"Total clean rows used     : {after_dedup}")
    print("Class distribution (0=Safe, 1=Suspicious):")
    print(combined["label"].value_counts().to_dict())
    return combined


def build_candidate_pipeline(clf) -> Pipeline:
    return Pipeline([
        ("normalize", MessageTextNormalizer()),
        (
            "tfidf",
            TfidfVectorizer(
                ngram_range=(1, 2),
                max_features=20000,
                sublinear_tf=True,
            ),
        ),
        ("clf", clf),
    ])


def evaluate_model(name: str, pipe: Pipeline, X_train, y_train, X_test, y_test):
    pipe.fit(X_train, y_train)
    preds = pipe.predict(X_test)
    acc = accuracy_score(y_test, preds)
    prec = precision_score(y_test, preds, zero_division=0)
    rec = recall_score(y_test, preds, zero_division=0)
    f1 = f1_score(y_test, preds, zero_division=0)
    cm = confusion_matrix(y_test, preds)

    print(f"\n--- {name} ---")
    print(f"Accuracy  : {acc:.4f}")
    print(f"Precision : {prec:.4f}")
    print(f"Recall    : {rec:.4f}")
    print(f"F1-Score  : {f1:.4f}")
    print("Confusion Matrix (rows=actual [0,1], cols=pred [0,1]):")
    print(cm)
    print(classification_report(y_test, preds, target_names=["Safe (0)", "Suspicious (1)"], zero_division=0))
    return f1


def main():
    data_dir = os.path.join(BASE_DIR, "data", "raw", "sms_whatsapp")
    df = load_sms_and_whatsapp_datasets(data_dir)

    X = df["text"].tolist()
    y = df["label"].tolist()

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )
    print(f"\nTrain samples: {len(X_train)} | Test samples: {len(X_test)}")

    nb_pipe = build_candidate_pipeline(MultinomialNB(alpha=0.3))
    lr_pipe = build_candidate_pipeline(
        LogisticRegression(max_iter=1000, C=4.0, class_weight="balanced")
    )

    nb_f1 = evaluate_model("Multinomial Naive Bayes", nb_pipe, X_train, y_train, X_test, y_test)
    lr_f1 = evaluate_model("Logistic Regression", lr_pipe, X_train, y_train, X_test, y_test)

    if lr_f1 >= nb_f1:
        best_name = "Logistic Regression"
        final_pipe = build_candidate_pipeline(
            LogisticRegression(max_iter=1000, C=4.0, class_weight="balanced")
        )
    else:
        best_name = "Multinomial Naive Bayes"
        final_pipe = build_candidate_pipeline(MultinomialNB(alpha=0.3))

    print(f"\nSelected Best Model: {best_name} (NB F1={nb_f1:.4f}, LR F1={lr_f1:.4f})")

    # Refit selected pipeline on full cleaned dataset
    final_pipe.fit(X, y)

    out_dir = os.path.join(BASE_DIR, "models")
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, "message_clf.joblib")
    joblib.dump(final_pipe, out_path)
    print(f"Saved message classifier to {out_path}")


if __name__ == "__main__":
    main()
