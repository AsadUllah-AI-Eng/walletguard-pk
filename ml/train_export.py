"""Train the notebook v5 models on PaySim and export every artifact the app needs.

Ported from notebooks/MGT16503_Project_70202130_Code_v5.ipynb (cells 4-28). The cleaning, features,
time split, sampling and models must match the notebook exactly; see CLAUDE.md sections 1 and 4.
Run ml/simulate.py next: it builds the registry and writes test_scores.parquet and simulation.json.

Usage:
    python ml/train_export.py [--data data/PS_...log.csv] [--out artifacts/]
"""

from __future__ import annotations

import argparse
import datetime
import json
import platform
import sys
import time
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    confusion_matrix,
    f1_score,
    precision_recall_curve,
    precision_score,
    recall_score,
    roc_auc_score,
    roc_curve,
)
from sklearn.pipeline import Pipeline, make_pipeline
from sklearn.preprocessing import StandardScaler

from registry import hash_account

SEED = 42
GENUINE_SAMPLE_FRAC = 0.30
THRESHOLDS = (0.5, 0.8)
CURVE_POINTS = 300
DEFAULT_DATA = Path("data/PS_20174392719_1491204439457_log.csv")
DEFAULT_OUT = Path("artifacts")
WORKING_SCORES = "test_scores_full.parquet"  # in <out>/work/, git-ignored; read by ml/simulate.py

# Compact dtypes as in the notebook (cell 4).
DTYPES = {
    "step": "int16", "type": "category", "amount": "float64",
    "nameOrig": "string", "oldbalanceOrg": "float64", "newbalanceOrig": "float64",
    "nameDest": "string", "oldbalanceDest": "float64", "newbalanceDest": "float64",
    "isFraud": "int8", "isFlaggedFraud": "int8",
}

MAIN = ["is_transfer", "log_amount", "hour_of_day", "log_receiver_history"]
SENDER = MAIN + ["log_old_balance", "amount_to_balance", "drains_account", "zero_old_balance"]
LEAKY = SENDER + ["newbalanceOrig", "oldbalanceDest", "newbalanceDest"]
TARGET = "isFraud"

MODEL_NAMES = {"random_forest": "Random Forest", "logistic_regression": "Logistic Regression"}

Json = dict[str, Any]


# ---------------------------------------------------------------- data (cells 4, 7, 17)

def load_paysim(path: Path) -> pd.DataFrame:
    return pd.read_csv(path, dtype=DTYPES)


def clean(df: pd.DataFrame) -> pd.DataFrame:
    """Cell 7: drop full duplicates (if any) and zero-amount rows, which move no money."""
    if int(df.duplicated().sum()):
        df = df.drop_duplicates()
    return df[df["amount"] > 0]


def build_features(df: pd.DataFrame) -> pd.DataFrame:
    """Cell 17: TRANSFER/CASH_OUT only, stable sort by step, then all feature tiers."""
    data = df[df.type.isin(["TRANSFER", "CASH_OUT"])].copy()
    # Stable sort keeps file order within an hour; receiver history depends on it.
    data = data.sort_values("step", kind="stable").reset_index(drop=True)

    data["is_transfer"] = (data["type"] == "TRANSFER").astype("int8")
    data["log_amount"] = np.log1p(data["amount"])
    data["hour_of_day"] = (data["step"] % 24).astype("int8")
    # Transfers this receiver got BEFORE the current one: only past information is used.
    data["log_receiver_history"] = np.log1p(data.groupby("nameDest").cumcount())

    # Sender-balance features: upper-bound tier only, never in the main model.
    data["log_old_balance"] = np.log1p(data["oldbalanceOrg"])
    data["amount_to_balance"] = data["amount"] / (data["oldbalanceOrg"] + 1.0)
    data["drains_account"] = (
        (data["amount"] >= data["oldbalanceOrg"]) & (data["oldbalanceOrg"] > 0)
    ).astype("int8")
    data["zero_old_balance"] = (data["oldbalanceOrg"] == 0).astype("int8")
    return data


def time_split(data: pd.DataFrame) -> tuple[pd.DataFrame, pd.DataFrame, int]:
    """Cell 17: earlier ~70% of hours train, later hours test (never sampled)."""
    cut_step = int(data["step"].quantile(0.70))
    train = data[data.step <= cut_step]
    test = data[data.step > cut_step].copy()
    return train, test, cut_step


def training_sample(train: pd.DataFrame) -> pd.DataFrame:
    """Cell 17: all fraud + 30% of genuine, then shuffled; both with seed 42."""
    train_fit = pd.concat([
        train[train[TARGET] == 1],
        train[train[TARGET] == 0].sample(frac=GENUINE_SAMPLE_FRAC, random_state=SEED),
    ])
    return train_fit.sample(frac=1.0, random_state=SEED)


# ---------------------------------------------------------------- models (cell 19)

def make_lr() -> Pipeline:
    return make_pipeline(
        StandardScaler(),
        LogisticRegression(class_weight="balanced", max_iter=2000, random_state=SEED),
    )


def make_rf() -> RandomForestClassifier:
    return RandomForestClassifier(
        n_estimators=150, min_samples_leaf=5, class_weight="balanced_subsample",
        n_jobs=-1, random_state=SEED,
    )


# ---------------------------------------------------------------- evaluation (cells 21-28)

def evaluate(y_true: pd.Series | np.ndarray, proba: np.ndarray, threshold: float) -> Json:
    """Notebook evaluate(): a transfer is flagged when proba >= threshold."""
    pred = (proba >= threshold).astype(int)
    tn, fp, fn, tp = (int(v) for v in confusion_matrix(y_true, pred, labels=[0, 1]).ravel())
    return {
        "threshold": threshold,
        "accuracy": float(accuracy_score(y_true, pred)),
        "precision": float(precision_score(y_true, pred, zero_division=0)),
        "recall": float(recall_score(y_true, pred, zero_division=0)),
        "f1": float(f1_score(y_true, pred, zero_division=0)),
        "roc_auc": float(roc_auc_score(y_true, proba)),
        "pr_auc": float(average_precision_score(y_true, proba)),
        "confusion_matrix": {"tn": tn, "fp": fp, "fn": fn, "tp": tp},
        "transfers_flagged": tp + fp,
        "fraud_caught": tp,
        "genuine_held": fp,
    }


def fit_check(models: dict[str, Any], train: pd.DataFrame, test: pd.DataFrame) -> list[Json]:
    """Cell 25: training period vs unseen test period at 0.8 (over-fitting check)."""
    rows = []
    for key, model in models.items():
        for period, frame in [("train_period", train), ("test_period", test)]:
            proba = model.predict_proba(frame[MAIN])[:, 1]
            rows.append({"model": key, "period": period, **evaluate(frame[TARGET], proba, 0.8)})
    return rows


def stability_check(rf: RandomForestClassifier, test: pd.DataFrame) -> list[Json]:
    """Cell 25: Random Forest on the two halves of the test period (split at the median step)."""
    mid = test["step"].median()
    rows = []
    for half, frame in [("first_half", test[test.step <= mid]), ("second_half", test[test.step > mid])]:
        proba = rf.predict_proba(frame[MAIN])[:, 1]
        rows.append({
            "model": "random_forest", "half": half,
            "steps": [int(frame.step.min()), int(frame.step.max())],
            "rows": int(len(frame)), "fraud_share": float(frame[TARGET].mean()),
            **evaluate(frame[TARGET], proba, 0.8),
        })
    return rows


def feature_tiers(
    train_fit: pd.DataFrame, test: pd.DataFrame, main_proba: dict[str, np.ndarray]
) -> list[Json]:
    """Cell 28: both models at 0.8 for the four feature sets; the main tier reuses the main models."""
    tiers = {
        "main_without_receiver_history": [f for f in MAIN if f != "log_receiver_history"],
        "main": MAIN,
        "sender_balance": SENDER,
        "leaky": LEAKY,
    }
    makers = {"logistic_regression": make_lr, "random_forest": make_rf}
    rows = []
    for tier, feats in tiers.items():
        for key, maker in makers.items():
            if tier == "main":
                proba = main_proba[key]
            else:
                proba = maker().fit(train_fit[feats], train_fit[TARGET]).predict_proba(test[feats])[:, 1]
            rows.append({"feature_set": tier, "features": feats, "model": key,
                         **evaluate(test[TARGET], proba, 0.8)})
            print(f"  feature tier {tier:<32} {MODEL_NAMES[key]:<20} done")
    return rows


def downsample(points: np.ndarray, n: int = CURVE_POINTS) -> np.ndarray:
    """Evenly spaced indices, always keeping the first and last point, for a light chart."""
    if len(points) <= n:
        return np.arange(len(points))
    return np.unique(np.linspace(0, len(points) - 1, n).round().astype(int))


def curves(y_test: pd.Series, main_proba: dict[str, np.ndarray]) -> Json:
    out: Json = {}
    for key, proba in main_proba.items():
        fpr, tpr, _ = roc_curve(y_test, proba)
        precision, recall, _ = precision_recall_curve(y_test, proba)
        r_idx, p_idx = downsample(fpr), downsample(recall)
        out[key] = {
            "roc": {"fpr": fpr[r_idx].tolist(), "tpr": tpr[r_idx].tolist(),
                    "auc": float(roc_auc_score(y_test, proba))},
            "pr": {"recall": recall[p_idx].tolist(), "precision": precision[p_idx].tolist(),
                   "average_precision": float(average_precision_score(y_test, proba))},
        }
    out["baseline_fraud_rate"] = float(y_test.mean())
    return out


# ---------------------------------------------------------------- data profile (cells 7, 10, 13, 17)

def data_profile(
    raw_rows: int, df: pd.DataFrame, data: pd.DataFrame, train: pd.DataFrame,
    train_fit: pd.DataFrame, test: pd.DataFrame, cut_step: int,
) -> Json:
    by_type = (df.groupby("type", observed=True)
                 .agg(transactions=("isFraud", "size"), fraud=("isFraud", "sum"))
                 .sort_values("transactions", ascending=False))
    # Cell 13: transfers that move exactly the sender's whole balance ("simulator signature").
    s = df[df.type.isin(["TRANSFER", "CASH_OUT"])]
    exact = np.isclose(s["amount"], s["oldbalanceOrg"]) & (s["oldbalanceOrg"] > 0)
    sig_counts = exact.groupby(s["isFraud"]).sum()
    sig_totals = s.groupby("isFraud").size()
    return {
        "raw_rows": raw_rows,
        "rows_removed_by_cleaning": raw_rows - len(df),
        "rows_after_cleaning": len(df),
        "fraud_after_cleaning": int(df.isFraud.sum()),
        "fraud_rate_after_cleaning": float(df.isFraud.mean()),
        "by_type": [
            {"type": str(t), "transactions": int(r.transactions), "fraud": int(r.fraud),
             "fraud_rate": float(r.fraud / r.transactions)}
            for t, r in by_type.iterrows()
        ],
        "transfer_cash_out_rows": len(data),
        "cut_step": cut_step,
        "train": {"steps": [int(train.step.min()), cut_step], "rows": len(train),
                  "fraud": int(train[TARGET].sum())},
        "train_sample": {"rows": len(train_fit), "fraud": int(train_fit[TARGET].sum()),
                         "fraud_share": float(train_fit[TARGET].mean()),
                         "genuine_sample_frac": GENUINE_SAMPLE_FRAC},
        "test": {"steps": [cut_step + 1, int(data.step.max())], "rows": len(test),
                 "fraud": int(test[TARGET].sum()), "fraud_rate": float(test[TARGET].mean())},
        "simulator_signature": {
            label: {"transactions": int(sig_totals[k]), "whole_balance_moved": int(sig_counts[k]),
                    "share": float(sig_counts[k] / sig_totals[k])}
            for k, label in [(0, "genuine"), (1, "fraud")]
        },
    }


# ---------------------------------------------------------------- export

def write_json(path: Path, payload: Any) -> None:
    path.write_text(json.dumps(payload, indent=2), encoding="utf-8")


def export_working_scores(test: pd.DataFrame, main_proba: dict[str, np.ndarray], out: Path) -> Path:
    """Full-precision test scores for ml/simulate.py, one row per test transfer in notebook order.

    The simulation needs each receiver (as a salted hash, never the raw ID) to rebuild the registry,
    but the app does not, so this goes to the git-ignored work/ folder. simulate.py writes the
    compact, committed test_scores.parquet from it.
    """
    work = out / "work"
    work.mkdir(parents=True, exist_ok=True)
    path = work / WORKING_SCORES
    scores = pd.DataFrame({
        "step": test["step"].to_numpy(),
        "type": test["type"].astype(str).to_numpy(),
        "amount": test["amount"].to_numpy(),
        "receiver_hash": test["nameDest"].map(hash_account).to_numpy(),
        "is_fraud": test[TARGET].to_numpy(),
        # float64 keeps the exact scores the > 0.8 / > 0.5 contract comparisons need.
        "risk_rf": main_proba["random_forest"],
        "risk_lr": main_proba["logistic_regression"],
    })
    scores.to_parquet(path, index=False, compression="zstd")
    return path


def export_registry_seed(train: pd.DataFrame, out: Path) -> int:
    """Cell 32: confirmed training-period fraud receivers, deduplicated in data order, hashed."""
    receivers = train.loc[train[TARGET] == 1, "nameDest"].drop_duplicates()
    hashes = [hash_account(a) for a in receivers]
    write_json(out / "registry_seed.json", {
        "source": "confirmed_fraud_training_period",
        "records_per_block": 500,
        "account_hashes": hashes,
    })
    return len(hashes)


def versions() -> Json:
    return {
        "python": platform.python_version(),
        "scikit_learn": sklearn.__version__,
        "numpy": np.__version__,
        "pandas": pd.__version__,
        "joblib": joblib.__version__,
        "platform": platform.platform(),
        "run_date": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
    }


def print_summary(metrics: Json, sizes: dict[str, int], seconds: float) -> None:
    print("\nTest period, main feature set (flag when risk >= threshold)")
    print(f"{'Model':<20}{'Thr':>5}{'Prec':>8}{'Recall':>8}{'F1':>8}{'ROC-AUC':>9}{'PR-AUC':>8}{'Genuine held':>14}")
    for key, name in MODEL_NAMES.items():
        for thr in THRESHOLDS:
            m = metrics["models"][key][str(thr)]
            print(f"{name:<20}{thr:>5}{m['precision']:>8.4f}{m['recall']:>8.4f}{m['f1']:>8.4f}"
                  f"{m['roc_auc']:>9.4f}{m['pr_auc']:>8.4f}{m['genuine_held']:>14,}")
    t = metrics["data_profile"]["test"]
    print(f"\nTest period: {t['rows']:,} transfers, {t['fraud']:,} fraud (steps {t['steps'][0]}-{t['steps'][1]})")
    print("\nArtifacts:")
    for name, size in sizes.items():
        print(f"  {name:<36}{size / 1_048_576:>8.2f} MB")
    print(f"\nTotal run time: {seconds:.0f} s")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--data", type=Path, default=DEFAULT_DATA)
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    args = parser.parse_args()
    if not args.data.exists():
        sys.exit(f"PaySim CSV not found: {args.data}. Download ealaxi/paysim1 from Kaggle into data/.")
    args.out.mkdir(parents=True, exist_ok=True)
    t_start = time.time()

    t0 = time.time()
    raw = load_paysim(args.data)
    raw_rows = len(raw)
    df = clean(raw)
    del raw
    data = build_features(df)
    train, test, cut_step = time_split(data)
    train_fit = training_sample(train)
    print(f"Data ready in {time.time() - t0:.0f} s: {len(data):,} TRANSFER/CASH_OUT rows, cut step {cut_step}")

    t0 = time.time()
    lr = make_lr().fit(train_fit[MAIN], train_fit[TARGET])
    print(f"Logistic Regression trained in {time.time() - t0:.0f} s")
    t0 = time.time()
    rf = make_rf().fit(train_fit[MAIN], train_fit[TARGET])
    print(f"Random Forest trained in {time.time() - t0:.0f} s")
    models = {"random_forest": rf, "logistic_regression": lr}
    main_proba = {key: m.predict_proba(test[MAIN])[:, 1] for key, m in models.items()}

    metrics: Json = {
        "threshold_convention": "flagged when probability >= threshold (notebook evaluate())",
        "features": MAIN,
        "data_profile": data_profile(raw_rows, df, data, train, train_fit, test, cut_step),
        "models": {key: {str(thr): evaluate(test[TARGET], main_proba[key], thr) for thr in THRESHOLDS}
                   for key in models},
        "rf_feature_importance": dict(sorted(
            zip(MAIN, (float(v) for v in rf.feature_importances_)), key=lambda kv: -kv[1])),
        "fit_check": fit_check(models, train, test),
        "stability_check": stability_check(rf, test),
    }

    t0 = time.time()
    tiers = feature_tiers(train_fit, test, main_proba)
    print(f"Feature tiers done in {time.time() - t0:.0f} s")

    joblib.dump(rf, args.out / "rf_model.joblib", compress=3)
    joblib.dump(lr, args.out / "lr_model.joblib", compress=3)
    write_json(args.out / "metrics.json", metrics)
    write_json(args.out / "curves.json", curves(test[TARGET], main_proba))
    write_json(args.out / "feature_tiers.json", {"threshold": 0.8, "tiers": tiers})
    export_working_scores(test, main_proba, args.out)
    export_registry_seed(train, args.out)
    write_json(args.out / "versions.json", versions())

    names = ["rf_model.joblib", "lr_model.joblib", "metrics.json", "curves.json", "feature_tiers.json",
             "registry_seed.json", "versions.json", f"work/{WORKING_SCORES}"]
    sizes = {n: (args.out / n).stat().st_size for n in names}
    print_summary(metrics, sizes, time.time() - t_start)


if __name__ == "__main__":
    main()
