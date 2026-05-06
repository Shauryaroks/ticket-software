from contextlib import asynccontextmanager
from fastapi import FastAPI, Depends, Request, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware
from slowapi import Limiter
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from .routes import auth, users, software, developers, tickets, history
from .auth import get_current_user

limiter = Limiter(key_func=get_remote_address)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: initialize DB schema with tenacity retry (Phase 11 / FIX-07)
    # Decorated init_db() handles MySQL boot-ordering races; lifespan replaces
    # the deprecated bare module-import init pattern (D-26, D-27).
    from . import database
    database.init_db()
    yield
    # Shutdown: nothing to clean up — connection_pool is lazy and the
    # process-exit path closes outstanding sockets via mysql-connector.


app = FastAPI(
    title="Ticket Software API",
    version="1.0.0",
    description="Backend API for Software Issue Ticket Tracking System with JWT authentication",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    lifespan=lifespan,
)


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Strict-Transport-Security"] = (
            "max-age=31536000; includeSubDomains"
        )
        return response


app.add_middleware(SecurityHeadersMiddleware)

app.state.limiter = limiter


@app.exception_handler(RateLimitExceeded)
async def rate_limit_handler(request: Request, exc: RateLimitExceeded):
    return JSONResponse(
        status_code=429,
        content={"detail": "Rate limit exceeded"},
        headers={"Retry-After": str(exc.detail)},
    )


app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(auth.router)
app.include_router(users.router)
app.include_router(software.router)
app.include_router(developers.router)
app.include_router(tickets.router)
app.include_router(history.router)


@app.get("/api/health")
def health_check():
    return {"status": "healthy", "service": "ticket-software-api"}


@app.get("/api/stats")
def get_stats(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin role required")

    from . import database

    def _count(sql: str) -> int:
        row = database.execute_query_one(sql)
        return (row or {}).get("count", 0)

    return {
        "total_tickets":       _count("SELECT COUNT(*) as count FROM tickets"),
        "open_tickets":        _count("SELECT COUNT(*) as count FROM tickets WHERE status = 'open'"),
        "in_progress_tickets": _count("SELECT COUNT(*) as count FROM tickets WHERE status = 'in_progress'"),
        "resolved_tickets":    _count("SELECT COUNT(*) as count FROM tickets WHERE status = 'resolved'"),
        "total_software":      _count("SELECT COUNT(*) as count FROM software"),
        "total_developers":    _count("SELECT COUNT(*) as count FROM developers"),
        "total_users":         _count("SELECT COUNT(*) as count FROM users"),
    }
