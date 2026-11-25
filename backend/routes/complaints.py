"""Citizen complaint submission and individual ticket lookup."""

from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException

from backend.database import complaints_col, ensure_indexes, next_ticket_id
from backend.localization import get_localized_acknowledgement
from backend.models import Complaint, ComplaintAccepted, ComplaintSubmission

router = APIRouter(prefix="/api/complaints", tags=["Complaints"])


@router.post("", response_model=ComplaintAccepted)
def submit_complaint(submission: ComplaintSubmission) -> ComplaintAccepted:
    # Also enforce uniqueness if Atlas recovered after startup was unavailable.
    ensure_indexes()
    ticket_id = next_ticket_id()
    now = datetime.now(timezone.utc)
    ticket = Complaint(
        ticket_id=ticket_id,
        original_text=submission.text,
        location_area=submission.location_area,
        citizen_selected_department=submission.department,
        department=submission.department,
        selected_language=submission.selected_language,
        input_mode=submission.input_mode,
        created_at=now,
        updated_at=now,
    )
    complaints_col.insert_one(ticket.model_dump())
    acknowledgement = get_localized_acknowledgement(
        submission.selected_language, ticket_id, submission.department
    )
    return ComplaintAccepted(acknowledgement=acknowledgement, ticket=ticket)


@router.get("/{ticket_id}", response_model=Complaint)
def get_complaint(ticket_id: str) -> Complaint:
    ticket = complaints_col.find_one({"ticket_id": ticket_id}, {"_id": 0})
    if ticket is None:
        raise HTTPException(status_code=404, detail="Ticket not found")
    return Complaint.model_validate(ticket)
