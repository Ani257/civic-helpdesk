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


def get_department_workload(db: Database, dept_code: str) -> dict[str, int | float | str | bool]:
    """Return current active load and the average duration of resolved tickets."""
    complaints = db["complaints"]
    active_tickets = complaints.count_documents({
        "department": dept_code,
        "status": {"$ne": "Resolved"},
        "is_duplicate": {"$ne": True},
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
    workload_index = round(active_tickets / capacity, 2) if capacity > 0 else 0.0
    return {
        "active_tickets": active_tickets,
        "avg_resolution_hours": average,
        "workload_percentage": percentage,
        "load_status": workload_status(percentage),
        "workload_index": workload_index,
        "overloaded": workload_index > 0.8,
    }


URGENCY_LABELS = {
    "E": "Critical",
    "A1": "High",
    "A2": "Medium",
    "A3": "Low",
}


def get_admin_stats(db: Database) -> dict[str, Any]:
    """Calculate dashboard KPIs directly from complaint and department records."""
    complaints = db["complaints"]
    total_tickets = complaints.count_documents({})
    status_counts = {
        status: complaints.count_documents({"status": status})
        for status in ("Open", "In Progress", "Resolved")
    }
    stats: dict[str, Any] = {
        "total_tickets": total_tickets,
        "open_tickets": status_counts["Open"],
        "in_progress_tickets": status_counts["In Progress"],
        "resolved_tickets": status_counts["Resolved"],
        "critical_open_count": complaints.count_documents({
            "urgency_code": "E", "status": {"$ne": "Resolved"},
        }),
        "duplicate_count": complaints.count_documents({"is_duplicate": True}),
        "escalated_count": complaints.count_documents({"escalated": True}),
        "by_department": [],
        "by_urgency": [],
    }
    for dept_code, _, _ in DEPARTMENTS:
        workload = get_department_workload(db, dept_code)
        stats["by_department"].append({
            "department": dept_code,
            "count": complaints.count_documents({"department": dept_code}),
            "active": workload["active_tickets"],
            "workload_index": workload["workload_index"],
            "overloaded": workload["overloaded"],
        })
    for urgency_code, urgency_label in URGENCY_LABELS.items():
        stats["by_urgency"].append({
            "urgency_code": urgency_code,
            "urgency_label": urgency_label,
            "count": complaints.count_documents({"urgency_code": urgency_code}),
        })
    return stats


def run_sla_escalations(
    db: Database,
    *,
    ticket_ids: list[str] | None = None,
) -> dict[str, int | list[str]]:
    """Upgrade overdue unresolved tickets without ever lowering their level."""
    now = datetime.now(timezone.utc)
    overdue_query: dict[str, Any] = {
        "status": {"$in": list(ACTIVE_STATUSES)},
        "sla_deadline": {"$type": "date", "$lt": now},
    }
    if ticket_ids is not None:
        overdue_query["ticket_id"] = {"$in": ticket_ids}
    overdue = list(db["complaints"].find(
        overdue_query,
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
