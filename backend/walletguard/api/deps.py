"""FastAPI dependencies: hand each request the services built at start-up."""

from __future__ import annotations

from typing import Annotated

from fastapi import Depends, Request

from walletguard.services import Services


def get_services(request: Request) -> Services:
    return request.app.state.services  # type: ignore[no-any-return]  # set once in create_app()


ServicesDep = Annotated[Services, Depends(get_services)]
