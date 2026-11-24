"""Objective 1 API.

Install: pip install -r requirements.txt
Local: uvicorn backend.main:app --reload --port 8000
Hosted: uvicorn backend.main:app --host 0.0.0.0 --port 8000
"""

import logging
from contextlib import asynccontextmanager

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pymongo.errors import PyMongoError
from starlette.concurrency import run_in_threadpool

load_dotenv()

from backend.database import client, departments_col, ping_database
from backend.models import Department
from backend.routes import admin, complaints
from backend.seed import DEPARTMENTS, seed_departments

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        await run_in_threadpool(seed_departments)
    except PyMongoError:
        # Keep health/docs reachable without masking a real database failure.
        logger.error("MongoDB startup initialization failed; check Atlas connectivity and permissions.")
    try:
        yield
    finally:
        client.close()


app = FastAPI(title="Civic Helpdesk — Objective 1", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(complaints.router)
app.include_router(admin.router)


@app.exception_handler(PyMongoError)
async def database_error_handler(request, exc):
    # Never send driver exceptions or connection strings to clients or logs.
    return JSONResponse(status_code=503, content={"detail": "Database unavailable"})


@app.get("/api/health", tags=["System"])
def health():
    ping_database()
    return {"status": "ok", "database": "connected"}


@app.get("/api/departments", response_model=list[Department], tags=["System"])
def departments():
    codes = [department[0] for department in DEPARTMENTS]
    return list(departments_col.find({"dept_code": {"$in": codes}}, {"_id": 0}))
