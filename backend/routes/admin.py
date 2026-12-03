"""Passcode-protected complaint administration."""

import os
from datetime import datetime, timezone
from secrets import compare_digest
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException
from pymongo import ReturnDocument

from backend.database import complaints_col, database
from backend.models import (
    AdminLogin,
    Complaint,
    ComplaintUpdated,
    ManualEscalationResponse,
    StatusUpdate,
)
from backend.operations import OFFICER_ROLES, run_sla_escalations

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
    run_sla_escalations(database)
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


@router.post("/escalations/run", dependencies=[Depends(require_admin)])
def run_escalations() -> dict[str, int | list[str]]:
    return run_sla_escalations(database)


@router.post(
    "/complaints/{ticket_id}/escalate",
    response_model=ManualEscalationResponse,
    dependencies=[Depends(require_admin)],
)
def manually_escalate(ticket_id: str) -> ManualEscalationResponse:
    existing = complaints_col.find_one({"ticket_id": ticket_id}, {"_id": 0})
    if existing is None:
        raise HTTPException(status_code=404, detail="Ticket not found")
    if existing.get("status") == "Resolved":
        raise HTTPException(status_code=400, detail="Resolved tickets cannot be escalated")
    current_level = int(existing.get("escalation_level", 1))
    if current_level >= 3:
        raise HTTPException(status_code=400, detail="Ticket is already at escalation level 3")
    target_level = current_level + 1
    updated = complaints_col.find_one_and_update(
        {
            "ticket_id": ticket_id,
            "status": {"$ne": "Resolved"},
            "escalation_level": current_level,
        },
        {"$set": {
            "escalation_level": target_level,
            "assigned_officer_role": OFFICER_ROLES[target_level],
            "escalated": True,
            "updated_at": datetime.now(timezone.utc),
        }},
        projection={"_id": 0},
        return_document=ReturnDocument.AFTER,
    )
    if updated is None:
        refreshed = complaints_col.find_one({"ticket_id": ticket_id}, {"_id": 0})
        if refreshed is None:
            raise HTTPException(status_code=404, detail="Ticket not found")
        if refreshed.get("status") == "Resolved":
            raise HTTPException(status_code=400, detail="Resolved tickets cannot be escalated")
        if int(refreshed.get("escalation_level", 1)) >= 3:
            raise HTTPException(status_code=400, detail="Ticket is already at escalation level 3")
        raise HTTPException(status_code=409, detail="Ticket changed during escalation")
    return ManualEscalationResponse(ticket=Complaint.model_validate(updated))
