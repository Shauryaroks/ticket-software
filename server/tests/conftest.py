import pytest
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi.testclient import TestClient
from app.main import app
from app.database import execute_query_one, execute_insert
from app.auth import create_access_token, get_password_hash


@pytest.fixture(scope="function")
def client():
    """TestClient fixture - provides FastAPI test client"""
    return TestClient(app)


@pytest.fixture(scope="function")
def test_user():
    """Create test user in database - relies on existing test user or creates one"""
    password_hash = get_password_hash("testpass123")
    try:
        user_id = execute_insert(
            """INSERT INTO users (username, email, password_hash, full_name, role, department)
               VALUES (%s, %s, %s, %s, %s, %s)""",
            (
                "testuser",
                "test@example.com",
                password_hash,
                "Test User",
                "employee",
                "IT",
            ),
        )
    except:
        existing = execute_query_one("SELECT id FROM users WHERE username = 'testuser'")
        user_id = existing["id"] if existing else None

    yield {"id": user_id, "username": "testuser", "email": "test@example.com"}


@pytest.fixture(scope="function")
def auth_token(test_user):
    """Generate JWT token for test user"""
    token = create_access_token({"sub": str(test_user["id"]), "role": "employee"})
    return token


@pytest.fixture(scope="function")
def auth_headers(auth_token):
    """Authorization headers with Bearer token"""
    return {"Authorization": f"Bearer {auth_token}"}


# ---------------------------------------------------------------------------
# Phase 10 / TST-09 + FIX-05 — admin / employee fixtures for the v2 regression
# suite. Session-scoped because token generation hits no rate-limited endpoint
# and the JWTs are stable for the whole test run. We mint tokens via
# `create_access_token` directly (no login round-trip) so we never trip the
# slowapi 5/minute limit on /api/auth/login and we don't need the password of
# any non-admin seed user.
# ---------------------------------------------------------------------------


@pytest.fixture(scope="session")
def admin_user():
    """Returns the seeded admin user row. Read-only — does not mutate state."""
    from app.database import execute_query_one
    row = execute_query_one(
        "SELECT id, username, email, full_name, role, department, phone FROM users WHERE username = 'admin'"
    )
    assert row is not None, "Seeded admin user missing — DB not initialized correctly"
    assert row["role"] == "admin", f"Expected admin role, got {row['role']!r}"
    return row


@pytest.fixture(scope="session")
def employee_user():
    """Returns a seeded non-admin user row. Used for 403 assertions on /api/stats."""
    from app.database import execute_query_one
    # Try the conftest-seeded testuser first; fall back to any non-admin.
    row = execute_query_one(
        "SELECT id, username, email, full_name, role, department, phone "
        "FROM users WHERE role IN ('employee', 'developer') ORDER BY id LIMIT 1"
    )
    assert row is not None, "No non-admin users in DB — TestStatsAuth 403 test cannot run"
    assert row["role"] != "admin"
    return row


@pytest.fixture(scope="session")
def admin_token(admin_user):
    """JWT for the seeded admin. Reused across tests to avoid hitting login rate limit (5/min)."""
    return create_access_token({"sub": str(admin_user["id"])})


@pytest.fixture(scope="session")
def employee_token(employee_user):
    """JWT for a non-admin user. The auth gate re-reads role from DB inside
    get_current_user, so the JWT only needs a valid sub claim."""
    return create_access_token({"sub": str(employee_user["id"])})


@pytest.fixture(scope="session")
def admin_headers(admin_token):
    return {"Authorization": f"Bearer {admin_token}"}


@pytest.fixture(scope="session")
def employee_headers(employee_token):
    return {"Authorization": f"Bearer {employee_token}"}
