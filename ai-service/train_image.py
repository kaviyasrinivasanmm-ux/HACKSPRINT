"""
Train an independent OCR Image-Text Scam Classification pipeline (TF-IDF + Classifier)
comparing Multinomial Naive Bayes and Logistic Regression.
Saves the best pipeline to models/image_clf.joblib.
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
sys.path.insert(0, BASE_DIR)

from app.services.message_features import MessageTextNormalizer  # noqa: E402

UCI_SMS_PATH = os.path.join(BASE_DIR, "data", "raw", "sms_whatsapp", "SMSSpamCollection")
WHATSAPP_SYNTH_PATH = os.path.join(BASE_DIR, "data", "raw", "sms_whatsapp", "whatsapp_synthetic.csv")
SCREENSHOT_SYNTH_PATH = os.path.join(BASE_DIR, "data", "raw", "image_ocr", "screenshot_synthetic.csv")
MODEL_OUT_PATH = os.path.join(BASE_DIR, "models", "image_clf.joblib")


def load_datasets() -> pd.DataFrame:
    frames = []

    if os.path.exists(UCI_SMS_PATH):
        sms_df = pd.read_csv(
            UCI_SMS_PATH,
            sep="\t",
            header=None,
            names=["raw_label", "text"],
            encoding="utf-8",
        )
        sms_df["label"] = sms_df["raw_label"].map({"ham": 0, "spam": 1})
        sms_df = sms_df[["label", "text"]].dropna()
        sms_df["source"] = "uci_sms"
        frames.append(sms_df)
        print(f"UCI SMS raw rows            : {len(sms_df)}")

    if os.path.exists(WHATSAPP_SYNTH_PATH):
        wa_df = pd.read_csv(WHATSAPP_SYNTH_PATH, encoding="utf-8")[["label", "text"]].dropna()
        wa_df["source"] = "whatsapp_synthetic"
        frames.append(wa_df)
        print(f"WhatsApp synthetic rows     : {len(wa_df)}")

    if not os.path.exists(SCREENSHOT_SYNTH_PATH):
        raise FileNotFoundError(f"Missing screenshot dataset: {SCREENSHOT_SYNTH_PATH}")
    sc_df = pd.read_csv(SCREENSHOT_SYNTH_PATH, encoding="utf-8")[["label", "text"]].dropna()
    sc_df["source"] = "screenshot_synthetic"
    frames.append(sc_df)
    print(f"Screenshot synthetic rows   : {len(sc_df)}")

    df = pd.concat(frames, ignore_index=True)
    df["label"] = df["label"].astype(int)
    df["text"] = df["text"].astype(str).str.strip()
    df = df[df["text"].str.len() > 0].copy()

    before = len(df)
    df["dedup_key"] = df["text"].str.lower().str.replace(r"\s+", " ", regex=True).str.strip()
    df = df.drop_duplicates(subset=["dedup_key"]).drop(columns=["dedup_key"]).reset_index(drop=True)
    print(f"Combined before dedup       : {before}")
    print(f"Exact duplicates removed    : {before - len(df)}")
    print(f"Total clean rows used       : {len(df)}")
    print(f"Class distribution (0=Safe, 1=Suspicious): {df['label'].value_counts().to_dict()}")
    return df


def evaluate_model(name: str, pipe: Pipeline, X_test, y_test):
    preds = pipe.predict(X_test)
    acc = accuracy_score(y_test, preds)
    prec = precision_score(y_test, preds, zero_division=0)
    rec = recall_score(y_test, preds, zero_division=0)
    f1 = f1_score(y_test, preds, zero_division=0)
    cm = confusion_matrix(y_test, preds)
    print(f"\n--- {name} ---")
    print(f"Accuracy : {acc:.4f}")
    print(f"Precision: {prec:.4f}")
    print(f"Recall   : {rec:.4f}")
    print(f"F1-Score : {f1:.4f}")
    print("Confusion Matrix [[TN, FP], [FN, TP]]:")
    print(cm)
    print(classification_report(y_test, preds, target_names=["Safe (0)", "Suspicious (1)"], digits=4))
    return {"name": name, "pipe": pipe, "f1": f1, "accuracy": acc, "recall": rec}


def main():
    df = load_datasets()
    X = df["text"].tolist()
    y = df["label"].values
    weights = df["source"].map(lambda s: 4.0 if s == "screenshot_synthetic" else 1.0).values

    X_train, X_test, y_train, y_test, w_train, _ = train_test_split(
        X, y, weights, test_size=0.20, random_state=42, stratify=y
    )
    print(f"\nTrain samples: {len(X_train)} | Test samples: {len(X_test)}")

    nb_pipe = Pipeline([
        ("norm", MessageTextNormalizer()),
        ("tfidf", TfidfVectorizer(ngram_range=(1, 2), min_df=2, max_df=0.95, sublinear_tf=True)),
        ("clf", MultinomialNB(alpha=0.5)),
    ])

    lr_pipe = Pipeline([
        ("norm", MessageTextNormalizer()),
        ("tfidf", TfidfVectorizer(ngram_range=(1, 2), min_df=2, max_df=0.95, sublinear_tf=True)),
        ("clf", LogisticRegression(max_iter=1000, class_weight="balanced", C=2.0, random_state=42)),
    ])

    nb_pipe.fit(X_train, y_train, clf__sample_weight=w_train)
    lr_pipe.fit(X_train, y_train, clf__sample_weight=w_train)

    nb_res = evaluate_model("Multinomial Naive Bayes", nb_pipe, X_test, y_test)
    lr_res = evaluate_model("Logistic Regression", lr_pipe, X_test, y_test)

    best = lr_res if lr_res["f1"] >= nb_res["f1"] else nb_res
    print(f"\nSelected Best Model: {best['name']} (NB F1={nb_res['f1']:.4f}, LR F1={lr_res['f1']:.4f})")

    os.makedirs(os.path.dirname(MODEL_OUT_PATH), exist_ok=True)
    joblib.dump(best["pipe"], MODEL_OUT_PATH)
    print(f"Saved model to: {MODEL_OUT_PATH}")


if __name__ == "__main__":
    main()
