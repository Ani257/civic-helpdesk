"""Live Objective 1–3 integration checks against the running API and Atlas.

Run: python -m backend.verify https://your-api-host
Creates synthetic complaint records in Atlas; rejected requests must not create
records. Use --skip-live-ai to run regression and controlled AI-response checks
without calling an unavailable provider. Exit 2 means live AI remains unverified.
"""

import json
import os
import sys
from datetime import datetime, timezone
from types import SimpleNamespace
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from unittest.mock import patch

from fastapi.testclient import TestClient

from backend.ai_triage import CivicTriageResult
from backend import ai_triage
from backend.database import complaints_col, counters_col, departments_col
from backend.localization import get_localized_acknowledgement
from backend.main import app
from backend.models import Complaint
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

    year = datetime.now(timezone.utc).year
    counter_id = f"complaints:{year}"

    def current_sequence():
        record = counters_col.find_one({"_id": counter_id})
        return record["sequence"] if record else None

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
            "PASS: Objective 1–3 checks; live Gemini routing/rejection, regression, "
            "mocked deterministic mapping, and fallback verified."
        )
    else:
        print(
            "PARTIAL: Objective 1–2 regressions plus mocked routing/gate and simulated "
            "fallback passed. Live Gemini triage/rejection remains unverified "
            "because calls failed or --skip-live-ai was selected."
        )
        raise SystemExit(2)


if __name__ == "__main__":
    main()
