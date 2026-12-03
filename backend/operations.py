"""Deterministic complaint matching, workload aggregation, and SLA escalation."""

import re
from datetime import datetime, timedelta, timezone
from difflib import SequenceMatcher
from typing import Any

from pymongo.database import Database

from backend.seed import DEPARTMENTS

ACTIVE_STATUSES = ("Open", "In Progress")
OFFICER_ROLES = {
    1: "Junior Engineer (JE)",
    2: "Assistant Executive Engineer (AEE)",
    3: "Executive Engineer (EE)",
}
DEFAULT_RESOLUTION_HOURS = 4.0
DUPLICATE_LOOKBACK = timedelta(hours=72)
DUPLICATE_SIMILARITY_THRESHOLD = 0.55


def workload_status(workload_percentage: float) -> str:
    if workload_percentage < 70.0:
        return "Normal"
    if workload_percentage < 100.0:
        return "High"
    return "Overloaded"


def _normalize(value: str | None) -> str:
    if not value:
        return ""
    return " ".join(re.findall(r"\w+", value.casefold(), flags=re.UNICODE))


def _locations_match(first: str | None, second: str | None) -> bool:
    left = _normalize(first)
    right = _normalize(second)
    return bool(left and right and (
        left == right or f" {left} " in f" {right} " or f" {right} " in f" {left} "
    ))


def _text_similarity(first: str | None, second: str | None) -> float:
    left = _normalize(first)
    right = _normalize(second)
    if not left or not right:
        return 0.0
    sequence_score = SequenceMatcher(None, left, right).ratio()
    left_tokens = set(left.split())
    right_tokens = set(right.split())
    union = left_tokens | right_tokens
    token_score = len(left_tokens & right_tokens) / len(union) if union else 0.0
    return max(sequence_score, token_score)


def find_duplicate_parent(
    db: Database,
    *,
    department: str,
    location_area: str,
    category: str | None,
    english_summary: str | None,
    original_text: str,
    now_utc: datetime | None = None,
) -> dict[str, Any] | None:
    """Find the newest active, non-duplicate parent matching this complaint."""
    now = now_utc or datetime.now(timezone.utc)
    cutoff = now - DUPLICATE_LOOKBACK
    candidates = db["complaints"].find(
        {
            "department": department,
            "status": {"$in": list(ACTIVE_STATUSES)},
            "is_duplicate": False,
            "created_at": {"$gte": cutoff, "$lte": now},
        },
        {"_id": 0},
    ).sort("created_at", -1)
    normalized_category = _normalize(category)
    new_issue_text = english_summary or original_text

    for candidate in candidates:
        if not _locations_match(location_area, candidate.get("location_area")):
            continue
        existing_category = _normalize(candidate.get("category"))
        same_category = bool(
            normalized_category and existing_category
            and normalized_category == existing_category
        )
        existing_issue_text = (
            candidate.get("english_summary") or candidate.get("original_text") or ""
        )
        similar_text = (
            _text_similarity(new_issue_text, existing_issue_text)
            >= DUPLICATE_SIMILARITY_THRESHOLD
        )
        if same_category or similar_text:
            return candidate
    return None


def get_department_workload(db: Database, dept_code: str) -> dict[str, int | float | str]:
    """Return current active load and the average duration of resolved tickets."""
    complaints = db["complaints"]
    active_tickets = complaints.count_documents({
        "department": dept_code,
        "status": {"$in": list(ACTIVE_STATUSES)},
    })
    averages = list(complaints.aggregate([
        {
            "$match": {
                "department": dept_code,
                "status": "Resolved",
                "created_at": {"$type": "date"},
                "resolved_at": {"$type": "date"},
            },
        },
        {
            "$project": {
                "resolution_hours": {
                    "$divide": [
                        {"$subtract": ["$resolved_at", "$created_at"]},
                        3_600_000,
                    ],
                },
            },
        },
        {"$group": {"_id": None, "average": {"$avg": "$resolution_hours"}}},
    ]))
    average = (
        round(float(averages[0]["average"]), 2)
        if averages and averages[0].get("average") is not None
        else DEFAULT_RESOLUTION_HOURS
    )
    department = next(
        (item for item in DEPARTMENTS if item[0] == dept_code), None
    )
    capacity = 0
    if department is not None:
        stored = db["departments"].find_one({"dept_code": dept_code}, {"max_capacity": 1})
        capacity = int((stored or {}).get("max_capacity", 20))
    percentage = round((active_tickets / capacity) * 100, 1) if capacity > 0 else 0.0
    return {
        "active_tickets": active_tickets,
        "avg_resolution_hours": average,
        "workload_percentage": percentage,
        "load_status": workload_status(percentage),
    }


def run_sla_escalations(db: Database) -> dict[str, int | list[str]]:
    """Upgrade overdue unresolved tickets without ever lowering their level."""
    now = datetime.now(timezone.utc)
    overdue = list(db["complaints"].find(
        {
            "status": {"$in": list(ACTIVE_STATUSES)},
            "sla_deadline": {"$type": "date", "$lt": now},
        },
        {
            "_id": 0,
            "ticket_id": 1,
            "status": 1,
            "sla_deadline": 1,
            "sla_hours": 1,
            "escalation_level": 1,
        },
    ))
    escalated_ticket_ids: list[str] = []
    for ticket in overdue:
        deadline = ticket["sla_deadline"]
        if deadline.tzinfo is None:
            deadline = deadline.replace(tzinfo=timezone.utc)
        escalation_delay = ticket.get("sla_hours")
        if escalation_delay is None:
            escalation_delay = 24
        target_level = (
            3 if now > deadline + timedelta(hours=escalation_delay) else 2
        )
        current_level = int(ticket.get("escalation_level", 1))
        if target_level <= current_level:
            continue
        result = db["complaints"].update_one(
            {
                "ticket_id": ticket["ticket_id"],
                "status": {"$in": list(ACTIVE_STATUSES)},
                "escalation_level": {"$lt": target_level},
            },
            {"$set": {
                "escalation_level": target_level,
                "assigned_officer_role": OFFICER_ROLES[target_level],
                "escalated": True,
                "updated_at": now,
            }},
        )
        if result.modified_count:
            escalated_ticket_ids.append(ticket["ticket_id"])
    return {
        "checked": len(overdue),
        "escalated_count": len(escalated_ticket_ids),
        "escalated_ticket_ids": escalated_ticket_ids,
    }
