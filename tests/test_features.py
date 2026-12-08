"""core/features.py builds the same four MAIN features as the notebook's column-wise code."""

from __future__ import annotations

import numpy as np
import pandas as pd
import pytest

from train_export import MAIN, build_features
from walletguard.core.features import MAIN as CORE_MAIN
from walletguard.core.features import build_main_features


def notebook_frame() -> pd.DataFrame:
    """A few PaySim-like rows, deliberately out of step order and with repeat receivers."""
    rows = [
        (30, "TRANSFER", 181.0, "C2"), (1, "CASH_OUT", 5000.5, "C1"), (1, "TRANSFER", 12.0, "C1"),
        (25, "CASH_OUT", 999999.99, "C1"), (1, "PAYMENT", 3.0, "M9"), (47, "TRANSFER", 0.01, "C2"),
        (25, "CASH_OUT", 70.0, "C3"),
    ]
    frame = pd.DataFrame(rows, columns=["step", "type", "amount", "nameDest"])
    frame["step"] = frame["step"].astype("int16")
    frame["type"] = frame["type"].astype("category")
    frame["nameDest"] = frame["nameDest"].astype("string")
    for col in ("oldbalanceOrg", "newbalanceOrig", "oldbalanceDest", "newbalanceDest"):
        frame[col] = 100.0
    frame["isFraud"] = np.int8(0)
    return frame


def test_feature_list_is_shared_with_training() -> None:
    assert MAIN is CORE_MAIN
    assert CORE_MAIN == ["is_transfer", "log_amount", "hour_of_day", "log_receiver_history"]


def test_single_transfer_matches_notebook_columns() -> None:
    data = build_features(notebook_frame())
    history = data.groupby("nameDest").cumcount()  # the count the API caller supplies
    for i, row in data.iterrows():
        f = build_main_features(str(row["type"]), float(row["amount"]), int(row["step"]), int(history[i]))
        assert f.is_transfer == row["is_transfer"]
        assert f.log_amount == row["log_amount"]
        assert f.hour_of_day == row["hour_of_day"]
        assert f.log_receiver_history == row["log_receiver_history"]


def test_frame_matches_training_layout() -> None:
    data = build_features(notebook_frame())
    one = build_main_features("TRANSFER", 181.0, 30, 0).to_frame()
    assert list(one.columns) == MAIN
    assert one.dtypes.tolist() == data[MAIN].dtypes.tolist()


def test_values_follow_the_formulas() -> None:
    f = build_main_features("CASH_OUT", 1000.0, 23, 4)
    assert (f.is_transfer, f.hour_of_day) == (0, 23)
    assert f.log_amount == pytest.approx(np.log1p(1000.0))
    assert f.log_receiver_history == pytest.approx(np.log1p(4))
    assert build_main_features("TRANSFER", 1.0, 0, 0).log_receiver_history == 0.0


@pytest.mark.parametrize(
    ("kind", "amount", "history"), [("PAYMENT", 1.0, 0), ("TRANSFER", 0.0, 0), ("TRANSFER", 1.0, -1)]
)
def test_rejects_inputs_the_notebook_never_scores(kind: str, amount: float, history: int) -> None:
    with pytest.raises(ValueError):
        build_main_features(kind, amount, 1, history)
