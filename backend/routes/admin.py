"""Passcode-protected complaint administration."""

import os
from datetime import datetime, timezone
from secrets import compare_digest
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException
from pymongo import ReturnDocument

from backend.database import complaints_col
from backend.models import AdminLogin, Complaint, ComplaintUpdated, StatusUpdate

router = APIRouter(prefix="/api/admin", tags=["Admin"])


def validate_passcode(passcode: str | None) -> None:
    expected = os.getenv("ADMIN_PASSCODE")
    if not expected:
        raise HTTPException(status_code=500, detail="ADMIN_PASSCODE is not configured")
    if passcode is None or not compare_digest(
        passcode.encode("utf-8"), expected.encode("utf-8")
    ):
        raise HTTPException(status_code=401, detail="Invalid admin passcode")


def require_admin(
    passcode: Annotated[str | None, Header(alias="X-Admin-Passcode")] = None,
) -> None:
    validate_passcode(passcode)


@router.post("/login")
def login(payload: AdminLogin) -> dict[str, bool]:
    validate_passcode(payload.passcode)
    return {"authenticated": True}


@router.get("/complaints", response_model=list[Complaint],
            dependencies=[Depends(require_admin)])
def list_complaints() -> list[Complaint]:
    return [
        Complaint.model_validate(ticket)
        for ticket in complaints_col.find({}, {"_id": 0}).sort("created_at", -1)
    ]


@router.patch("/complaints/{ticket_id}/status", response_model=ComplaintUpdated,
              dependencies=[Depends(require_admin)])
def update_status(ticket_id: str, payload: StatusUpdate) -> ComplaintUpdated:
    now = datetime.now(timezone.utc)
    ticket = complaints_col.find_one_and_update(
        {"ticket_id": ticket_id},
        {"$set": {
            "status": payload.status,
            "updated_at": now,
            "resolved_at": now if payload.status == "Resolved" else None,
        }},
        projection={"_id": 0},
        return_document=ReturnDocument.AFTER,
    )
    if ticket is None:
        raise HTTPException(status_code=404, detail="Ticket not found")
    return ComplaintUpdated(ticket=Complaint.model_validate(ticket))
