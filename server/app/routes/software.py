from fastapi import APIRouter, Depends, HTTPException, status, Query
from typing import List
from .. import database
from ..auth import get_current_user
from ..models import SoftwareCreate, SoftwareUpdate, SoftwareResponse, SoftwareStats

router = APIRouter(prefix="/api/software", tags=["software"])


@router.get("", response_model=List[SoftwareResponse])
def list_software(current_user: dict = Depends(get_current_user)):
    software = database.execute_query_all(
        "SELECT * FROM software ORDER BY created_at DESC"
    )
    return software or []


@router.post("", response_model=SoftwareResponse, status_code=status.HTTP_201_CREATED)
def create_software(
    software: SoftwareCreate, current_user: dict = Depends(get_current_user)
):
    if current_user["role"] not in ["admin", "developer"]:
        raise HTTPException(status_code=403, detail="Only admins can create software")

    software_id = database.execute_insert(
        "INSERT INTO software (name, version, description, platform) VALUES (%s, %s, %s, %s)",
        (software.name, software.version, software.description, software.platform),
    )
    result = database.execute_query_one(
        "SELECT * FROM software WHERE id = %s", (software_id,)
    )
    return result


# IMPORTANT: keep above /{software_id} per route-ordering trap.
# Phase 16-01 / D-81 — FastAPI matches routes in source order; if /stats is
# declared after /{software_id} it gets matched as software_id="stats" → 404.
@router.get("/stats", response_model=List[SoftwareStats])
def get_software_stats(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin role required")
    rows = database.execute_query_all(
        "SELECT * FROM software_ticket_stats ORDER BY total_tickets DESC"
    )
    return rows or []


@router.get("/{software_id}", response_model=SoftwareResponse)
def get_software(software_id: int, current_user: dict = Depends(get_current_user)):
    software = database.execute_query_one(
        "SELECT * FROM software WHERE id = %s", (software_id,)
    )
    if not software:
        raise HTTPException(status_code=404, detail="Software not found")
    return software


@router.put("/{software_id}", response_model=SoftwareResponse)
def update_software(
    software_id: int,
    software: SoftwareUpdate,
    current_user: dict = Depends(get_current_user),
):
    if current_user["role"] not in ["admin", "developer"]:
        raise HTTPException(status_code=403, detail="Only admins can update software")

    existing = database.execute_query_one(
        "SELECT id FROM software WHERE id = %s", (software_id,)
    )
    if not existing:
        raise HTTPException(status_code=404, detail="Software not found")

    updates = []
    params = []
    if software.name is not None:
        updates.append("name = %s")
        params.append(software.name)
    if software.version is not None:
        updates.append("version = %s")
        params.append(software.version)
    if software.description is not None:
        updates.append("description = %s")
        params.append(software.description)
    if software.platform is not None:
        updates.append("platform = %s")
        params.append(software.platform)

    if updates:
        params.append(software_id)
        database.execute_update(
            f"UPDATE software SET {', '.join(updates)} WHERE id = %s",
            tuple(params),
        )

    result = database.execute_query_one(
        "SELECT * FROM software WHERE id = %s", (software_id,)
    )
    return result


@router.delete("/{software_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_software(software_id: int, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Only admins can delete software")

    existing = database.execute_query_one(
        "SELECT id FROM software WHERE id = %s", (software_id,)
    )
    if not existing:
        raise HTTPException(status_code=404, detail="Software not found")

    database.execute_update(
        "DELETE FROM software WHERE id = %s", (software_id,)
    )
    return None
