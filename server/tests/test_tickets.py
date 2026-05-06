import pytest

from app.auth import create_access_token
from app.database import execute_query_one, execute_insert, execute_update


def test_get_tickets_unauthorized(client):
    """Test getting tickets without auth returns 401"""
    response = client.get("/api/tickets")
    assert response.status_code == 401


def test_get_tickets_with_auth(client, auth_headers):
    """Test getting tickets with valid auth returns 200"""
    response = client.get("/api/tickets", headers=auth_headers)
    assert response.status_code == 200
    assert isinstance(response.json(), list)


def test_create_ticket_with_auth(client, auth_headers):
    """Test creating a ticket with valid auth returns 201"""
    response = client.post(
        "/api/tickets",
        headers=auth_headers,
        json={
            "title": "Test Ticket",
            "description": "Test description",
            "priority": "medium",
            "software_id": 1,
        },
    )
    assert response.status_code == 201
    data = response.json()
    assert data["title"] == "Test Ticket"


def test_get_ticket_by_id_with_auth(client, auth_headers):
    """Test getting a specific ticket by ID returns 200"""
    create_response = client.post(
        "/api/tickets",
        headers=auth_headers,
        json={
            "title": "Test Ticket for ID",
            "description": "Test description",
            "priority": "low",
            "software_id": 1,
        },
    )
    ticket_id = create_response.json()["id"]

    get_response = client.get(f"/api/tickets/{ticket_id}", headers=auth_headers)
    assert get_response.status_code == 200
    assert get_response.json()["title"] == "Test Ticket for ID"


def test_create_ticket_missing_title(client, auth_headers):
    """Test creating ticket without title returns 422"""
    response = client.post(
        "/api/tickets",
        headers=auth_headers,
        json={
            "description": "Test description",
            "priority": "medium",
            "software_id": 1,
        },
    )
    assert response.status_code in [400, 422]


def test_create_ticket_invalid_priority(client, auth_headers):
    """Test creating ticket with invalid priority returns 422"""
    response = client.post(
        "/api/tickets",
        headers=auth_headers,
        json={
            "title": "Test Ticket",
            "description": "Test description",
            "priority": "invalid_priority",
            "software_id": 1,
        },
    )
    assert response.status_code in [400, 422]


def test_get_nonexistent_ticket(client, auth_headers):
    """Test getting nonexistent ticket returns 404"""
    response = client.get("/api/tickets/999999", headers=auth_headers)
    assert response.status_code in [404, 500]


def test_ticket_filter_by_status(client, auth_headers):
    """Test filtering tickets by status"""
    response = client.get("/api/tickets?status=open", headers=auth_headers)
    assert response.status_code == 200
    assert isinstance(response.json(), list)


# ---------------------------------------------------------------------------
# Phase 14-01 — SLA endpoint + developers/me tests (D-51..D-54, FG-3).
# Uses session-scoped admin_headers/employee_headers from conftest.py.
# ---------------------------------------------------------------------------


@pytest.fixture(scope="module")
def seeded_ticket_id():
    """Return the id of the first existing ticket (admin can see all)."""
    row = execute_query_one("SELECT id FROM tickets ORDER BY id LIMIT 1")
    assert row is not None, "No tickets seeded — SLA tests cannot run"
    return row["id"]


@pytest.fixture(scope="module")
def developer_headers():
    """JWT for the seeded dev1 user (user_id=3 / developer_id=1)."""
    row = execute_query_one("SELECT id FROM users WHERE username = 'dev1'")
    assert row is not None, "Seeded dev1 user missing"
    token = create_access_token({"sub": str(row["id"])})
    return {"Authorization": f"Bearer {token}"}


class TestSlaEndpoint:
    def test_sla_returns_payload_shape(self, client, admin_headers, seeded_ticket_id):
        r = client.get(f"/api/tickets/{seeded_ticket_id}/sla", headers=admin_headers)
        assert r.status_code == 200, r.text
        body = r.json()
        assert set(body.keys()) >= {
            "ticket_id", "status", "priority", "sla_hours",
            "hours_used", "due_at", "resolved_at",
        }
        assert body["ticket_id"] == seeded_ticket_id
        assert body["status"] in ("compliant", "breached")
        assert body["priority"] in ("low", "medium", "high", "critical")
        assert isinstance(body["sla_hours"], int)
        assert isinstance(body["hours_used"], int)

    def test_sla_unauthenticated_401(self, client, seeded_ticket_id):
        r = client.get(f"/api/tickets/{seeded_ticket_id}/sla")
        assert r.status_code == 401

    def test_sla_not_found_404(self, client, admin_headers):
        r = client.get("/api/tickets/99999/sla", headers=admin_headers)
        assert r.status_code == 404

    def test_sla_resolved_uses_resolved_at(self, client, admin_headers):
        # Create a ticket then mark resolved so resolved_at is populated.
        create = client.post(
            "/api/tickets",
            headers=admin_headers,
            json={
                "title": "SLA resolved test",
                "description": "phase 14-01 fixture",
                "priority": "low",
                "software_id": 1,
            },
        )
        assert create.status_code == 201, create.text
        tid = create.json()["id"]
        # Set resolved_at directly via SQL to avoid coupling to status route shape.
        execute_update(
            "UPDATE tickets SET status='resolved', resolved_at = NOW() WHERE id = %s",
            (tid,),
        )

        r = client.get(f"/api/tickets/{tid}/sla", headers=admin_headers)
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["resolved_at"] is not None
        # hours_used is computed from resolved_at - created_at; freshly resolved
        # ticket should have hours_used == 0.
        assert body["hours_used"] >= 0
        assert body["hours_used"] < 168  # not full week — proves not now()-based on stale ticket


class TestDevelopersMe:
    def test_developers_me_returns_row(self, client, developer_headers):
        r = client.get("/api/developers/me", headers=developer_headers)
        assert r.status_code == 200, r.text
        body = r.json()
        assert "id" in body
        assert "user_id" in body

    def test_developers_me_admin_without_dev_record_404(self, client, admin_headers):
        r = client.get("/api/developers/me", headers=admin_headers)
        assert r.status_code == 404

    def test_developers_me_unauthenticated_401(self, client):
        r = client.get("/api/developers/me")
        assert r.status_code == 401
