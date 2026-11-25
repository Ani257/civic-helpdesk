"""Live Atlas integration checks.

Run: python -m backend.verify https://your-api-host
Creates five clearly labeled verification complaints; does not delete data.
Uses only the standard library and the application's declared dependencies.
"""

import json
import os
import re
import sys
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from unittest.mock import patch

from fastapi import HTTPException

from backend.database import complaints_col, departments_col
from backend.localization import get_localized_acknowledgement
from backend.models import Complaint
from backend.routes.admin import validate_passcode
from backend.seed import seed_departments


def main() -> None:
    base = sys.argv[1].rstrip("/")
    passcode = os.getenv("ADMIN_PASSCODE")
    if not passcode:
        raise RuntimeError("ADMIN_PASSCODE is required for verification")
    admin = {"X-Admin-Passcode": passcode}
    wrong = {"X-Admin-Passcode": passcode + "-incorrect"}
    run = datetime.now(timezone.utc).isoformat()

    def request(method, path, payload=None, headers=None, expected=200, show=True):
        body = json.dumps(payload).encode() if payload is not None else None
        req = Request(
            base + path, data=body, method=method,
            headers={"Content-Type": "application/json", **(headers or {})},
        )
        try:
            with urlopen(req, timeout=30) as response:
                status, content = response.status, response.read()
        except HTTPError as error:
            status, content = error.code, error.read()
        result = json.loads(content)
        assert status == expected, (method, path, status, result)
        if show:
            print(f"{method} {path} -> HTTP {status} {json.dumps(result)}")
        return result

    assert request("GET", "/api/health") == {
        "status": "ok", "database": "connected",
    }
    departments = request("GET", "/api/departments")
    assert {d["dept_code"] for d in departments} == {
        "BBMP", "BESCOM", "BWSSB", "BTP", "GENERAL",
    }
    assert len(departments) == 5
    assert all("_id" not in d for d in departments)
    before = list(departments_col.find({}, {"_id": 0}))
    seed_departments()
    assert before == list(departments_col.find({}, {"_id": 0}))
    print("Department reseeding -> PASS: existing records unchanged")

    accepted = request("POST", "/api/complaints", {
        "text": f"BACKEND VERIFICATION {run}: pothole test; not a citizen report",
        "location_area": "Bengaluru",
        "department": "BBMP",
    })
    assert accepted["accepted"] is True
    ticket = accepted["ticket"]
    ticket_id = ticket["ticket_id"]
    english_acknowledgement = (
        f"Your complaint has been registered under BBMP. Ticket ID: {ticket_id}."
    )
    assert accepted["acknowledgement"] == english_acknowledgement
    assert re.fullmatch(r"CIV-\d{4}-\d{4,}", ticket_id)
    assert set(ticket) == set(Complaint.model_fields)
    assert ticket["department"] == ticket["citizen_selected_department"] == "BBMP"
    assert ticket["selected_language"] == "English"
    assert ticket["input_mode"] == "text"
    assert ticket["status"] == "Open" and ticket["resolved_at"] is None
    assert ticket["department_assignment_source"] == "Citizen Selected"
    assert ticket["triage_status"] == "Not Started"
    fetched = request("GET", f"/api/complaints/{ticket_id}")
    # MongoDB datetime storage has millisecond rather than microsecond precision.
    assert fetched["ticket_id"] == ticket_id and set(fetched) == set(ticket)
    stored = complaints_col.find_one({"ticket_id": ticket_id}, {"_id": 0})
    assert set(stored) == set(Complaint.model_fields)
    assert stored["created_at"].utcoffset().total_seconds() == 0

    print("POST /api/complaints without language or mode -> HTTP 200; English/text defaults and acknowledgement PASS")

    localized_tickets = {}
    localized_cases = (
        ("Kannada", "voice", "BWSSB"),
        ("Hindi", "text", "BTP"),
    )
    for language, input_mode, department in localized_cases:
        result = request("POST", "/api/complaints", {
            "text": f"BACKEND VERIFICATION {run}: {language} acknowledgement test",
            "department": department,
            "selected_language": language,
            "input_mode": input_mode,
        })
        assert result["accepted"] is True
        localized = result["ticket"]
        localized_id = localized["ticket_id"]
        expected_acknowledgement = get_localized_acknowledgement(
            language, localized_id, department
        )
        assert result["acknowledgement"] == expected_acknowledgement
        assert localized["selected_language"] == language
        assert localized["input_mode"] == input_mode
        assert localized["department_assignment_source"] == "Citizen Selected"
        assert localized["triage_status"] == "Not Started"
        assert localized["detected_language"] is None
        assert localized["english_summary"] is None
        assert localized["category"] is None
        assert localized["urgency_code"] is None
        assert localized["urgency_label"] is None
        assert localized["sla_hours"] is None
        assert localized["sla_deadline"] is None
        persisted = request("GET", f"/api/complaints/{localized_id}")
        assert "_id" not in persisted
        assert persisted["selected_language"] == language
        assert persisted["input_mode"] == input_mode
        assert {
            key: value for key, value in persisted.items()
            if key not in {"created_at", "updated_at"}
        } == {
            key: value for key, value in localized.items()
            if key not in {"created_at", "updated_at"}
        }
        # MongoDB BSON datetimes retain millisecond precision, not microseconds.
        for timestamp in ("created_at", "updated_at"):
            assert persisted[timestamp][:23] == localized[timestamp][:23]
        localized_tickets[language] = localized_id
        print(
            f"{language}/{input_mode} acknowledgement and GET persistence -> "
            "HTTP 200; exact localized text and metadata PASS"
        )

    request("POST", "/api/complaints", {
        "text": f"BACKEND VERIFICATION {run}: invalid language",
        "selected_language": "French",
    }, expected=422)
    request("POST", "/api/complaints", {
        "text": f"BACKEND VERIFICATION {run}: invalid input mode",
        "input_mode": "video",
    }, expected=422)
    print("Invalid selected_language=French and input_mode=video -> HTTP 422")
    assert get_localized_acknowledgement(
        "unexpected", "CIV-2026-0000", "GENERAL"
    ) == "Your complaint has been registered under GENERAL. Ticket ID: CIV-2026-0000."
    print("Unexpected internal localization key -> English fallback PASS")

    request("POST", "/api/admin/login", {"passcode": passcode})
    request("POST", "/api/admin/login", {"passcode": passcode + "-incorrect"}, expected=401)
    request("GET", "/api/admin/complaints", expected=401)
    request("GET", "/api/admin/complaints", headers=wrong, expected=401)
    complaints = request("GET", "/api/admin/complaints", headers=admin)
    assert {ticket_id, *localized_tickets.values()}.issubset(
        {c["ticket_id"] for c in complaints}
    )
    times = [datetime.fromisoformat(c["created_at"].replace("Z", "+00:00"))
             for c in complaints]
    assert times == sorted(times, reverse=True)
    assert all("_id" not in c for c in complaints)

    status_path = f"/api/admin/complaints/{ticket_id}/status"
    request("PATCH", status_path, {"status": "Resolved"}, expected=401)
    request("PATCH", status_path, {"status": "Resolved"}, headers=wrong, expected=401)
    previous = fetched["updated_at"]
    for status in ("Resolved", "Open", "In Progress", "Resolved"):
        result = request("PATCH", status_path, {"status": status}, headers=admin)
        updated = result["ticket"]
        assert result["updated"] is True and updated["status"] == status
        assert (updated["resolved_at"] is not None) == (status == "Resolved")
        assert updated["updated_at"] >= previous
        previous = updated["updated_at"]

    missing = "CIV-0000-0000"
    assert request("GET", f"/api/complaints/{missing}", expected=404) == {
        "detail": "Ticket not found",
    }
    request("PATCH", f"/api/admin/complaints/{missing}/status",
            {"status": "Resolved"}, headers=admin, expected=404)
    request("GET", "/api/complaints", expected=405)
    request("POST", "/api/complaints", {"text": "ab"}, expected=422)
    request("POST", "/api/complaints",
            {"text": "Valid text", "department": "INVALID"}, expected=422)
    request("PATCH", status_path, {"status": "Closed"}, headers=admin, expected=422)

    def create_parallel(number):
        result = request("POST", "/api/complaints", {
            "text": f"BACKEND VERIFICATION {run}: concurrency {number}; not a citizen report",
        }, show=False)
        created = result["ticket"]
        assert created["location_area"] == "Bengaluru"
        assert created["department"] == "GENERAL"
        return created["ticket_id"]

    with ThreadPoolExecutor(max_workers=4) as pool:
        ids = list(pool.map(create_parallel, range(4)))
    assert len(set([ticket_id, *ids])) == 5
    print("Concurrent POST /api/complaints -> HTTP 200 each; unique IDs: " + json.dumps(ids))
    indexes = complaints_col.index_information()
    assert any(i.get("unique") and i["key"] == [("ticket_id", 1)] for i in indexes.values())
    indexes = departments_col.index_information()
    assert any(i.get("unique") and i["key"] == [("dept_code", 1)] for i in indexes.values())
    print("MongoDB unique indexes and canonical stored fields -> PASS")

    with patch.dict(os.environ, {"ADMIN_PASSCODE": ""}):
        try:
            validate_passcode("anything")
        except HTTPException as error:
            assert error.status_code == 500
            print('Missing ADMIN_PASSCODE dependency check -> HTTP 500 {"detail": "'
                  + error.detail + '"}')
        else:
            raise AssertionError("Missing admin configuration did not fail closed")
    print("PASS: all Objective 1 and Objective 2 integration assertions; "
          "seven verification complaints created in this run.")


if __name__ == "__main__":
    main()
