"""Headline numbers for the dashboard, read straight from metrics.json and simulation.json."""

from __future__ import annotations

from typing import Any

from walletguard.services.artifacts import Artifacts

EVAL_THRESHOLD = "0.8"  # the research operating point; a key of metrics.json["models"][model]
MODEL_KEYS = ("random_forest", "logistic_regression")
MODEL_FIELDS = ("precision", "recall", "f1", "roc_auc", "pr_auc", "fraud_caught", "genuine_held",
                "transfers_flagged")
RULE_FIELDS = ("transfers_held", "fraud_caught", "fraud_caught_pct", "fraud_value_stopped_pct",
               "genuine_held", "false_hold_rate", "share_of_holds_fraud")


def build_overview(artifacts: Artifacts, live_chain: dict[str, Any]) -> dict[str, Any]:
    metrics, sim = artifacts.metrics, artifacts.simulation
    profile = metrics["data_profile"]
    return {
        "dataset": {
            "transfer_cash_out_rows": profile["transfer_cash_out_rows"],
            "cut_step": profile["cut_step"],
            "train": profile["train"],
            "test": profile["test"],
        },
        "threshold": float(EVAL_THRESHOLD),
        "threshold_convention": metrics["threshold_convention"],
        "models": {key: {f: metrics["models"][key][EVAL_THRESHOLD][f] for f in MODEL_FIELDS} for key in MODEL_KEYS},
        "contract": {
            "risk_threshold": sim["risk_threshold"],
            "registry_min_risk": sim["registry_min_risk"],
            "setups": {key: {"label": s["label"], **{f: s[f] for f in RULE_FIELDS}}
                       for key, s in sim["setups"].items()},
        },
        "registry_after_simulation": sim["registry"],
        "live_chain": live_chain,
    }
