# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Civic Helpdesk backend API for a Mini Project (5th Sem CSE). Built with FastAPI, MongoDB Atlas (PyMongo), and Pydantic v2. The API handles citizen complaint submission, ticket lookup, and admin operations (status updates, listing) protected by a passcode.

## Commands

**Install dependencies:**
```bash
pip install -r requirements.txt
```

**Run locally (with reload):**
```bash
uvicorn backend.main:app --reload --port 8000
```

**Run hosted (production):**
```bash
uvicorn backend.main:app --host 0.0.0.0 --port 8000
```

**Run integration verification (requires MONGODB_URI and ADMIN_PASSCODE):**
```bash
python -m backend.verify http://localhost:8000
```

**Seed departments (idempotent):**
```bash
python -m backend.seed
```

## Architecture

### Key Components

- **`backend/main.py`** — FastAPI app with lifespan for DB seeding, CORS middleware, global PyMongo error handler, health check, and departments listing
- **`backend/database.py`** — MongoDB Atlas client, collections, `ping_database()`, `ensure_indexes()`, and atomic ticket ID generation (`CIV-YYYY-NNNN`)
- **`backend/models.py`** — Pydantic v2 models: `ComplaintSubmission`, `Complaint`, `ComplaintAccepted`, `StatusUpdate`, `ComplaintUpdated`, `AdminLogin`, `Department`
- **`backend/routes/complaints.py`** — POST `/api/complaints` (submit), GET `/api/complaints/{ticket_id}` (lookup)
- **`backend/routes/admin.py`** — Passcode-protected admin routes: POST `/api/admin/login`, GET `/api/admin/complaints`, PATCH `/api/admin/complaints/{ticket_id}/status`
- **`backend/seed.py`** — Idempotent department seeding (5 departments: BBMP, BESCOM, BWSSB, BTP, GENERAL)
- **`backend/verify.py`** — Comprehensive integration test creating 5 verification complaints, testing all endpoints, concurrency, and error cases

### Data Flow

1. Citizen submits complaint → `POST /api/complaints` → generates ticket ID (`next_ticket_id()`) → stores in MongoDB → returns `ComplaintAccepted`
2. Admin authenticates via `X-Admin-Passcode` header or `POST /api/admin/login`
3. Admin lists all complaints → `GET /api/admin/complaints` (sorted by `created_at` desc)
4. Admin updates status → `PATCH /api/admin/complaints/{ticket_id}/status` → auto-sets `resolved_at` when status = "Resolved"

### Configuration

Environment variables (`.env`):
- `MONGODB_URI` — MongoDB Atlas connection string (required)
- `ADMIN_PASSCODE` — Admin passcode (required for admin routes)

### Database Schema

**Complaints collection** — Unique index on `ticket_id`
- Fields: `ticket_id`, `original_text`, `location_area`, `citizen_selected_department`, `department`, `department_assignment_source`, `selected_language`, `input_mode`, `detected_language`, `english_summary`, `category`, `urgency_code`, `urgency_label`, `sla_hours`, `sla_deadline`, `triage_status`, `status` (Open/In Progress/Resolved), `is_duplicate`, `duplicate_of`, `escalation_level`, `assigned_officer_role`, `escalated`, `created_at`, `updated_at`, `resolved_at`

**Departments collection** — Unique index on `dept_code`
- Fields: `dept_code`, `name`, `description`, `max_capacity`, `active_tickets`, `avg_resolution_hours`

**Counters collection** — For atomic ticket ID sequence per year

### Verification Script

`backend/verify.py` runs live integration checks against a running API. It:
1. Verifies health and departments endpoints
2. Tests idempotent reseeding
3. Creates a complaint, validates all fields
4. Tests admin auth (valid/invalid passcode)
5. Tests status transitions (Open → Resolved → Open → In Progress → Resolved)
6. Tests 404, 405, 422 error cases
7. Tests concurrent POST requests (4 parallel) for unique ticket IDs
8. Verifies MongoDB unique indexes
9. Tests missing ADMIN_PASSCODE fails closed (HTTP 500)

Run with: `python -m backend.verify <base_url>`