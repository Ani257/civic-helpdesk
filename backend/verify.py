"""Live Objective 1–3 integration checks against the running API and Atlas.

Run: python -m backend.verify https://your-api-host
Creates two live Gemini triage tickets and one mocked-fallback ticket, with
synthetic verification text. Rejected requests must not create records.
"""

import json
import os
import sys
from datetime import datetime, timezone
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from unittest.mock import patch

from fastapi.testclient import TestClient

from backend.database import complaints_col, counters_col, departments_col
from backend.localization import get_localized_acknowledgement
from backend.main import app
from backend.models import Complaint
from backend.routes import complaints as complaints_routes
from backend.seed import seed_departments


def main() -> None:
    base = sys.argv[1].rstrip("/")
    passcode = os.getenv("ADMIN_PASSCODE")
    if not passcode:
        raise RuntimeError("ADMIN_PASSCODE is required for verification")
    admin = {"X-Admin-Passcode": passcode}
    wrong = {"X-Admin-Passcode": passcode + "-incorrect"}

    def request(method, path, payload=None, headers=None, expected=200, show=True):
        body = json.dumps(payload, ensure_ascii=False).encode() if payload is not None else None
        req = Request(
            base + path,
            data=body,
            method=method,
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
            print(f"{method} {path} -> HTTP {status} {json.dumps(result, ensure_ascii=False)}")
        return result

    health = request("GET", "/api/health")
    assert health == {"status": "ok", "database": "connected"}
    departments = request("GET", "/api/departments")
    assert {d["dept_code"] for d in departments} == {
        "BBMP", "BESCOM", "BWSSB", "BTP", "GENERAL",
    }
    assert len(departments) == 5 and all("_id" not in d for d in departments)
    before = list(departments_col.find({}, {"_id": 0}))
    seed_departments()
    assert before == list(departments_col.find({}, {"_id": 0}))
    print("GET /api/health, GET /api/departments, idempotent department seed -> PASS")

    kannada_text = (
        "ನಮ್ಮ ಬೀದಿಯಲ್ಲಿ ವಿದ್ಯುತ್ ತಂತಿ ಕೆಳಗೆ ಬಿದ್ದಿದೆ ಮತ್ತು ಸ್ಪಾರ್ಕ್ ಆಗುತ್ತಿದೆ. "
        "ದಯವಿಟ್ಟು ತಕ್ಷಣ ಸರಿಪಡಿಸಿ."
    )
    kannada_response = request("POST", "/api/complaints", {
        "text": kannada_text,
        "location_area": "Jayanagar, Bengaluru",
        "department": "BBMP",
        "selected_language": "Kannada",
        "input_mode": "voice",
    })
    assert kannada_response["accepted"] is True
    kannada_ticket = kannada_response["ticket"]
    kannada_id = kannada_ticket["ticket_id"]
    assert kannada_ticket["original_text"] == kannada_text
    assert kannada_ticket["department"] == "BESCOM"
    assert kannada_ticket["citizen_selected_department"] == "BBMP"
    assert kannada_ticket["department_assignment_source"] == "AI Routed"
    assert kannada_ticket["triage_status"] == "Completed"
    assert kannada_ticket["urgency_code"] == "E"
    assert kannada_ticket["urgency_label"] == "Emergency"
    assert kannada_ticket["sla_hours"] == 2
    assert kannada_ticket["selected_language"] == "Kannada"
    assert kannada_ticket["input_mode"] == "voice"
    assert kannada_ticket["detected_language"]
    assert kannada_ticket["english_summary"].strip()
    assert kannada_ticket["english_summary"].isascii()
    assert kannada_ticket["category"].strip()
    assert kannada_ticket["sla_deadline"] and kannada_ticket["created_at"]
    deadline = datetime.fromisoformat(
        kannada_ticket["sla_deadline"].replace("Z", "+00:00")
    )
    created = datetime.fromisoformat(
        kannada_ticket["created_at"].replace("Z", "+00:00")
    )
    assert (deadline - created).total_seconds() == 2 * 3600
    assert kannada_response["acknowledgement"] == get_localized_acknowledgement(
        "Kannada", kannada_id, "BESCOM"
    )
    print(
        "Kannada live-wire / BBMP mismatch -> HTTP 200 accepted; "
        "BESCOM, AI Routed, E/2h, English summary, Completed -> PASS"
    )

    hindi_text = (
        "हमारे इलाके में पिछले दो दिनों से पानी की आपूर्ति नहीं हो रही है। "
        "कृपया जल्द समाधान करें।"
    )
    hindi_response = request("POST", "/api/complaints", {
        "text": hindi_text,
        "location_area": "Malleshwaram, Bengaluru",
        "department": "BBMP",
        "selected_language": "Hindi",
        "input_mode": "text",
    })
    assert hindi_response["accepted"] is True
    hindi_ticket = hindi_response["ticket"]
    hindi_id = hindi_ticket["ticket_id"]
    assert hindi_ticket["original_text"] == hindi_text
    assert hindi_ticket["department"] == "BWSSB"
    assert hindi_ticket["citizen_selected_department"] == "BBMP"
    assert hindi_ticket["department_assignment_source"] == "AI Routed"
    assert hindi_ticket["triage_status"] == "Completed"
    assert hindi_ticket["selected_language"] == "Hindi"
    assert hindi_ticket["input_mode"] == "text"
    assert hindi_ticket["english_summary"].strip()
    assert hindi_ticket["english_summary"].isascii()
    assert hindi_response["acknowledgement"] == get_localized_acknowledgement(
        "Hindi", hindi_id, "BWSSB"
    )
    print(
        "Hindi water-supply complaint -> HTTP 200 accepted; "
        "BWSSB, Completed, English summary, Hindi acknowledgement -> PASS"
    )

    accepted_ids = (kannada_id, hindi_id)
    for ticket_id in accepted_ids:
        fetched = request("GET", f"/api/complaints/{ticket_id}")
        assert fetched["ticket_id"] == ticket_id
        assert "_id" not in fetched
        assert set(fetched) == set(Complaint.model_fields)
    assert request("GET", "/api/complaints/CIV-0000-0000", expected=404) == {
        "detail": "Ticket not found",
    }

    year = datetime.now(timezone.utc).year
    counter_id = f"complaints:{year}"

    def current_sequence():
        record = counters_col.find_one({"_id": counter_id})
        return record["sequence"] if record else None

    for text in ("asdfghjkl 12345", "how to make masala dosa"):
        count_before = complaints_col.count_documents({"original_text": text})
        sequence_before = current_sequence()
        rejected = request("POST", "/api/complaints", {
            "text": text,
            "location_area": "Bengaluru",
            "department": "GENERAL",
        })
        assert rejected["accepted"] is False
        assert rejected["reason"].strip()
        assert rejected["message"] == (
            "Please submit a valid civic complaint related to roads, water, "
            "electricity, garbage, or traffic."
        )
        assert complaints_col.count_documents({"original_text": text}) == count_before
        assert current_sequence() == sequence_before
        print(
            f"Rejected non-civic input {text!r} -> HTTP 200 accepted=false; "
            "no MongoDB document or ticket sequence increment -> PASS"
        )

    # Pydantic rejects unsupported Objective 2 metadata before calling Gemini.
    request("POST", "/api/complaints", {
        "text": "A civic report with invalid language",
        "selected_language": "French",
    }, expected=422)
    request("POST", "/api/complaints", {
        "text": "A civic report with invalid mode",
        "input_mode": "video",
    }, expected=422)
    request("GET", "/api/complaints", expected=405)

    request("POST", "/api/admin/login", {"passcode": passcode})
    request(
        "POST", "/api/admin/login",
        {"passcode": passcode + "-incorrect"}, expected=401,
    )
    request("GET", "/api/admin/complaints", expected=401)
    request("GET", "/api/admin/complaints", headers=wrong, expected=401)
    all_complaints = request("GET", "/api/admin/complaints", headers=admin)
    all_ids = {ticket["ticket_id"] for ticket in all_complaints}
    assert set(accepted_ids).issubset(all_ids)
    created_times = [
        datetime.fromisoformat(ticket["created_at"].replace("Z", "+00:00"))
        for ticket in all_complaints
    ]
    assert created_times == sorted(created_times, reverse=True)
    assert all("_id" not in ticket for ticket in all_complaints)
    print("Admin login/list with valid and invalid credentials -> PASS")

    status_path = f"/api/admin/complaints/{kannada_id}/status"
    request("PATCH", status_path, {"status": "Resolved"}, expected=401)
    request("PATCH", status_path, {"status": "Resolved"}, headers=wrong, expected=401)
    for status in ("Resolved", "Open", "In Progress"):
        result = request(
            "PATCH", status_path, {"status": status}, headers=admin
        )
        assert result["updated"] is True
        assert result["ticket"]["status"] == status
        assert (result["ticket"]["resolved_at"] is not None) == (
            status == "Resolved"
        )
    request(
        "PATCH", "/api/admin/complaints/CIV-0000-0000/status",
        {"status": "Resolved"}, headers=admin, expected=404,
    )
    request(
        "PATCH", status_path, {"status": "Closed"},
        headers=admin, expected=422,
    )
    print("Admin status update and 401/404/422 regression checks -> PASS")

    fallback_text = "The public footpath outside the library is damaged."
    with patch.object(
        complaints_routes, "run_ai_triage",
        side_effect=TimeoutError("simulated Gemini timeout"),
    ):
        with TestClient(app) as local_client:
            fallback_http = local_client.post("/api/complaints", json={
                "text": fallback_text,
                "department": "BBMP",
                "selected_language": "English",
                "input_mode": "text",
            })
            assert fallback_http.status_code == 200, fallback_http.text
            fallback_result = fallback_http.json()
            assert fallback_result["accepted"] is True
            fallback_ticket = fallback_result["ticket"]
            assert fallback_ticket["department"] == "BBMP"
            assert fallback_ticket["citizen_selected_department"] == "BBMP"
            assert fallback_ticket["department_assignment_source"] == "Citizen Selected"
            assert fallback_ticket["triage_status"] == "Fallback"
            for field in (
                "detected_language", "english_summary", "category", "urgency_code",
                "urgency_label", "sla_hours", "sla_deadline",
            ):
                assert fallback_ticket[field] is None
            saved = complaints_col.find_one(
                {"ticket_id": fallback_ticket["ticket_id"]}, {"_id": 0}
            )
            assert saved is not None
            assert saved["triage_status"] == "Fallback"
            assert saved["department"] == saved["citizen_selected_department"] == "BBMP"
            assert all(saved[field] is None for field in (
                "detected_language", "english_summary", "category",
                "urgency_code", "urgency_label", "sla_hours", "sla_deadline",
            ))
    print(
        "Simulated Gemini timeout fallback -> HTTP 200 accepted; saved citizen-routed "
        "ticket, Fallback status, AI/SLA fields null -> PASS"
    )

    print(
        "PASS: Objective 1–3 live integration checks; two Gemini-routed tickets, "
        "two rejected requests, and one simulated-fallback ticket verified."
    )


if __name__ == "__main__":
    main()
