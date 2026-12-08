"""Admin endpoints for the MCP server: on/off switch and API keys.

Turning MCP on and creating a key need a fresh TOTP code (a key has full
content access). Turning it off and revoking a key only need the session.
"""
from __future__ import annotations

import uuid
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.config import settings
from app.database.core import get_db
from app.services import api_key_service
from app.services.auth_service import require_admin, require_admin_with_totp

router = APIRouter(prefix="/admin/mcp", tags=["mcp"])


class ApiKeyOut(BaseModel):
    model_config = {"from_attributes": True}
    id: uuid.UUID
    name: str
    prefix: str
    created_at: datetime
    last_used_at: datetime | None = None


class McpStatus(BaseModel):
    enabled: bool
    endpoint: str
    keys: list[ApiKeyOut]


class McpToggle(BaseModel):
    enabled: bool


class KeyCreate(BaseModel):
    name: str = Field(min_length=1, max_length=80)


class KeyCreated(ApiKeyOut):
    key: str  # shown once


def _status(db: Session) -> McpStatus:
    return McpStatus(
        enabled=api_key_service.is_enabled(db),
        endpoint=settings.public_api_url.rstrip("/") + "/mcp",
        keys=[ApiKeyOut.model_validate(k) for k in api_key_service.list_keys(db)],
    )


@router.get("", response_model=McpStatus)
def get_status(db: Session = Depends(get_db), _: str = Depends(require_admin)):
    return _status(db)


@router.put("/enabled", response_model=McpStatus)
def turn_off(body: McpToggle, db: Session = Depends(get_db), _: str = Depends(require_admin)):
    """Turning off needs only the session; turning on goes through /enable (TOTP)."""
    if body.enabled:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Use POST /admin/mcp/enable to turn MCP on")
    api_key_service.set_enabled(db, False)
    return _status(db)


@router.post("/enable", response_model=McpStatus)
def turn_on(db: Session = Depends(get_db), _: str = Depends(require_admin_with_totp)):
    api_key_service.set_enabled(db, True)
    return _status(db)


@router.post("/keys", response_model=KeyCreated, status_code=status.HTTP_201_CREATED)
def create_key(body: KeyCreate, db: Session = Depends(get_db), _: str = Depends(require_admin_with_totp)):
    row, key = api_key_service.create_key(db, body.name)
    return KeyCreated(**ApiKeyOut.model_validate(row).model_dump(), key=key)


@router.delete("/keys/{key_id}", status_code=status.HTTP_204_NO_CONTENT)
def revoke_key(key_id: uuid.UUID, db: Session = Depends(get_db), _: str = Depends(require_admin)):
    if not api_key_service.revoke_key(db, key_id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Key not found")
