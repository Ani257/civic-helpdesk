"""Objective 1 API.

Install: pip install -r requirements.txt
Local: uvicorn backend.main:app --reload --port 8000
Hosted: uvicorn backend.main:app --host 0.0.0.0 --port 8000
"""

import logging
from contextlib import asynccontextmanager
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from pymongo.errors import PyMongoError
from starlette.staticfiles import StaticFiles
from starlette.concurrency import run_in_threadpool

load_dotenv()

from backend.database import client, ping_database
from backend.routes import admin, complaints, departments
from backend.seed import seed_departments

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
app.include_router(departments.router)

FRONTEND_DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"
FRONTEND_INDEX = FRONTEND_DIST / "index.html"


@app.exception_handler(PyMongoError)
async def database_error_handler(request, exc):
    # Never send driver exceptions or connection strings to clients or logs.
    return JSONResponse(status_code=503, content={"detail": "Database unavailable"})


@app.get("/api/health", tags=["System"])
def health():
    ping_database()
    return {"status": "ok", "database": "connected"}


def configure_spa_serving(application: FastAPI, dist_dir: Path) -> bool:
    """Mount a built frontend if present; otherwise leave the API-only app intact."""
    index_file = dist_dir / "index.html"
    if not index_file.is_file():
        return False
    assets_dir = dist_dir / "assets"
    if assets_dir.is_dir():
        application.mount(
            "/assets",
            StaticFiles(directory=str(assets_dir)),
            name="frontend-assets",
        )

    def serve_spa(path: str):
        if path == "api" or path.startswith("api/"):
            return JSONResponse(status_code=404, content={"detail": "Not Found"})
        return FileResponse(index_file)

    application.add_api_route(
        "/{path:path}",
        serve_spa,
        methods=["GET"],
        include_in_schema=False,
    )
    return True


configure_spa_serving(app, FRONTEND_DIST)
