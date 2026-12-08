"""The four MAIN features for one transfer, exactly as notebook v5 builds them (cell 17).

The notebook computes them column-wise over the stable-sorted data; here the caller supplies the
receiver's history (how many transfers it received before this one, i.e. `groupby.cumcount()`), and
the same formulas are applied to a single row. Column order and dtypes match the training frame, so
the fitted models see exactly what they were trained on.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

import numpy as np
import pandas as pd

MAIN = ["is_transfer", "log_amount", "hour_of_day", "log_receiver_history"]
TRANSFER_TYPES = ("TRANSFER", "CASH_OUT")
TransferType = Literal["TRANSFER", "CASH_OUT"]


@dataclass(frozen=True)
class MainFeatures:
    is_transfer: int
    log_amount: float
    hour_of_day: int
    log_receiver_history: float

    def to_frame(self) -> pd.DataFrame:
        """One-row frame with the training dtypes (int8 flags/hour, float64 logs)."""
        return pd.DataFrame({
            "is_transfer": np.array([self.is_transfer], dtype="int8"),
            "log_amount": np.array([self.log_amount], dtype="float64"),
            "hour_of_day": np.array([self.hour_of_day], dtype="int8"),
            "log_receiver_history": np.array([self.log_receiver_history], dtype="float64"),
        })[MAIN]


def build_main_features(
    transfer_type: str, amount: float, hour: int, receiver_history: int
) -> MainFeatures:
    """`hour` may be a PaySim step: `% 24` turns a step into the hour of day, as in the notebook."""
    if transfer_type not in TRANSFER_TYPES:
        raise ValueError(f"type must be one of {TRANSFER_TYPES}, got {transfer_type!r}")
    if not amount > 0:
        raise ValueError("amount must be > 0 (the notebook drops zero-amount rows)")
    if receiver_history < 0:
        raise ValueError("receiver_history must be >= 0")
    return MainFeatures(
        is_transfer=1 if transfer_type == "TRANSFER" else 0,
        log_amount=float(np.log1p(amount)),
        hour_of_day=int(hour) % 24,
        log_receiver_history=float(np.log1p(receiver_history)),
    )
