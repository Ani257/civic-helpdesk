"""Idempotent department initialization; existing department data is preserved."""

from backend.database import departments_col, ensure_indexes

DEPARTMENTS = (
    ("BBMP", "Bruhat Bengaluru Mahanagara Palike",
     "Roads, potholes, garbage, drainage, footpaths, trees"),
    ("BESCOM", "Bengaluru Electricity Supply Company",
     "Power cuts, fallen electric wires, transformer sparks, streetlights"),
    ("BWSSB", "Bangalore Water Supply and Sewerage Board",
     "Water supply, pipe leaks, sewage overflow, water contamination"),
    ("BTP", "Bengaluru Traffic Police",
     "Traffic signals, traffic hazards, road obstructions"),
    ("GENERAL", "General Civic Services", "Other public civic issues"),
)


def seed_departments() -> None:
    ensure_indexes()
    for code, name, description in DEPARTMENTS:
        departments_col.update_one(
            {"dept_code": code},
            {"$setOnInsert": {
                "dept_code": code,
                "name": name,
                "description": description,
                "max_capacity": 20,
                "active_tickets": 0,
                "avg_resolution_hours": 4.0,
            }},
            upsert=True,
        )
