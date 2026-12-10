"""Live department workload endpoint."""

from fastapi import APIRouter, HTTPException

from backend.database import database, departments_col
from backend.models import Department
from backend.operations import get_department_workload
from backend.seed import DEPARTMENTS

router = APIRouter(tags=["Departments"])


@router.get("/api/departments", response_model=list[Department])
def list_departments() -> list[Department]:
    departments = []
    for dept_code, _, _ in DEPARTMENTS:
        record = departments_col.find_one({"dept_code": dept_code}, {"_id": 0})
        if record is None:
            raise HTTPException(status_code=503, detail="Department data unavailable")
        record.update(get_department_workload(database, dept_code))
        departments.append(Department.model_validate(record))
    return departments
