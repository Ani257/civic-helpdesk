"""MongoDB Atlas connection and shared collections."""

import os
from datetime import datetime, timezone

from dotenv import load_dotenv
from pymongo import MongoClient, ReturnDocument
from pymongo.errors import DuplicateKeyError

load_dotenv()

mongodb_uri = os.getenv("MONGODB_URI")
if not mongodb_uri or not mongodb_uri.strip():
    raise RuntimeError("MONGODB_URI is required. Set it in the environment or a local .env file.")

client = MongoClient(
    mongodb_uri,
    tz_aware=True,
    serverSelectionTimeoutMS=5000,
    connectTimeoutMS=5000,
    socketTimeoutMS=10000,
)
database = client["civic_helpdesk"]
complaints_col = database["complaints"]
departments_col = database["departments"]
counters_col = database["counters"]


def ping_database() -> None:
    """Raise a PyMongo error if the real Atlas connection is unavailable."""
    client.admin.command("ping")


def ensure_indexes() -> None:
    complaints_col.create_index("ticket_id", unique=True)
    departments_col.create_index("dept_code", unique=True)


def next_ticket_id() -> str:
    """Allocate a sequence atomically; gaps are allowed, reuse is not."""
    year = datetime.now(timezone.utc).year
    counter_id = f"complaints:{year}"
    try:
        counters_col.update_one(
            {"_id": counter_id},
            {"$setOnInsert": {"sequence": 1000}},
            upsert=True,
        )
    except DuplicateKeyError:
        # A concurrent first request may have initialized the same counter.
        pass
    counter = counters_col.find_one_and_update(
        {"_id": counter_id},
        {"$inc": {"sequence": 1}},
        return_document=ReturnDocument.AFTER,
    )
    if counter is None:
        raise RuntimeError("Ticket counter could not be allocated.")
    return f"CIV-{year}-{counter['sequence']:04d}"
