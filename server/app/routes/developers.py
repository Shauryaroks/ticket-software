from fastapi import APIRouter, Depends, HTTPException, status, Query
from typing import List
from .. import database
from ..auth import get_current_user
from ..models import (
    DeveloperCreate,
    DeveloperUpdate,
    DeveloperResponse,
    DeveloperWorkload,
)

router = APIRouter(prefix="/api/developers", tags=["developers"])


@router.get("", response_model=List[DeveloperResponse])
def list_developers(
    status: str = Query(None), current_user: dict = Depends(get_current_user)
):
    query = """
        SELECT d.*, u.full_name as user_name, u.email as user_email 
        FROM developers d 
        JOIN users u ON d.user_id = u.id 
        WHERE 1=1
    """
    params = []
    if status:
        query += " AND d.status = %s"
        params.append(status)
    query += " ORDER BY d.created_at DESC"

    developers = database.execute_query_all(
        query, tuple(params) if params else None
    )
    return developers or []


@router.post("", response_model=DeveloperResponse, status_code=status.HTTP_201_CREATED)
def create_developer(
    developer: DeveloperCreate, current_user: dict = Depends(get_current_user)
):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Only admins can create developers")

    user = database.execute_query_one(
        "SELECT id, role FROM users WHERE id = %s", (developer.user_id,)
    )
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if user["role"] != "developer":
        database.execute_update(
            "UPDATE users SET role = 'developer' WHERE id = %s",
            (developer.user_id,),
        )

    existing = database.execute_query_one(
        "SELECT id FROM developers WHERE user_id = %s", (developer.user_id,)
    )
    if existing:
        raise HTTPException(
            status_code=400, detail="Developer already exists for this user"
        )

    dev_id = database.execute_insert(
        "INSERT INTO developers (user_id, skill_set, experience_years, status) VALUES (%s, %s, %s, %s)",
        (
            developer.user_id,
            developer.skill_set,
            developer.experience_years,
            developer.status.value,
        ),
    )

    result = database.execute_query_one(
        """
        SELECT d.*, u.full_name as user_name, u.email as user_email
        FROM developers d
        JOIN users u ON d.user_id = u.id
        WHERE d.id = %s
    """,
        (dev_id,),
    )
    return result


@router.get("/workload", response_model=List[DeveloperWorkload])
def get_developer_workload(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Only admins can view workload")

    workload = database.execute_query_all("SELECT * FROM developer_workload")
    return workload or []


@router.get("/me")
def get_my_developer_record(current_user: dict = Depends(get_current_user)):
    """Return the developer row for the authenticated user, or 404 if none.

    Used by UI-02 (Phase 14-03) to resolve developer_id for the Claim button.
    Phase 14-01 / FG-3 — solves the developers.id vs users.id mapping problem.
    """
    row = database.execute_query_one(
        """
        SELECT d.*, u.full_name as user_name, u.email as user_email
        FROM developers d
        JOIN users u ON d.user_id = u.id
        WHERE d.user_id = %s
        """,
        (current_user["id"],),
    )
    if not row:
        raise HTTPException(status_code=404, detail="No developer record for current user")
    return row


@router.get("/{developer_id}", response_model=DeveloperResponse)
def get_developer(developer_id: int, current_user: dict = Depends(get_current_user)):
    developer = database.execute_query_one(
        """
        SELECT d.*, u.full_name as user_name, u.email as user_email
        FROM developers d
        JOIN users u ON d.user_id = u.id
        WHERE d.id = %s
    """,
        (developer_id,),
    )
    if not developer:
        raise HTTPException(status_code=404, detail="Developer not found")
    return developer


@router.put("/{developer_id}", response_model=DeveloperResponse)
def update_developer(
    developer_id: int,
    developer: DeveloperUpdate,
    current_user: dict = Depends(get_current_user),
):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Only admins can update developers")

    existing = database.execute_query_one(
        "SELECT id FROM developers WHERE id = %s", (developer_id,)
    )
    if not existing:
        raise HTTPException(status_code=404, detail="Developer not found")

    updates = []
    params = []
    if developer.skill_set is not None:
        updates.append("skill_set = %s")
        params.append(developer.skill_set)
    if developer.experience_years is not None:
        updates.append("experience_years = %s")
        params.append(developer.experience_years)
    if developer.status is not None:
        updates.append("status = %s")
        params.append(developer.status.value)

    if updates:
        params.append(developer_id)
        database.execute_update(
            f"UPDATE developers SET {', '.join(updates)} WHERE id = %s",
            tuple(params),
        )

    result = database.execute_query_one(
        """
        SELECT d.*, u.full_name as user_name, u.email as user_email
        FROM developers d
        JOIN users u ON d.user_id = u.id
        WHERE d.id = %s
    """,
        (developer_id,),
    )
    return result


@router.delete("/{developer_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_developer(developer_id: int, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Only admins can delete developers")

    existing = database.execute_query_one(
        "SELECT id, user_id FROM developers WHERE id = %s", (developer_id,)
    )
    if not existing:
        raise HTTPException(status_code=404, detail="Developer not found")

    database.execute_update(
        "DELETE FROM developers WHERE id = %s", (developer_id,)
    )

    database.execute_update(
        "UPDATE users SET role = 'employee' WHERE id = %s",
        (existing["user_id"],),
    )
    return None
