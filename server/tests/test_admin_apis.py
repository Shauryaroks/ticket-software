"""Phase 16-01 — backend coverage for the three admin APIs.

Covers:
- API-02 GET /api/history?limit=N      (D-79, D-80, D-83)
- API-03 GET /api/software/stats        (D-81, D-83)
- API-04 POST /api/tickets/{id}/status  (D-82) — hybrid Body/Query + reason

Auth matrix per endpoint: unauth → 401, employee → 403 (history & stats),
admin → 200. Status endpoint is NOT admin-gated (D-83) — developers also
transition statuses on UI-02 — so we only assert backward-compat + reason
persistence there.
"""
import pytest

from app.database import execute_query_one, execute_insert


# ---------------------------------------------------------------------------
# API-02 — GET /api/history
# ---------------------------------------------------------------------------


class TestHistoryEndpoint:
    EXPECTED_KEYS = {
        "id", "ticket_id", "ticket_title",
        "changed_by", "changed_by_name",
        "change_type", "old_value", "new_value", "timestamp",
    }

    def test_history_no_token_returns_401(self, client):
        r = client.get("/api/history")
        assert r.status_code == 401

    def test_history_employee_token_returns_403(self, client, employee_headers):
        r = client.get("/api/history", headers=employee_headers)
        assert r.status_code == 403
        assert r.json().get("detail") == "Admin role required"

    def test_history_admin_default_limit_returns_200_list(self, client, admin_headers):
        r = client.get("/api/history", headers=admin_headers)
        assert r.status_code == 200
        body = r.json()
        assert isinstance(body, list)
        # default limit=50; cannot exceed
        assert len(body) <= 50

    def test_history_admin_limit_200_ok(self, client, admin_headers):
        r = client.get("/api/history?limit=200", headers=admin_headers)
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_history_admin_limit_500_returns_422(self, client, admin_headers):
        # Query(le=200) clamp — runaway protection per D-79
        r = client.get("/api/history?limit=500", headers=admin_headers)
        assert r.status_code == 422

    def test_history_admin_limit_0_returns_422(self, client, admin_headers):
        # Query(ge=1) clamp
        r = client.get("/api/history?limit=0", headers=admin_headers)
        assert r.status_code == 422

    def test_history_row_shape_has_all_9_keys(self, client, admin_headers):
        r = client.get("/api/history?limit=10", headers=admin_headers)
        assert r.status_code == 200
        rows = r.json()
        if not rows:
            pytest.skip("no ticket_history rows in seed DB; shape test skipped")
        for row in rows:
            missing = self.EXPECTED_KEYS - set(row.keys())
            assert not missing, f"row missing keys {missing}: {row}"


# ---------------------------------------------------------------------------
# API-03 — GET /api/software/stats
# ---------------------------------------------------------------------------


class TestSoftwareStatsEndpoint:
    EXPECTED_KEYS = {
        "id", "name", "version",
        "total_tickets", "open_tickets",
        "in_progress_tickets", "resolved_tickets", "closed_tickets",
    }

    def test_stats_no_token_returns_401(self, client):
        r = client.get("/api/software/stats")
        assert r.status_code == 401

    def test_stats_employee_token_returns_403(self, client, employee_headers):
        r = client.get("/api/software/stats", headers=employee_headers)
        assert r.status_code == 403
        assert r.json().get("detail") == "Admin role required"

    def test_stats_admin_returns_200_list(self, client, admin_headers):
        r = client.get("/api/software/stats", headers=admin_headers)
        assert r.status_code == 200
        rows = r.json()
        assert isinstance(rows, list)

    def test_stats_row_shape(self, client, admin_headers):
        r = client.get("/api/software/stats", headers=admin_headers)
        assert r.status_code == 200
        rows = r.json()
        if not rows:
            pytest.skip("no software rows in seed DB; shape test skipped")
        for row in rows:
            missing = self.EXPECTED_KEYS - set(row.keys())
            assert not missing, f"row missing keys {missing}: {row}"

    def test_stats_route_ordering_does_not_collide_with_software_id(
        self, client, admin_headers
    ):
        """Regression guard: /software/stats must NOT match /software/{id}.
        If FastAPI matched the param route first we'd get 404 (Software not
        found) instead of 200 list. Phase 16-01 D-81 route-ordering trap."""
        r = client.get("/api/software/stats", headers=admin_headers)
        assert r.status_code == 200, (
            f"route-ordering trap regressed: /stats matched /{{software_id}}: "
            f"status={r.status_code} body={r.text!r}"
        )


# ---------------------------------------------------------------------------
# API-04 — POST /api/tickets/{id}/status hybrid Body/Query + reason
# ---------------------------------------------------------------------------


@pytest.fixture
def admin_owned_ticket(admin_user):
    """Create an open ticket reported by the admin so we can transition it
    without tripping access-control on the (non-admin) employee path. The
    /status endpoint itself is admin-and-developer-friendly, but we use
    admin headers for these tests to keep things simple."""
    # Pick any software; create one if none exists.
    sw = execute_query_one("SELECT id FROM software ORDER BY id LIMIT 1")
    if not sw:
        sw_id = execute_insert(
            "INSERT INTO software (name) VALUES (%s)",
            ("phase16-test-sw",),
        )
    else:
        sw_id = sw["id"]

    ticket_id = execute_insert(
        "INSERT INTO tickets (title, description, status, priority, software_id, reported_by) "
        "VALUES (%s, %s, %s, %s, %s, %s)",
        (
            "phase16-status-test",
            "fixture ticket for hybrid Body/Query test",
            "open",
            "medium",
            sw_id,
            admin_user["id"],
        ),
    )
    return ticket_id


class TestStatusHybrid:
    def test_legacy_query_param_still_works(
        self, client, admin_headers, admin_owned_ticket
    ):
        """Phase 14 callers (UI-02 ActionBar) hit ?new_status=... — must keep working."""
        tid = admin_owned_ticket
        r = client.post(
            f"/api/tickets/{tid}/status?new_status=in_progress",
            headers=admin_headers,
        )
        assert r.status_code == 200, r.text
        assert "in_progress" in r.json()["message"]

    def test_json_body_with_reason_persists_to_history_new_value(
        self, client, admin_headers, admin_owned_ticket
    ):
        tid = admin_owned_ticket
        r = client.post(
            f"/api/tickets/{tid}/status",
            headers=admin_headers,
            json={"status": "in_progress", "reason": "missing repro"},
        )
        assert r.status_code == 200, r.text
        # Most recent history row for this ticket should hold the
        # delimited new_value `<status>|reason=<reason>`.
        row = execute_query_one(
            "SELECT new_value FROM ticket_history "
            "WHERE ticket_id = %s ORDER BY timestamp DESC, id DESC LIMIT 1",
            (tid,),
        )
        assert row is not None
        assert row["new_value"] == "in_progress|reason=missing repro", row["new_value"]

    def test_json_body_without_reason_stores_status_only(
        self, client, admin_headers, admin_owned_ticket
    ):
        tid = admin_owned_ticket
        r = client.post(
            f"/api/tickets/{tid}/status",
            headers=admin_headers,
            json={"status": "in_progress"},
        )
        assert r.status_code == 200, r.text
        row = execute_query_one(
            "SELECT new_value FROM ticket_history "
            "WHERE ticket_id = %s ORDER BY timestamp DESC, id DESC LIMIT 1",
            (tid,),
        )
        assert row is not None
        assert row["new_value"] == "in_progress"

    def test_reason_delimiter_injection_is_sanitized(
        self, client, admin_headers, admin_owned_ticket
    ):
        """Attacker tries to inject a forged `|reason=` pair; our sanitizer
        strips the delimiter substring before storage. Phase 16-01 D-82."""
        tid = admin_owned_ticket
        r = client.post(
            f"/api/tickets/{tid}/status",
            headers=admin_headers,
            json={"status": "in_progress", "reason": "abc|reason=evil"},
        )
        assert r.status_code == 200, r.text
        row = execute_query_one(
            "SELECT new_value FROM ticket_history "
            "WHERE ticket_id = %s ORDER BY timestamp DESC, id DESC LIMIT 1",
            (tid,),
        )
        assert row is not None
        # "|reason=" stripped → "abcevil"; full stored value:
        assert row["new_value"] == "in_progress|reason=abcevil", row["new_value"]

    def test_neither_body_nor_query_returns_422(
        self, client, admin_headers, admin_owned_ticket
    ):
        tid = admin_owned_ticket
        r = client.post(f"/api/tickets/{tid}/status", headers=admin_headers)
        assert r.status_code == 422

    def test_invalid_status_returns_400(
        self, client, admin_headers, admin_owned_ticket
    ):
        tid = admin_owned_ticket
        r = client.post(
            f"/api/tickets/{tid}/status",
            headers=admin_headers,
            json={"status": "bogus"},
        )
        assert r.status_code == 400
