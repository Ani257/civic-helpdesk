"""Pydantic v2 request and response contracts."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

DepartmentCode = Literal["BBMP", "BESCOM", "BWSSB", "BTP", "GENERAL"]
ComplaintStatus = Literal["Open", "In Progress", "Resolved"]


class ComplaintSubmission(BaseModel):
    text: str = Field(min_length=3)
    location_area: str = "Bengaluru"
    department: DepartmentCode = "GENERAL"
    selected_language: Literal["English", "Kannada", "Hindi"] = "English"
    input_mode: Literal["text", "voice"] = "text"


class Complaint(BaseModel):
    ticket_id: str
    original_text: str
    location_area: str
    citizen_selected_department: str
    department: str
    department_assignment_source: str = "Citizen Selected"
    selected_language: str = "English"
    input_mode: str = "text"
    detected_language: str | None = None
    english_summary: str | None = None
    category: str | None = None
    urgency_code: str | None = None
    urgency_label: str | None = None
    sla_hours: int | None = None
    sla_deadline: datetime | None = None
    triage_status: str = "Not Started"
    status: ComplaintStatus = "Open"
    is_duplicate: bool = False
    duplicate_of: str | None = None
    escalation_level: int = 1
    assigned_officer_role: str = "Junior Engineer (JE)"
    escalated: bool = False
    created_at: datetime
    updated_at: datetime
    resolved_at: datetime | None = None


class ComplaintAccepted(BaseModel):
    accepted: Literal[True] = True
    acknowledgement: str
    ticket: Complaint


class ComplaintRejected(BaseModel):
    accepted: Literal[False] = False
    reason: str
    message: str


class StatusUpdate(BaseModel):
    status: ComplaintStatus


class ComplaintUpdated(BaseModel):
    updated: Literal[True] = True
    ticket: Complaint


class ManualEscalationResponse(BaseModel):
    escalated: Literal[True] = True
    ticket: Complaint


class DepartmentWorkloadSummary(BaseModel):
    department: DepartmentCode
    count: int
    active: int
    workload_index: float
    overloaded: bool


class UrgencySummary(BaseModel):
    urgency_code: Literal["E", "A1", "A2", "A3"]
    urgency_label: Literal["Critical", "High", "Medium", "Low"]
    count: int


class AdminStats(BaseModel):
    total_tickets: int
    open_tickets: int
    in_progress_tickets: int
    resolved_tickets: int
    critical_open_count: int
    duplicate_count: int
    escalated_count: int
    by_department: list[DepartmentWorkloadSummary]
    by_urgency: list[UrgencySummary]


class EscalationCheckResponse(BaseModel):
    escalated_count: int
    ticket_ids: list[str]


class SimulateSlaBreachResponse(BaseModel):
    ticket: Complaint


class AdminLogin(BaseModel):
    passcode: str = Field(repr=False)


class Department(BaseModel):
    dept_code: DepartmentCode
    name: str
    description: str
    max_capacity: int
    active_tickets: int
    avg_resolution_hours: float
    workload_percentage: float
    load_status: Literal["Normal", "High", "Overloaded"]
    workload_index: float
    overloaded: bool
