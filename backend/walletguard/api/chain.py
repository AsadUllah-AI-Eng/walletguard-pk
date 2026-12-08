"""The shared fraud registry: read, append (flag / hold alert / delist), validate, demo, reset."""

from __future__ import annotations

import re
from typing import Annotated, Any

from fastapi import APIRouter, Query

from walletguard.api.deps import ServicesDep
from walletguard.api.schemas import (
    HASH_PATTERN,
    AccountTrail,
    BlocksPage,
    BlockOut,
    BlockWriteResponse,
    ChainSummary,
    DelistRequest,
    FlagRequest,
    HoldAlertRequest,
    ResetRequest,
    TamperDemoRequest,
    TamperDemoResponse,
    ValidationResponse,
)
from walletguard.core.registry import hash_account
from walletguard.services.chain_store import block_to_dict

router = APIRouter(prefix="/api/chain", tags=["chain"])

MAX_PAGE = 100


def to_account_hash(receiver_id_or_hash: str) -> str:
    """A 64-hex string is taken as an existing hash; anything else is a raw ID and is hashed."""
    value = receiver_id_or_hash.strip()
    return value if re.fullmatch(HASH_PATTERN, value) else hash_account(value)


@router.get("/summary", response_model=ChainSummary)
def summary(services: ServicesDep) -> dict[str, Any]:
    return services.chain.summary()


@router.get("/validate", response_model=ValidationResponse)
def validate(services: ServicesDep) -> dict[str, Any]:
    return services.chain.validate()


@router.get("/blocks", response_model=BlocksPage)
def blocks(
    services: ServicesDep,
    offset: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=MAX_PAGE)] = 20,
) -> dict[str, Any]:
    """Newest block first."""
    return services.chain.blocks(offset, limit)


@router.get("/blocks/{index}", response_model=BlockOut)
def block(index: int, services: ServicesDep) -> dict[str, Any]:
    return services.chain.block(index)


@router.get("/account/{receiver_id_or_hash}", response_model=AccountTrail)
def account(receiver_id_or_hash: str, services: ServicesDep) -> dict[str, Any]:
    """Audit trail of one account: every record about it, in block order."""
    return services.chain.account(to_account_hash(receiver_id_or_hash))


@router.post("/flag", response_model=BlockWriteResponse, status_code=201)
def flag(body: FlagRequest, services: ServicesDep) -> dict[str, Any]:
    account_hash = hash_account(body.receiver_id)
    new_block = services.chain.flag(account_hash, body.source)
    return {"block": block_to_dict(new_block), "account_hash": account_hash,
            "in_registry": services.chain.is_flagged(account_hash)}


@router.post("/hold-alert", response_model=BlockWriteResponse, status_code=201)
def hold_alert(body: HoldAlertRequest, services: ServicesDep) -> dict[str, Any]:
    new_block = services.chain.hold_alert(body.record_step, body.risk, body.reason, body.amount)
    return {"block": block_to_dict(new_block)}


@router.post("/delist", response_model=BlockWriteResponse, status_code=201)
def delist(body: DelistRequest, services: ServicesDep) -> dict[str, Any]:
    account_hash = body.receiver_hash if body.receiver_hash is not None else hash_account(str(body.receiver_id))
    new_block = services.chain.delist(account_hash, body.reason, body.approved_by)
    return {"block": block_to_dict(new_block), "account_hash": account_hash,
            "in_registry": services.chain.is_flagged(account_hash)}


@router.post("/tamper-demo", response_model=TamperDemoResponse)
def tamper_demo(services: ServicesDep, body: TamperDemoRequest | None = None) -> dict[str, Any]:
    """Edit a deep copy of the chain and show the validation catch it. The live chain never changes."""
    request = body or TamperDemoRequest()
    return services.chain.tamper_demo(request.block_index, request.action)


@router.post("/reset", response_model=ChainSummary)
def reset(body: ResetRequest, services: ServicesDep) -> dict[str, Any]:
    """Restore the notebook's end-of-simulation chain (artifacts/chain_snapshot.json.gz)."""
    return services.chain.reset()
