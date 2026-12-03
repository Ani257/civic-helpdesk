"""Citizen complaint submission and individual ticket lookup."""

import logging
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, HTTPException

from backend.ai_triage import CivicTriageResult, run_ai_triage
from backend.database import complaints_col, database, ensure_indexes, next_ticket_id
from backend.localization import get_localized_acknowledgement
from backend.models import (
    Complaint,
    ComplaintAccepted,
    ComplaintRejected,
    ComplaintSubmission,
)
from backend.operations import find_duplicate_parent, run_sla_escalations

router = APIRouter(prefix="/api/complaints", tags=["Complaints"])
logger = logging.getLogger(__name__)

URGENCY_DETAILS = {
    "E": ("Emergency", 2),
    "A1": ("Urgent", 12),
    "A2": ("Normal", 48),
    "A3": ("Low", 72),
}
INVALID_COMPLAINT_MESSAGE = (
    "Please submit a valid civic complaint related to roads, water, electricity, "
    "garbage, or traffic."
)


@router.post("", response_model=ComplaintAccepted | ComplaintRejected)
def submit_complaint(
    submission: ComplaintSubmission,
) -> ComplaintAccepted | ComplaintRejected:
    triage: CivicTriageResult | None
    try:
        triage = run_ai_triage(
            submission.text,
            submission.location_area,
            submission.selected_language,
            submission.department,
        )
    except Exception as exc:
        # Keep submissions available during Gemini outages; never log complaint
        # text or provider error details that could contain user data.
        logger.warning(
            "Gemini triage failed; using citizen-selected department (%s).",
            type(exc).__name__,
        )
        triage = None

    if triage is not None and not triage.is_valid_civic_complaint:
        return ComplaintRejected(
            reason=triage.rejection_reason or "This does not appear to be a civic complaint.",
            message=INVALID_COMPLAINT_MESSAGE,
        )

    # Also enforce uniqueness if Atlas recovered after startup was unavailable.
    ensure_indexes()
    ticket_id = next_ticket_id()
    now = datetime.now(timezone.utc)
    if triage is None:
        department = submission.department
        department_assignment_source = "Citizen Selected"
        triage_status = "Fallback"
        detected_language = None
        english_summary = None
        category = None
        urgency_code = None
        urgency_label = None
        sla_hours = None
        sla_deadline = None
    else:
        department = triage.department
        department_assignment_source = "AI Routed"
        triage_status = "Completed"
        detected_language = triage.detected_language
        english_summary = triage.english_summary
        category = triage.category
        urgency_code = triage.urgency_code
        urgency_label, sla_hours = URGENCY_DETAILS[urgency_code]
        sla_deadline = now + timedelta(hours=sla_hours)

    duplicate_parent = find_duplicate_parent(
        database,
        department=department,
        location_area=submission.location_area,
        category=category,
        english_summary=english_summary,
        original_text=submission.text,
        now_utc=now,
    )
    ticket = Complaint(
        ticket_id=ticket_id,
        original_text=submission.text,
        location_area=submission.location_area,
        citizen_selected_department=submission.department,
        department=department,
        department_assignment_source=department_assignment_source,
        selected_language=submission.selected_language,
        input_mode=submission.input_mode,
        detected_language=detected_language,
        english_summary=english_summary,
        category=category,
        urgency_code=urgency_code,
        urgency_label=urgency_label,
        sla_hours=sla_hours,
        sla_deadline=sla_deadline,
        triage_status=triage_status,
        is_duplicate=duplicate_parent is not None,
        duplicate_of=(
            duplicate_parent["ticket_id"] if duplicate_parent is not None else None
        ),
        created_at=now,
        updated_at=now,
    )
    complaints_col.insert_one(ticket.model_dump())
    acknowledgement = get_localized_acknowledgement(
        submission.selected_language, ticket_id, department
    )
    return ComplaintAccepted(acknowledgement=acknowledgement, ticket=ticket)


@router.get("/{ticket_id}", response_model=Complaint)
def get_complaint(ticket_id: str) -> Complaint:
    run_sla_escalations(database)
    ticket = complaints_col.find_one({"ticket_id": ticket_id}, {"_id": 0})
    if ticket is None:
        raise HTTPException(status_code=404, detail="Ticket not found")
    return Complaint.model_validate(ticket)
