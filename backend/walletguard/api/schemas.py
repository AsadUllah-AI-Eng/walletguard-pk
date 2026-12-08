"""Request and response models. Validation here mirrors what the notebook data can contain."""

from __future__ import annotations

from typing import Annotated, Any, Literal

from pydantic import BaseModel, ConfigDict, Field, FiniteFloat, StringConstraints, model_validator

from walletguard.core.contract import Action, Reason
from walletguard.core.features import TransferType

HASH_PATTERN = r"^[0-9a-f]{64}$"

AccountId = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=128)]
AccountHash = Annotated[str, StringConstraints(pattern=HASH_PATTERN)]
ShortText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
Probability = Annotated[FiniteFloat, Field(ge=0.0, le=1.0)]
PositiveAmount = Annotated[FiniteFloat, Field(gt=0.0)]
HourOfDay = Annotated[int, Field(ge=0, le=23)]
HoldReason = Literal["high_model_risk", "receiver_in_registry"]


class StrictModel(BaseModel):
    # Unknown fields are rejected so a misspelt field fails loudly instead of being ignored.
    model_config = ConfigDict(extra="forbid")


# ---------------------------------------------------------------- scoring

class ScoreRequest(StrictModel):
    type: TransferType
    amount: PositiveAmount = Field(description="Transfer amount; must be > 0 (as after notebook cleaning)")
    hour: HourOfDay = Field(description="Hour of day, 0-23 (PaySim step % 24)")
    receiver_id: AccountId = Field(description="Receiver account ID; hashed with the consortium salt, never stored")
    receiver_history: Annotated[int, Field(ge=0, le=1_000_000_000)] = Field(
        description="How many transfers this receiver got before this one"
    )

    model_config = ConfigDict(extra="forbid", json_schema_extra={"examples": [
        {"type": "TRANSFER", "amount": 181.0, "hour": 1, "receiver_id": "C553264065", "receiver_history": 0}
    ]})


class FeaturesOut(BaseModel):
    is_transfer: int
    log_amount: float
    hour_of_day: int
    log_receiver_history: float


class DecisionOut(BaseModel):
    decision: Action
    reason: Reason


class ThresholdsOut(BaseModel):
    risk_threshold: float
    registry_min_risk: float


class ScoreResponse(BaseModel):
    features: FeaturesOut
    risk_rf: float
    risk_lr: float
    receiver_hash: str
    in_registry: bool
    thresholds: ThresholdsOut
    approved: DecisionOut
    refined: DecisionOut
    explanation: str


# ---------------------------------------------------------------- chain writes

class FlagRequest(StrictModel):
    receiver_id: AccountId
    source: ShortText = "manual_review"


class HoldAlertRequest(StrictModel):
    step: Annotated[int, Field(ge=0)] | None = Field(None, description="PaySim step (hour since start)")
    hour: HourOfDay | None = Field(None, description="Hour of day; stored in the record's `step` field")
    risk: Probability
    reason: HoldReason
    amount: PositiveAmount

    @model_validator(mode="after")
    def exactly_one_time_field(self) -> HoldAlertRequest:
        if (self.step is None) == (self.hour is None):
            raise ValueError("give exactly one of `step` or `hour`")
        return self

    @property
    def record_step(self) -> int:
        return self.step if self.step is not None else int(self.hour)  # type: ignore[arg-type]


class DelistRequest(StrictModel):
    receiver_id: AccountId | None = None
    receiver_hash: AccountHash | None = None
    reason: ShortText
    approved_by: ShortText

    @model_validator(mode="after")
    def exactly_one_account(self) -> DelistRequest:
        if (self.receiver_id is None) == (self.receiver_hash is None):
            raise ValueError("give exactly one of `receiver_id` or `receiver_hash`")
        return self


class TamperDemoRequest(StrictModel):
    block_index: Annotated[int, Field(ge=0)] | None = Field(
        None, description="Block to tamper with (copy only). Default: first block with a flagged account."
    )
    action: Literal["delete", "change"] = "delete"


class ResetRequest(StrictModel):
    confirm: Literal[True] = Field(description="Must be true: every block added in the app is discarded")


# ---------------------------------------------------------------- chain reads

class BlockOut(BaseModel):
    index: int
    timestamp: str
    validator: str
    previous_hash: str
    hash: str
    records: list[dict[str, Any]]
    record_count: int


class BlockWriteResponse(BaseModel):
    block: BlockOut
    account_hash: str | None = None
    in_registry: bool | None = None


class ValidityOut(BaseModel):
    valid: bool
    message: str
    broken_block_index: int | None


class ChainSummary(ValidityOut):
    blocks: int
    flagged_accounts: int
    last_block_index: int
    last_hash: str
    last_validator: str
    last_timestamp: str


class ValidationResponse(ValidityOut):
    blocks: int
    flagged_accounts: int
    replay_matches: bool


class BlocksPage(BaseModel):
    total: int
    offset: int
    limit: int
    blocks: list[BlockOut]


class LiveChainState(ValidityOut):
    blocks: int


class TamperEvidence(BaseModel):
    stored_hash: str = Field(description="Hash stored in the tampered block (unchanged by the edit)")
    recomputed_hash: str = Field(description="SHA-256 of the block's contents after the edit")
    next_block_index: int | None
    next_block_previous_hash: str | None = Field(description="The next block's link; still the stored hash")


class TamperDemoResponse(BaseModel):
    block_index: int
    action: Literal["delete", "change"]
    record_index: int
    record_before: dict[str, Any]
    record_after: dict[str, Any] | None
    before: ValidityOut
    after: ValidityOut
    broken_block_index: int | None
    evidence: TamperEvidence
    live_chain: LiveChainState


class AccountEvent(BaseModel):
    block_index: int
    validator: str
    timestamp: str
    record: dict[str, Any]


class AccountTrail(BaseModel):
    account_hash: str
    in_registry: bool
    history: list[AccountEvent]


# ---------------------------------------------------------------- system

class ModelSeeds(BaseModel):
    """`random_state` read from the loaded models; None when a model is not loaded."""

    random_forest: int | None
    logistic_regression: int | None


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    app_version: str
    model_loaded: bool
    chain_valid: bool
    chain_blocks: int
    flagged_accounts: int
    versions: dict[str, Any]
    model_seeds: ModelSeeds


class SetupOutcome(BaseModel):
    label: str
    transfers_held: int
    fraud_caught: int
    fraud_caught_pct: float
    fraud_value_stopped_pct: float
    genuine_held: int
    false_hold_rate: float
    share_of_holds_fraud: float


class RulesLabResponse(BaseModel):
    risk_threshold: float
    registry_min_risk: float
    test_rows: int
    test_fraud: int
    setups: dict[str, SetupOutcome]
    note: str
