from fastapi import APIRouter, HTTPException, status, Depends, Request
from fastapi.security import OAuth2PasswordRequestForm
from slowapi import Limiter
from slowapi.util import get_remote_address
from .. import database
from ..auth import get_password_hash, verify_password, create_access_token
from ..models import UserCreate, UserResponse, Token

limiter = Limiter(key_func=get_remote_address)

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post(
    "/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED
)
@limiter.limit("3/hour")
def register(request: Request, user: UserCreate):
    existing = database.execute_query_one(
        "SELECT id FROM users WHERE username = %s OR email = %s",
        (user.username, user.email),
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username or email already registered",
        )

    password_hash = get_password_hash(user.password)

    user_id = database.execute_insert(
        """INSERT INTO users
               (username, email, password_hash, full_name, role, department, phone)
           VALUES (%s, %s, %s, %s, %s, %s, %s)""",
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

    return database.execute_query_one(
        """SELECT id, username, email, full_name, role, department, phone, created_at
             FROM users WHERE id = %s""",
        (user_id,),
    )


@router.post("/login", response_model=Token)
@limiter.limit("5/minute")
def login(request: Request, form_data: OAuth2PasswordRequestForm = Depends()):
    user = database.execute_query_one(
        "SELECT id, username, password_hash FROM users WHERE username = %s",
        (form_data.username,),
    )
    if not user or not verify_password(form_data.password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    access_token = create_access_token(data={"sub": str(user["id"])})
    return {"access_token": access_token, "token_type": "bearer"}
