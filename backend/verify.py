"""Live Objective 1–5 integration checks against the running API and Atlas.

Run: python -m backend.verify https://your-api-host
Creates synthetic complaint records in Atlas; rejected requests must not create
records. Use --skip-live-ai to run regression and controlled AI-response checks
without calling an unavailable provider. Exit 2 means live AI remains unverified.
"""

import json
import os
import sys
import tempfile
from datetime import datetime, timedelta, timezone
from pathlib import Path
from types import SimpleNamespace
from urllib.error import HTTPError
from urllib.parse import quote
from urllib.request import Request, urlopen
from unittest.mock import patch

from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.ai_triage import CivicTriageResult
from backend import ai_triage
from backend.database import (
    complaints_col,
    counters_col,
    database,
    departments_col,
    next_ticket_id,
)
from backend.localization import get_localized_acknowledgement
from backend.main import FRONTEND_INDEX, app, configure_spa_serving
from backend.models import Complaint
from backend.operations import find_duplicate_parent, get_department_workload, workload_status
from backend.routes import complaints as complaints_routes
from backend.seed import seed_departments


def main() -> None:
    base = sys.argv[1].rstrip("/")
    skip_live_ai = "--skip-live-ai" in sys.argv[2:]
    passcode = os.getenv("ADMIN_PASSCODE")
    if not passcode:
        raise RuntimeError("ADMIN_PASSCODE is required for verification")
    admin = {"X-Admin-Passcode": passcode}
    wrong = {"X-Admin-Passcode": passcode + "-incorrect"}

    def request(method, path, payload=None, headers=None, expected=200, show=True):
        if skip_live_ai and method == "POST" and path == "/api/complaints":
            # No auth bypass or test-only API: a separate in-process ASGI client
            # exercises the same route, using the real Atlas collections.
            with patch.object(
                complaints_routes, "run_ai_triage",
                side_effect=TimeoutError("controlled unavailable provider"),
            ):
                response = TestClient(app).post(path, json=payload, headers=headers)
            assert response.status_code == expected, response.text
            result = response.json()
            if show:
                print(
                    f"Controlled unavailable-provider ASGI {method} {path} -> "
                    f"HTTP {response.status_code} {json.dumps(result, ensure_ascii=False)}"
                )
            return result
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
    unknown_api = request("GET", "/api/no-such-endpoint", expected=404)
    assert unknown_api == {"detail": "Not Found"}
    if FRONTEND_INDEX.is_file():
        expected_html = FRONTEND_INDEX.read_text(encoding="utf-8")
        for route in ("/", "/track", "/admin", "/verification-deep-link"):
            with urlopen(base + route, timeout=30) as response:
                assert response.status == 200
                assert response.read().decode("utf-8") == expected_html
        print("Production SPA root/track/admin/deep-link serving and API JSON 404 -> PASS")
    else:
        with tempfile.TemporaryDirectory(prefix="civic-spa-check-") as temp_dir:
            dist = Path(temp_dir) / "dist"
            assets = dist / "assets"
            assets.mkdir(parents=True)
            index_file = dist / "index.html"
            index_file.write_text("<html>spa verification</html>", encoding="utf-8")
            (assets / "app.js").write_text("window.spaReady=true;", encoding="utf-8")
            spa_app = FastAPI()
            spa_app.add_api_route(
                "/api/health",
                lambda: {"status": "ok"},
                methods=["GET"],
            )
            assert configure_spa_serving(spa_app, dist) is True
            with TestClient(spa_app) as spa_client:
                for route in ("/", "/track", "/admin", "/verification-deep-link"):
                    response = spa_client.get(route)
                    assert response.status_code == 200
                    assert response.text == "<html>spa verification</html>"
                assert spa_client.get("/assets/app.js").text == "window.spaReady=true;"
                assert spa_client.get("/api/health").json() == {"status": "ok"}
                unknown_api = spa_client.get("/api/unknown")
                assert unknown_api.status_code == 404
                assert unknown_api.json() == {"detail": "Not Found"}
            assert configure_spa_serving(FastAPI(), Path(temp_dir) / "missing") is False
        print("SPA root/track/admin/deep-link/assets serving, API precedence/JSON 404, and API-only startup -> PASS")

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
    assert kannada_ticket["citizen_selected_department"] == "BBMP"
    assert kannada_ticket["selected_language"] == "Kannada"
    assert kannada_ticket["input_mode"] == "voice"
    live_ai_verified = kannada_ticket["triage_status"] == "Completed"
    if live_ai_verified:
        assert kannada_ticket["department"] == "BESCOM"
        assert kannada_ticket["department_assignment_source"] == "AI Routed"
        assert kannada_ticket["urgency_code"] == "E"
        assert kannada_ticket["urgency_label"] == "Emergency"
        assert kannada_ticket["sla_hours"] == 2
        assert kannada_ticket["detected_language"]
        assert kannada_ticket["english_summary"].strip()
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
            "Live Kannada wire hazard / BBMP mismatch -> HTTP 200 accepted; "
            "BESCOM, AI Routed, E/2h, English summary, Completed -> PASS"
        )
    else:
        assert kannada_ticket["triage_status"] == "Fallback"
        assert kannada_ticket["department"] == "BBMP"
        assert kannada_ticket["department_assignment_source"] == "Citizen Selected"
        assert all(kannada_ticket[field] is None for field in (
            "detected_language", "english_summary", "category", "urgency_code",
            "urgency_label", "sla_hours", "sla_deadline",
        ))
        print(
            "Live Kannada wire hazard -> BLOCKED: Gemini returned an API error; "
            "safe persisted fallback verified, AI-routing expectations not verified."
        )

    hindi_text = (
        "हमारे इलाके में पिछले दो दिनों से पानी की आपूर्ति नहीं हो रही है। "
        "कृपया जल्द समाधान करें।"
    )
    hindi_id = None
    if live_ai_verified:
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
        assert hindi_ticket["citizen_selected_department"] == "BBMP"
        assert hindi_ticket["selected_language"] == "Hindi"
        assert hindi_ticket["input_mode"] == "text"
        if hindi_ticket["triage_status"] == "Completed":
            assert hindi_ticket["department"] == "BWSSB"
            assert hindi_ticket["department_assignment_source"] == "AI Routed"
            assert hindi_ticket["english_summary"].strip()
            assert hindi_response["acknowledgement"] == get_localized_acknowledgement(
                "Hindi", hindi_id, "BWSSB"
            )
            print(
                "Live Hindi water-supply complaint -> HTTP 200 accepted; "
                "BWSSB, Completed, English summary, Hindi acknowledgement -> PASS"
            )
        else:
            live_ai_verified = False
            assert hindi_ticket["triage_status"] == "Fallback"
            print("Live Hindi triage -> BLOCKED: provider failed; fallback returned.")
    else:
        print("Live Hindi triage -> BLOCKED because the first Gemini call failed.")

    accepted_ids = [kannada_id]
    if hindi_id:
        accepted_ids.append(hindi_id)
    for ticket_id in accepted_ids:
        fetched = request("GET", f"/api/complaints/{ticket_id}")
        assert fetched["ticket_id"] == ticket_id
        assert "_id" not in fetched
        assert set(fetched) == set(Complaint.model_fields)
    assert request("GET", "/api/complaints/CIV-0000-0000", expected=404) == {
        "detail": "Ticket not found",
    }

    duplicate_run_marker = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S%f")
    duplicate_area = f"O4-{duplicate_run_marker} Jayanagar 5th Cross"
    duplicate_first_text = (
        f"Verification {duplicate_run_marker}: a deep pothole near the library "
        "is damaging tires."
    )
    duplicate_second_text = (
        f"Verification {duplicate_run_marker}: deep pothole near the library "
        "is damaging vehicle tires."
    )
    duplicate_first = request("POST", "/api/complaints", {
        "text": duplicate_first_text,
        "location_area": duplicate_area,
        "department": "BBMP",
    })
    assert duplicate_first["accepted"] is True
    duplicate_parent_id = duplicate_first["ticket"]["ticket_id"]
    assert duplicate_first["ticket"]["is_duplicate"] is False
    duplicate_second = request("POST", "/api/complaints", {
        "text": duplicate_second_text,
        "location_area": f"  o4-{duplicate_run_marker.lower()} jayanagar 5th cross ",
        "department": "BBMP",
    })
    assert duplicate_second["accepted"] is True
    duplicate_child_id = duplicate_second["ticket"]["ticket_id"]
    assert duplicate_second["ticket"]["is_duplicate"] is True
    assert duplicate_second["ticket"]["duplicate_of"] == duplicate_parent_id
    print(
        "Similar same-area complaints -> HTTP 200; second ticket linked to first -> PASS"
    )

    workload_before = request("GET", "/api/departments")
    assert {item["dept_code"] for item in workload_before} == {
        "BBMP", "BESCOM", "BWSSB", "BTP", "GENERAL",
    }
    bbmp_before = next(item for item in workload_before if item["dept_code"] == "BBMP")
    assert bbmp_before["active_tickets"] > 0
    for item in workload_before:
        live = get_department_workload(database, item["dept_code"])
        assert item["active_tickets"] == live["active_tickets"]
        assert item["avg_resolution_hours"] == live["avg_resolution_hours"]
        assert item["workload_percentage"] == live["workload_percentage"]
        assert item["load_status"] == live["load_status"]
        assert item["workload_index"] == live["workload_index"]
        assert item["overloaded"] == live["overloaded"]
        independent_active = complaints_col.count_documents({
            "department": item["dept_code"],
            "status": {"$ne": "Resolved"},
            "is_duplicate": {"$ne": True},
        })
        assert item["active_tickets"] == independent_active
        expected_percentage = (
            round(item["active_tickets"] / item["max_capacity"] * 100, 1)
            if item["max_capacity"] > 0 else 0.0
        )
        assert item["workload_percentage"] == expected_percentage
        assert item["load_status"] == (
            "Normal" if expected_percentage < 70.0
            else "High" if expected_percentage < 100.0
            else "Overloaded"
        )
    assert [workload_status(value) for value in (69.9, 70.0, 99.9, 100.0)] == [
        "Normal", "High", "High", "Overloaded",
    ]
    print("Department load-status boundaries at 70% and 100% -> PASS")
    active_before_resolution = complaints_col.count_documents({
        "department": "BBMP",
        "status": {"$ne": "Resolved"},
        "is_duplicate": {"$ne": True},
    })
    request(
        "PATCH", f"/api/admin/complaints/{duplicate_parent_id}/status",
        {"status": "Resolved"}, headers=admin,
    )
    active_after_resolution = complaints_col.count_documents({
        "department": "BBMP",
        "status": {"$ne": "Resolved"},
        "is_duplicate": {"$ne": True},
    })
    assert active_after_resolution == active_before_resolution - 1
    bbmp_after = next(
        item for item in request("GET", "/api/departments")
        if item["dept_code"] == "BBMP"
    )
    assert bbmp_after["active_tickets"] == bbmp_before["active_tickets"] - 1
    print("Live workload excludes duplicate tickets and decrements on a real resolution -> PASS")
    resolved = list(complaints_col.find(
        {"department": "BBMP", "status": "Resolved"},
        {"created_at": 1, "resolved_at": 1},
    ))
    durations = [
        (item["resolved_at"] - item["created_at"]).total_seconds() / 3600
        for item in resolved if item.get("resolved_at") and item.get("created_at")
    ]
    expected_average = round(sum(durations) / len(durations), 2) if durations else 4.0
    assert bbmp_after["avg_resolution_hours"] == expected_average
    print("Resolved duration average independently recomputed in Python -> PASS")

    year = datetime.now(timezone.utc).year
    counter_id = f"complaints:{year}"

    def current_sequence():
        record = counters_col.find_one({"_id": counter_id})
        return record["sequence"] if record else None

    def insert_operations_ticket(
        label: str,
        *,
        deadline: datetime | None = None,
        sla_hours: int | None = None,
        status: str = "Open",
        escalation_level: int = 1,
    ) -> str:
        now = datetime.now(timezone.utc)
        created_at = now - timedelta(hours=4)
        ticket = Complaint(
            ticket_id=next_ticket_id(),
            original_text=f"OBJECTIVE 4 VERIFICATION: {label}",
            location_area=f"Verification Area {label}",
            citizen_selected_department="GENERAL",
            department="GENERAL",
            department_assignment_source="AI Routed",
            detected_language="English",
            english_summary=f"Verification report {label}.",
            category="Verification Issue",
            urgency_code="A1" if sla_hours else None,
            urgency_label="Urgent" if sla_hours else None,
            sla_hours=sla_hours,
            sla_deadline=deadline,
            triage_status="Completed",
            status=status,
            escalation_level=escalation_level,
            assigned_officer_role={
                1: "Junior Engineer (JE)",
                2: "Assistant Executive Engineer (AEE)",
                3: "Executive Engineer (EE)",
            }[escalation_level],
            escalated=escalation_level > 1,
            created_at=created_at,
            updated_at=created_at,
            resolved_at=now if status == "Resolved" else None,
        )
        complaints_col.insert_one(ticket.model_dump())
        return ticket.ticket_id

    # Exercise duplicate eligibility with one isolated fixture, never editing
    # pre-existing citizen records or replacing Atlas with a mock database.
    filter_fixture_id = insert_operations_ticket("duplicate eligibility filters")
    filter_area = f"Eligibility-{duplicate_run_marker}"
    filter_now = datetime.now(timezone.utc)
    complaints_col.update_one(
        {"ticket_id": filter_fixture_id},
        {"$set": {
            "location_area": filter_area,
            "category": "Unique Verification Category",
            "english_summary": "Sewage leaking from a damaged pipe",
            "created_at": filter_now,
        }},
    )
    filter_query = {
        "department": "GENERAL",
        "location_area": f" {filter_area.lower()} ",
        "category": "unique verification category",
        "english_summary": "Unrelated text.",
        "original_text": "Unrelated text.",
        "now_utc": filter_now,
    }
    assert find_duplicate_parent(database, **filter_query)["ticket_id"] == filter_fixture_id
    assert find_duplicate_parent(database, **{
        **filter_query, "location_area": f"Other-Zone-{duplicate_run_marker}",
    }) is None
    assert find_duplicate_parent(database, **{
        **filter_query, "category": None, "english_summary": "zzzzzzzzzzzzzzzzzzzz",
    }) is None
    for changes in (
        {"status": "Resolved"},
        {"is_duplicate": True},
        {"created_at": filter_now - timedelta(hours=73)},
        {"created_at": filter_now + timedelta(hours=1)},
        {"department": "BTP"},
    ):
        baseline = {
            "department": "GENERAL", "status": "Open",
            "is_duplicate": False, "created_at": filter_now,
        }
        complaints_col.update_one(
            {"ticket_id": filter_fixture_id}, {"$set": {**baseline, **changes}}
        )
        assert find_duplicate_parent(database, **filter_query) is None, changes
    complaints_col.update_one(
        {"ticket_id": filter_fixture_id},
        {"$set": {
            "department": "GENERAL", "status": "Resolved", "is_duplicate": False,
            "created_at": filter_now, "resolved_at": datetime.now(timezone.utc),
        }},
    )
    print("Duplicate filters: category, area, department, age, parent status and no chaining -> PASS")

    deadline = datetime.now(timezone.utc) - timedelta(hours=1)
    automatic_id = insert_operations_ticket(
        "automatic two-tier escalation", deadline=deadline, sla_hours=2
    )
    request("POST", "/api/admin/escalations/run", expected=401)
    request(
        "POST", "/api/admin/escalations/run", headers=wrong, expected=401
    )
    run_result = request(
        "POST", "/api/admin/escalations/run", headers=admin
    )
    assert run_result["checked"] >= 1
    assert run_result["escalated_count"] >= 1
    assert automatic_id in run_result["escalated_ticket_ids"]
    automatic_doc = complaints_col.find_one({"ticket_id": automatic_id}, {"_id": 0})
    assert automatic_doc["escalation_level"] == 2
    assert automatic_doc["assigned_officer_role"] == "Assistant Executive Engineer (AEE)"
    assert automatic_doc["escalated"] is True
    complaints_col.update_one(
        {"ticket_id": automatic_id},
        {"$set": {"sla_deadline": datetime.now(timezone.utc) - timedelta(hours=4)}},
    )
    second_run = request(
        "POST", "/api/admin/escalations/run", headers=admin
    )
    assert automatic_id in second_run["escalated_ticket_ids"]
    automatic_doc = complaints_col.find_one({"ticket_id": automatic_id}, {"_id": 0})
    assert automatic_doc["escalation_level"] == 3
    assert automatic_doc["assigned_officer_role"] == "Executive Engineer (EE)"
    assert automatic_doc["escalated"] is True
    null_sla_id = insert_operations_ticket(
        "null SLA default escalation",
        deadline=datetime.now(timezone.utc) - timedelta(hours=25),
        sla_hours=None,
    )
    no_downgrade_id = insert_operations_ticket(
        "never downgrade existing Level 3",
        deadline=datetime.now(timezone.utc) - timedelta(hours=1),
        sla_hours=2,
        escalation_level=3,
    )
    third_run = request("POST", "/api/admin/escalations/run", headers=admin)
    assert null_sla_id in third_run["escalated_ticket_ids"]
    null_sla_doc = complaints_col.find_one({"ticket_id": null_sla_id}, {"_id": 0})
    assert null_sla_doc["escalation_level"] == 3
    still_level3 = complaints_col.find_one({"ticket_id": no_downgrade_id}, {"_id": 0})
    assert still_level3["escalation_level"] == 3
    assert still_level3["assigned_officer_role"] == "Executive Engineer (EE)"
    print(
        "Automated SLA auth, Level 2/3 thresholds, 24h null-SLA rule, and no-downgrade -> PASS"
    )

    citizen_sync_id = insert_operations_ticket(
        "citizen-view automatic sync",
        deadline=datetime.now(timezone.utc) - timedelta(minutes=10),
        sla_hours=2,
    )
    citizen_sync = request("GET", f"/api/complaints/{citizen_sync_id}")
    assert citizen_sync["escalation_level"] == 2
    assert citizen_sync["assigned_officer_role"] == "Assistant Executive Engineer (AEE)"
    admin_sync_id = insert_operations_ticket(
        "admin-list automatic sync",
        deadline=datetime.now(timezone.utc) - timedelta(minutes=10),
        sla_hours=2,
    )
    admin_snapshot = request(
        "GET", "/api/admin/complaints", headers=admin, show=False
    )
    admin_sync = next(
        item for item in admin_snapshot if item["ticket_id"] == admin_sync_id
    )
    assert admin_sync["escalation_level"] == 2
    assert admin_sync["assigned_officer_role"] == "Assistant Executive Engineer (AEE)"
    print("Citizen ticket lookup and admin list auto-sync overdue escalation -> PASS")

    manual_id = insert_operations_ticket("manual escalation")
    manual_path = f"/api/admin/complaints/{manual_id}/escalate"
    request("POST", manual_path, expected=401)
    request("POST", manual_path, headers=wrong, expected=401)
    request(
        "POST", "/api/admin/complaints/CIV-0000-0000/escalate",
        headers=admin, expected=404,
    )
    manual_l2 = request("POST", manual_path, headers=admin)
    assert manual_l2["escalated"] is True
    assert manual_l2["ticket"]["escalation_level"] == 2
    assert manual_l2["ticket"]["assigned_officer_role"] == "Assistant Executive Engineer (AEE)"
    manual_l3 = request("POST", manual_path, headers=admin)
    assert manual_l3["ticket"]["escalation_level"] == 3
    assert manual_l3["ticket"]["assigned_officer_role"] == "Executive Engineer (EE)"
    request("POST", manual_path, headers=admin, expected=400)
    resolved_manual_id = insert_operations_ticket(
        "resolved manual escalation", status="Resolved"
    )
    request(
        "POST", f"/api/admin/complaints/{resolved_manual_id}/escalate",
        headers=admin, expected=400,
    )
    print("Manual escalation role ladder and 401/404/400 checks -> PASS")

    run_contract_id = insert_operations_ticket(
        "Part 2 escalation check contract",
        deadline=datetime.now(timezone.utc) - timedelta(minutes=5),
        sla_hours=12,
    )
    request("POST", "/api/admin/run-escalation-check", expected=401)
    request(
        "POST", "/api/admin/run-escalation-check", headers=wrong, expected=401
    )
    contract_run = request(
        "POST", "/api/admin/run-escalation-check", headers=admin
    )
    assert set(contract_run) == {"escalated_count", "ticket_ids"}
    assert isinstance(contract_run["escalated_count"], int)
    assert run_contract_id in contract_run["ticket_ids"]
    assert complaints_col.find_one(
        {"ticket_id": run_contract_id}, {"_id": 0}
    )["escalation_level"] == 2

    simulated_id = insert_operations_ticket(
        "Part 2 simulate SLA breach", sla_hours=12,
        deadline=datetime.now(timezone.utc) + timedelta(hours=12),
    )
    unrelated_simulation_id = insert_operations_ticket(
        "unrelated ticket during targeted SLA simulation",
        deadline=datetime.now(timezone.utc) - timedelta(minutes=5),
        sla_hours=12,
    )
    simulate_path = f"/api/admin/simulate-sla-breach/{simulated_id}"
    request("POST", simulate_path, expected=401)
    request("POST", simulate_path, headers=wrong, expected=401)
    request(
        "POST", "/api/admin/simulate-sla-breach/CIV-0000-0000",
        headers=admin, expected=404,
    )
    simulated = request("POST", simulate_path, headers=admin)
    assert set(simulated) == {"ticket"}
    assert set(simulated["ticket"]) == set(Complaint.model_fields)
    assert simulated["ticket"]["ticket_id"] == simulated_id
    assert simulated["ticket"]["escalation_level"] == 2
    unrelated_simulation_ticket = complaints_col.find_one(
        {"ticket_id": unrelated_simulation_id}, {"_id": 0}
    )
    assert unrelated_simulation_ticket["escalation_level"] == 1
    breached_deadline = datetime.fromisoformat(
        simulated["ticket"]["sla_deadline"].replace("Z", "+00:00")
    )
    assert breached_deadline < datetime.now(timezone.utc)
    max_level_id = insert_operations_ticket(
        "Part 2 simulate max escalation",
        escalation_level=3,
        deadline=datetime.now(timezone.utc) + timedelta(hours=1),
    )
    resolved_simulation_id = insert_operations_ticket(
        "Part 2 simulate resolved ticket",
        status="Resolved",
        deadline=datetime.now(timezone.utc) + timedelta(hours=1),
    )
    request(
        "POST", f"/api/admin/simulate-sla-breach/{max_level_id}",
        headers=admin, expected=400,
    )
    request(
        "POST", f"/api/admin/simulate-sla-breach/{resolved_simulation_id}",
        headers=admin, expected=400,
    )
    print("Part 2 escalation-check and SLA-breach simulation routes -> PASS")

    if live_ai_verified:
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
    else:
        print("Live Gemini gibberish/recipe gate -> BLOCKED because the provider is unavailable.")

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
    all_complaints = request("GET", "/api/admin/complaints", headers=admin, show=False)
    print(f"GET /api/admin/complaints -> HTTP 200; {len(all_complaints)} canonical records")
    all_ids = {ticket["ticket_id"] for ticket in all_complaints}
    assert set(accepted_ids).issubset(all_ids)
    created_times = [
        datetime.fromisoformat(ticket["created_at"].replace("Z", "+00:00"))
        for ticket in all_complaints
    ]
    assert created_times == sorted(created_times, reverse=True)
    assert all("_id" not in ticket for ticket in all_complaints)
    print("Admin login/list with valid and invalid credentials -> PASS")

    stats_path = "/api/admin/stats"
    request("GET", stats_path, expected=401)
    request("GET", stats_path, headers=wrong, expected=401)
    stats = request("GET", stats_path, headers=admin)
    assert stats["total_tickets"] == complaints_col.count_documents({})
    for field, status_value in (
        ("open_tickets", "Open"),
        ("in_progress_tickets", "In Progress"),
        ("resolved_tickets", "Resolved"),
    ):
        assert stats[field] == complaints_col.count_documents({"status": status_value})
    assert stats["critical_open_count"] == complaints_col.count_documents({
        "urgency_code": "E", "status": {"$ne": "Resolved"},
    })
    assert stats["duplicate_count"] == complaints_col.count_documents({"is_duplicate": True})
    assert stats["escalated_count"] == complaints_col.count_documents({"escalated": True})
    assert {item["department"] for item in stats["by_department"]} == {
        "BBMP", "BESCOM", "BWSSB", "BTP", "GENERAL",
    }
    for department_stat in stats["by_department"]:
        code = department_stat["department"]
        workload = get_department_workload(database, code)
        assert department_stat["count"] == complaints_col.count_documents({"department": code})
        assert department_stat["active"] == workload["active_tickets"]
        assert department_stat["workload_index"] == workload["workload_index"]
        assert department_stat["overloaded"] == workload["overloaded"]
    expected_urgency = {"E": "Critical", "A1": "High", "A2": "Medium", "A3": "Low"}
    assert [item["urgency_code"] for item in stats["by_urgency"]] == list(expected_urgency)
    for urgency_stat in stats["by_urgency"]:
        code = urgency_stat["urgency_code"]
        assert urgency_stat["urgency_label"] == expected_urgency[code]
        assert urgency_stat["count"] == complaints_col.count_documents({"urgency_code": code})

    filter_marker = f"Admin.Filter{datetime.now(timezone.utc):%Y%m%d%H%M%S%f}"
    filter_ticket_id = insert_operations_ticket(
        f"filtered list {filter_marker}", sla_hours=12,
    )
    complaints_col.update_one(
        {"ticket_id": filter_ticket_id},
        {"$set": {
            "original_text": f"Exact unique text {filter_marker}",
            "english_summary": f"Unique summary {filter_marker}",
            "location_area": f"Unique location {filter_marker}",
            "urgency_code": "A1",
        }},
    )
    by_department = request(
        "GET", "/api/admin/complaints?department=general",
        headers=admin, show=False,
    )
    assert by_department and all(item["department"] == "GENERAL" for item in by_department)
    by_urgency = request(
        "GET", "/api/admin/complaints?urgency_code=e",
        headers=admin, show=False,
    )
    assert by_urgency and all(item["urgency_code"] == "E" for item in by_urgency)
    by_status = request(
        "GET", "/api/admin/complaints?status=Resolved",
        headers=admin, show=False,
    )
    assert by_status and all(item["status"] == "Resolved" for item in by_status)
    by_query = request(
        "GET", f"/api/admin/complaints?q={quote(filter_marker.lower())}",
        headers=admin, show=False,
    )
    assert [item["ticket_id"] for item in by_query] == [filter_ticket_id]
    combined = request(
        "GET",
        f"/api/admin/complaints?department=general&urgency_code=a1&status=Open&q={quote(filter_marker.lower())}",
        headers=admin, show=False,
    )
    assert [item["ticket_id"] for item in combined] == [filter_ticket_id]
    full_filter_list = request("GET", "/api/admin/complaints", headers=admin, show=False)
    empty_filter_list = request(
        "GET",
        "/api/admin/complaints?department=%20&urgency_code=%20&status=%20&q=%20",
        headers=admin, show=False,
    )
    assert len(empty_filter_list) == len(full_filter_list)
    print("Admin live statistics and individually/combined filtered complaint listing -> PASS")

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
    mock_success_text = "A live electrical wire is down and sparking."
    mock_hindi_text = "There has been no water supply for two days."
    mock_rejection_text = "verify-only gibberish message 74629"
    with TestClient(app) as local_client:
        mocked_success_cases = (
            (
                mock_success_text,
                "Kannada",
                CivicTriageResult(
                    is_valid_civic_complaint=True,
                    rejection_reason=None,
                    detected_language="Kannada",
                    english_summary="A live electrical wire is down and sparking.",
                    department="BESCOM",
                    category="Live Wire Hazard",
                    urgency_code="E",
                ),
                "BESCOM",
                "Emergency",
                2,
            ),
            (
                mock_hindi_text,
                "Hindi",
                CivicTriageResult(
                    is_valid_civic_complaint=True,
                    rejection_reason=None,
                    detected_language="Hindi",
                    english_summary="There has been no water supply for two days.",
                    department="BWSSB",
                    category="Water Supply Disruption",
                    urgency_code="A1",
                ),
                "BWSSB",
                "Urgent",
                12,
            ),
        )
        for text, language, fake_triage, department, label, sla_hours in mocked_success_cases:
            with patch.object(
                complaints_routes, "run_ai_triage", return_value=fake_triage
            ):
                response = local_client.post("/api/complaints", json={
                    "text": text,
                    "location_area": (
                        f"Controlled {language} {duplicate_run_marker}"
                    ),
                    "department": "BBMP",
                    "selected_language": language,
                    "input_mode": "text",
                })
            assert response.status_code == 200, response.text
            data = response.json()
            ticket = data["ticket"]
            assert data["accepted"] is True
            assert ticket["department"] == department
            assert ticket["citizen_selected_department"] == "BBMP"
            assert ticket["department_assignment_source"] == "AI Routed"
            assert ticket["triage_status"] == "Completed"
            assert ticket["urgency_label"] == label
            assert ticket["sla_hours"] == sla_hours
            assert ticket["english_summary"] == fake_triage.english_summary
            assert ticket["original_text"] == text
            assert ticket["is_duplicate"] is False and ticket["duplicate_of"] is None
            assert ticket["escalation_level"] == 1 and ticket["escalated"] is False
            created = datetime.fromisoformat(ticket["created_at"].replace("Z", "+00:00"))
            deadline = datetime.fromisoformat(ticket["sla_deadline"].replace("Z", "+00:00"))
            assert (deadline - created).total_seconds() == sla_hours * 3600
            assert data["acknowledgement"] == get_localized_acknowledgement(
                language, ticket["ticket_id"], department
            )
            saved = complaints_col.find_one(
                {"ticket_id": ticket["ticket_id"]}, {"_id": 0}
            )
            assert saved and saved["department"] == department
            assert saved["selected_language"] == language
            assert saved["input_mode"] == "text"
            assert saved["english_summary"] == fake_triage.english_summary
            print("Controlled acknowledgement: " + data["acknowledgement"])
            print(f"Mocked structured {language} triage -> HTTP 200; SLA mapping and persistence PASS")

        for code, label, hours in (("A2", "Normal", 48), ("A3", "Low", 72)):
            sample = mocked_success_cases[0][2].model_copy(update={"urgency_code": code})
            with patch.object(complaints_routes, "run_ai_triage", return_value=sample):
                result = local_client.post("/api/complaints", json={
                    "text": "Verification of deterministic SLA assignment.",
                    "location_area": (
                        f"Controlled SLA {code} {duplicate_run_marker}"
                    ),
                })
            assert result.status_code == 200
            ticket = result.json()["ticket"]
            assert ticket["urgency_label"] == label and ticket["sla_hours"] == hours
            assert ticket["selected_language"] == "English" and ticket["input_mode"] == "text"
            assert ticket["citizen_selected_department"] == "GENERAL"
            assert result.json()["acknowledgement"] == get_localized_acknowledgement(
                "English", ticket["ticket_id"], ticket["department"]
            )
            print(f"Controlled {code} SLA mapping -> {label}/{hours}h; omitted metadata defaults -> PASS")

        rejected_before = complaints_col.count_documents({
            "original_text": mock_rejection_text,
        })
        sequence_before = current_sequence()
        fake_rejection = CivicTriageResult(
            is_valid_civic_complaint=False,
            rejection_reason="The message is not a civic complaint.",
            detected_language="English",
            english_summary="",
            department="GENERAL",
            category="Invalid Submission",
            urgency_code="A3",
        )
        with patch.object(
            complaints_routes, "run_ai_triage", return_value=fake_rejection
        ):
            rejected = local_client.post("/api/complaints", json={
                "text": mock_rejection_text,
                "department": "GENERAL",
            })
        assert rejected.status_code == 200
        assert rejected.json()["accepted"] is False
        assert rejected.json()["reason"] == fake_rejection.rejection_reason
        assert complaints_col.count_documents({
            "original_text": mock_rejection_text,
        }) == rejected_before
        assert current_sequence() == sequence_before
        print("Mocked invalid triage -> HTTP 200 rejected; no insert or counter increment -> PASS")
        for text in ("asdfghjkl 12345", "how to make masala dosa"):
            count = complaints_col.count_documents({})
            sequence = current_sequence()
            with patch.object(
                complaints_routes, "run_ai_triage", return_value=fake_rejection
            ):
                result = local_client.post("/api/complaints", json={"text": text})
            assert result.status_code == 200
            assert result.json() == {
                "accepted": False,
                "reason": fake_rejection.rejection_reason,
                "message": complaints_routes.INVALID_COMPLAINT_MESSAGE,
            }
            assert complaints_col.count_documents({}) == count
            assert current_sequence() == sequence
            print(f"Controlled rejection {text!r} -> HTTP 200; zero inserts/counter change PASS")

        with patch.object(
            complaints_routes, "run_ai_triage",
            side_effect=TimeoutError("simulated Gemini timeout"),
        ):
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
        for failure_case in ("missing key", "invalid output"):
            if failure_case == "missing key":
                failure_patch = patch.dict(os.environ, {"GEMINI_API_KEY": ""})
            else:
                failure_patch = patch("backend.ai_triage.genai.Client")
            with failure_patch as sdk_constructor:
                if failure_case == "invalid output":
                    sdk_constructor.return_value.models.generate_content.return_value = SimpleNamespace(
                        parsed={"department": "NOT_SEEDED"},
                        text=None,
                    )
                result = local_client.post("/api/complaints", json={
                    "text": "Verification fallback: broken public streetlight.",
                    "department": "BESCOM",
                })
            assert result.status_code == 200
            ticket = result.json()["ticket"]
            assert ticket["triage_status"] == "Fallback"
            assert ticket["department"] == ticket["citizen_selected_department"] == "BESCOM"
            assert ticket["english_summary"] is None and ticket["sla_hours"] is None
            assert complaints_col.find_one({"ticket_id": ticket["ticket_id"]}) is not None
            print(f"Controlled Gemini {failure_case} -> HTTP 200; persisted fallback PASS")

        with patch("backend.ai_triage.genai.Client") as sdk_constructor:
            sdk_constructor.return_value.models.generate_content.return_value = SimpleNamespace(
                parsed=mocked_success_cases[0][2], text=None,
            )
            with patch.dict(os.environ, {"GEMINI_API_KEY": "verification-only-placeholder"}):
                sdk_result = ai_triage.run_ai_triage("Wire hazard", "Bengaluru", "English", "BBMP")
            assert sdk_result.department == "BESCOM"
            options = sdk_constructor.call_args.kwargs["http_options"]
            assert options.timeout == 15_000
            assert options.retry_options.attempts == 1
            generate = sdk_constructor.return_value.models.generate_content
            assert generate.call_args.kwargs["model"] == ai_triage.MODEL_NAME
            assert generate.call_args.kwargs["config"].response_mime_type == "application/json"
            assert generate.call_args.kwargs["config"].response_schema == CivicTriageResult
            sdk_constructor.return_value.close.assert_called_once()
        print("Official SDK structured schema, configured model, single 15-second timeout -> PASS")
    print(
        "Simulated Gemini timeout fallback -> HTTP 200 accepted; saved citizen-routed "
        "ticket, Fallback status, AI/SLA fields null -> PASS"
    )

    if live_ai_verified:
        print(
            "PASS: Objective 1–5 checks; live Gemini routing/rejection, duplicates, "
            "department workload, admin stats/filters, escalation contracts, regressions, "
            "and fallback verified."
        )
    else:
        print(
            "PARTIAL: Objective 1–5 operational checks, regressions, mocked routing/gate, "
            "and fallback passed. Live Gemini triage/rejection remains unverified "
            "because calls failed or --skip-live-ai was selected."
        )
        raise SystemExit(2)


if __name__ == "__main__":
    main()
