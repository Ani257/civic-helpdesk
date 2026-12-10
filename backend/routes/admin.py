"""Passcode-protected complaint administration."""

import os
import re
from datetime import datetime, timedelta, timezone
from secrets import compare_digest
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, Query
from pymongo import ReturnDocument

from backend.database import complaints_col, database
from backend.models import (
    AdminStats,
    AdminLogin,
    Complaint,
    ComplaintUpdated,
    EscalationCheckResponse,
    ManualEscalationResponse,
    SimulateSlaBreachResponse,
    StatusUpdate,
)
from backend.operations import (
    OFFICER_ROLES,
    get_admin_stats,
    run_sla_escalations,
)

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
def list_complaints(
    department: str | None = Query(default=None),
    urgency_code: str | None = Query(default=None),
    status: str | None = Query(default=None),
    q: str | None = Query(default=None),
) -> list[Complaint]:
    run_sla_escalations(database)
    query: dict = {}
    clean_department = department.strip() if department else ""
    clean_urgency = urgency_code.strip() if urgency_code else ""
    clean_status = status.strip() if status else ""
    clean_q = q.strip() if q else ""
    if clean_department:
        query["department"] = {"$regex": f"^{re.escape(clean_department)}$", "$options": "i"}
    if clean_urgency:
        query["urgency_code"] = {"$regex": f"^{re.escape(clean_urgency)}$", "$options": "i"}
    if clean_status:
        query["status"] = clean_status
    if clean_q:
        escaped = re.escape(clean_q)
        query["$or"] = [
            {field: {"$regex": escaped, "$options": "i"}}
            for field in ("ticket_id", "location_area", "original_text", "english_summary")
        ]
    return [
        Complaint.model_validate(ticket)
        for ticket in complaints_col.find(query, {"_id": 0}).sort("created_at", -1)
    ]


@router.get("/stats", response_model=AdminStats,
            dependencies=[Depends(require_admin)])
def admin_stats() -> AdminStats:
    return AdminStats.model_validate(get_admin_stats(database))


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
    "/run-escalation-check",
    response_model=EscalationCheckResponse,
    dependencies=[Depends(require_admin)],
)
def run_escalation_check() -> EscalationCheckResponse:
    result = run_sla_escalations(database)
    return EscalationCheckResponse(
        escalated_count=result["escalated_count"],
        ticket_ids=result["escalated_ticket_ids"],
    )


@router.post(
    "/simulate-sla-breach/{ticket_id}",
    response_model=SimulateSlaBreachResponse,
    dependencies=[Depends(require_admin)],
)
def simulate_sla_breach(ticket_id: str) -> SimulateSlaBreachResponse:
    existing = complaints_col.find_one({"ticket_id": ticket_id}, {"_id": 0})
    if existing is None:
        raise HTTPException(status_code=404, detail="Ticket not found")
    if existing.get("status") == "Resolved":
        raise HTTPException(status_code=400, detail="Resolved tickets cannot be escalated")
    if int(existing.get("escalation_level", 1)) >= 3:
        raise HTTPException(status_code=400, detail="Ticket is already at escalation level 3")
    now = datetime.now(timezone.utc)
    updated = complaints_col.find_one_and_update(
        {
            "ticket_id": ticket_id,
            "status": {"$ne": "Resolved"},
            "escalation_level": {"$lt": 3},
        },
        {"$set": {"sla_deadline": now - timedelta(minutes=1)}},
        projection={"_id": 0},
        return_document=ReturnDocument.AFTER,
    )
    if updated is None:
        raise HTTPException(status_code=409, detail="Ticket changed during SLA simulation")
    run_sla_escalations(database, ticket_ids=[ticket_id])
    refreshed = complaints_col.find_one({"ticket_id": ticket_id}, {"_id": 0})
    if refreshed is None:
        raise HTTPException(status_code=404, detail="Ticket not found")
    return SimulateSlaBreachResponse(ticket=Complaint.model_validate(refreshed))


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
