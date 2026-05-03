from fastapi import APIRouter, Depends, HTTPException, status
from typing import List
from .. import database
from ..auth import get_current_user
from ..models import UserCreate, UserUpdate, UserResponse, UserRole

router = APIRouter(prefix="/api/users", tags=["users"])


@router.get("", response_model=List[UserResponse])
def list_users(
    role: str = None,
    department: str = None,
    current_user: dict = Depends(get_current_user),
):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Only admins can list all users")

    query = "SELECT * FROM users WHERE 1=1"
    params = []

    if role:
        query += " AND role = %s"
        params.append(role)
    if department:
        query += " AND department = %s"
        params.append(department)

    query += " ORDER BY created_at DESC"

    users = database.execute_query_all(query, tuple(params) if params else None)
    return users or []


@router.get("/me", response_model=UserResponse)
def get_current_user_info(current_user: dict = Depends(get_current_user)):
    return current_user


@router.post("", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(user: UserCreate):
    existing = database.execute_query_one(
        "SELECT id FROM users WHERE username = %s OR email = %s",
        (user.username, user.email),
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username or email already registered",
        )

    from ..auth import get_password_hash

    password_hash = get_password_hash(user.password)

    user_id = database.execute_insert(
        "INSERT INTO users (username, email, password_hash, full_name, role, department, phone) VALUES (%s, %s, %s, %s, %s, %s, %s)",
        (
            user.username,
            user.email,
            password_hash,
            user.full_name,
            user.role.value if user.role else "employee",
            user.department,
            user.phone,
        ),
    )

    result = database.execute_query_one(
        "SELECT id, username, email, full_name, role, department, phone, created_at FROM users WHERE id = %s",
        (user_id,),
    )
    return result


@router.get("/{user_id}", response_model=UserResponse)
def get_user(user_id: int, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin" and current_user["id"] != user_id:
        raise HTTPException(status_code=403, detail="Access denied")

    user = database.execute_query_one(
        "SELECT id, username, email, full_name, role, department, phone, created_at FROM users WHERE id = %s",
        (user_id,),
    )
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


@router.put("/{user_id}", response_model=UserResponse)
def update_user(
    user_id: int, user: UserUpdate, current_user: dict = Depends(get_current_user)
):
    if current_user["role"] != "admin" and current_user["id"] != user_id:
        raise HTTPException(status_code=403, detail="Access denied")

    existing = database.execute_query_one("SELECT id FROM users WHERE id = %s", (user_id,))
    if not existing:
        raise HTTPException(status_code=404, detail="User not found")

    updates = []
    params = []
    if user.full_name is not None:
        updates.append("full_name = %s")
        params.append(user.full_name)
    if user.department is not None:
        updates.append("department = %s")
        params.append(user.department)
    if user.phone is not None:
        updates.append("phone = %s")
        params.append(user.phone)
    if user.role is not None and current_user["role"] == "admin":
        updates.append("role = %s")
        params.append(user.role.value)

    if updates:
        params.append(user_id)
        database.execute_update(
            f"UPDATE users SET {', '.join(updates)} WHERE id = %s",
            tuple(params),
        )

    result = database.execute_query_one(
        "SELECT id, username, email, full_name, role, department, phone, created_at FROM users WHERE id = %s",
        (user_id,),
    )
    return result
