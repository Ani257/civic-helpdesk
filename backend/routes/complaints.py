"""Citizen complaint submission and individual ticket lookup."""

from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException

from backend.database import complaints_col, ensure_indexes, next_ticket_id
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
        created_at=now,
        updated_at=now,
    )
    complaints_col.insert_one(ticket.model_dump())
    return ComplaintAccepted(ticket=ticket)


@router.get("/{ticket_id}", response_model=Complaint)
def get_complaint(ticket_id: str) -> Complaint:
    ticket = complaints_col.find_one({"ticket_id": ticket_id}, {"_id": 0})
    if ticket is None:
        raise HTTPException(status_code=404, detail="Ticket not found")
    return Complaint.model_validate(ticket)
