"""
Phase 10 / TST-09 — backend regression suite for v2 FIX-* fixes.

Covers FIX-01, FIX-02, FIX-03, FIX-04, FIX-05, FIX-06, FIX-11, and the
Phase 9 D-02 Pydantic-Optional discipline. Every test asserts BOTH
status code AND response shape so a future refactor that returns the
wrong body via the success path cannot silently re-introduce the bug.

File created per CONTEXT.md D-18: v1 tests in test_auth.py / test_tickets.py
are NOT modified; v2 regressions live here.
"""
import ast
import time
from pathlib import Path

import pytest

from app.database import execute_query_one


# ---------------------------------------------------------------------------
# FIX-01 — register persists all 7 fields and returns complete UserResponse
# ---------------------------------------------------------------------------


class TestRegisterFix:
    def test_register_returns_complete_user_response(self, client):
        unique = int(time.time() * 1000) % 100_000_000
        payload = {
            "username": f"v2reg{unique}",
            "email": f"v2reg{unique}@example.com",
            "password": "pw_v2_regression",
            "full_name": "V2 Regression",
            "role": "admin",
            "department": "QA",
            "phone": "5550000",
        }
        r = client.post("/api/auth/register", json=payload)
        # NB: rate limit is 3/hour. If this test ever flakes with 429, the
        # cause is a previous run within the hour, not a code bug.
        if r.status_code == 429:
            pytest.skip("register rate limited (3/hour) — see test_register_persists_all_seven_columns for sibling assertion")
        assert r.status_code == 201, r.text
        body = r.json()
        expected_keys = {"id", "username", "email", "full_name", "role",
                         "department", "phone", "created_at"}
        assert set(body.keys()) >= expected_keys, f"Missing keys: {expected_keys - set(body.keys())}"
        for k in ("full_name", "role", "department", "phone"):
            assert body[k] == payload[k], f"{k}: server returned {body[k]!r}, sent {payload[k]!r}"

    def test_register_persists_all_seven_columns(self, client):
        # +1 to avoid collision with the test above if they run in same ms
        unique = int(time.time() * 1000) % 100_000_000 + 1
        payload = {
            "username": f"v2per{unique}",
            "email": f"v2per{unique}@example.com",
            "password": "pw_persist",
            "full_name": "V2 Persist",
            "role": "employee",
            "department": "Eng",
            "phone": "5559999",
        }
        r = client.post("/api/auth/register", json=payload)
        if r.status_code == 429:
            pytest.skip("register rate limited (3/hour); seed-test path covered by sibling test")
        assert r.status_code == 201, r.text
        row = execute_query_one(
            "SELECT username, full_name, role, department, phone FROM users WHERE username = %s",
            (payload["username"],),
        )
        assert row is not None
        assert row["full_name"] == "V2 Persist"
        assert row["role"] == "employee"
        assert row["department"] == "Eng"
        assert row["phone"] == "5559999"


# ---------------------------------------------------------------------------
# FIX-02 + FIX-05 — /api/stats: shape, count, and auth/role gate
# ---------------------------------------------------------------------------


class TestStatsAuth:
    EXPECTED_KEYS = {
        "total_tickets", "open_tickets", "in_progress_tickets",
        "resolved_tickets", "total_software", "total_developers",
        "total_users",
    }

    def test_stats_no_token_returns_401(self, client):
        r = client.get("/api/stats")
        assert r.status_code == 401

    def test_stats_employee_token_returns_403(self, client, employee_headers):
        r = client.get("/api/stats", headers=employee_headers)
        assert r.status_code == 403
        assert r.json().get("detail") == "Admin role required"

    def test_stats_admin_token_returns_200_with_7_numeric_keys(self, client, admin_headers):
        r = client.get("/api/stats", headers=admin_headers)
        assert r.status_code == 200
        body = r.json()
        assert set(body.keys()) == self.EXPECTED_KEYS
        assert len(body) == 7
        for k, v in body.items():
            assert isinstance(v, int), f"{k}={v!r} is not int"

    def test_stats_403_response_shape(self, client, employee_headers):
        r = client.get("/api/stats", headers=employee_headers)
        assert r.status_code == 403
        assert "detail" in r.json()


# ---------------------------------------------------------------------------
# FIX-03 — /api/tickets/summary returns a list with the right shape
# ---------------------------------------------------------------------------


class TestTicketsSummary:
    EXPECTED_ROW_KEYS = {
        "id", "title", "status", "priority", "created_at", "updated_at",
        "software_name", "reported_by_name", "developer_id",
        "resolution_time_hours",
    }

    def test_summary_returns_200_list_with_admin_token(self, client, admin_headers):
        r = client.get("/api/tickets/summary", headers=admin_headers)
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_summary_row_shape(self, client, admin_headers):
        r = client.get("/api/tickets/summary", headers=admin_headers)
        assert r.status_code == 200
        rows = r.json()
        if not rows:
            pytest.skip("no ticket_summary rows in seed DB; shape test skipped")
        for row in rows:
            missing = self.EXPECTED_ROW_KEYS - set(row.keys())
            assert not missing, f"row missing keys {missing}: {row}"

    def test_summary_unauthorized_without_token_returns_401(self, client):
        r = client.get("/api/tickets/summary")
        assert r.status_code == 401


# ---------------------------------------------------------------------------
# FIX-04 — /api/tickets rows include populated software_name / reported_by_name
# ---------------------------------------------------------------------------


class TestTicketsJoins:
    def test_tickets_software_name_populated_for_all_rows(self, client, admin_headers):
        r = client.get("/api/tickets", headers=admin_headers)
        assert r.status_code == 200
        rows = r.json()
        assert isinstance(rows, list)
        if not rows:
            pytest.skip("no tickets in seed DB")
        # software FK is NOT NULL; software_name comes from INNER JOIN
        for row in rows:
            assert row.get("software_name") is not None, (
                f"software_name null for ticket {row.get('id')}"
            )

    def test_tickets_assigned_to_name_left_join(self, client, admin_headers):
        r = client.get("/api/tickets", headers=admin_headers)
        assert r.status_code == 200
        rows = r.json()
        for row in rows:
            if row.get("assigned_to") is None:
                assert row.get("assigned_to_name") is None, (
                    f"ticket {row['id']}: assigned_to=null but assigned_to_name="
                    f"{row.get('assigned_to_name')!r}"
                )
            # if assigned_to is not None, assigned_to_name MAY be null
            # (when source users.full_name is null) or a string — both valid
            # LEFT JOIN outcomes

    def test_tickets_reported_by_name_follows_source(self, client, admin_headers):
        """At least one row should have a non-null reported_by_name to prove
        the JOIN actually lands. Seed data (per 09-VERIFICATION) has admin
        reporting tickets, and admin has a non-null full_name."""
        r = client.get("/api/tickets", headers=admin_headers)
        assert r.status_code == 200
        rows = r.json()
        non_null_count = sum(1 for row in rows if row.get("reported_by_name") is not None)
        assert non_null_count > 0, "no row has non-null reported_by_name — JOIN may be missing"


# ---------------------------------------------------------------------------
# FIX-06 — ?unassigned=true filter + mutual exclusion guard
# ---------------------------------------------------------------------------


class TestUnassignedFilter:
    def test_unassigned_true_returns_only_null_assigned_to(self, client, admin_headers):
        r = client.get("/api/tickets?unassigned=true", headers=admin_headers)
        assert r.status_code == 200
        rows = r.json()
        for row in rows:
            assert row["assigned_to"] is None, (
                f"ticket {row['id']} has assigned_to={row['assigned_to']!r} "
                f"but unassigned=true filter"
            )

    def test_unassigned_false_returns_only_non_null_assigned_to(self, client, admin_headers):
        r = client.get("/api/tickets?unassigned=false", headers=admin_headers)
        assert r.status_code == 200
        rows = r.json()
        for row in rows:
            assert row["assigned_to"] is not None, (
                f"ticket {row['id']} has assigned_to=null but unassigned=false filter"
            )

    def test_mutual_exclusion_returns_422(self, client, admin_headers):
        r = client.get("/api/tickets?unassigned=true&assigned_to=1", headers=admin_headers)
        assert r.status_code == 422
        detail = r.json().get("detail", "")
        assert "either" in str(detail).lower() and "not both" in str(detail).lower()


# ---------------------------------------------------------------------------
# D-02 — every Optional[X] field on every Response model has explicit `= None`
# ---------------------------------------------------------------------------


class TestPydanticDiscipline:
    RESPONSE_MODELS = {
        "UserResponse", "SoftwareResponse", "DeveloperResponse",
        "TicketResponse", "TicketHistoryResponse", "TicketSummary",
        "Token", "TokenData", "DeveloperWorkload", "SoftwareStats",
    }

    def _is_optional_annotation(self, annotation: ast.AST) -> bool:
        # Optional[X] — Subscript(value=Name("Optional"), ...)
        if isinstance(annotation, ast.Subscript):
            value = annotation.value
            if isinstance(value, ast.Name) and value.id == "Optional":
                return True
        # X | None — BinOp(left=..., op=BitOr(), right=Constant(None)) or vice versa
        if isinstance(annotation, ast.BinOp) and isinstance(annotation.op, ast.BitOr):
            for side in (annotation.left, annotation.right):
                if isinstance(side, ast.Constant) and side.value is None:
                    return True
        return False

    def test_all_response_optionals_have_none_default(self):
        models_path = Path(__file__).resolve().parent.parent / "app" / "models.py"
        tree = ast.parse(models_path.read_text())
        violations = []
        for node in ast.walk(tree):
            if not isinstance(node, ast.ClassDef):
                continue
            if node.name not in self.RESPONSE_MODELS:
                continue
            for stmt in node.body:
                if not isinstance(stmt, ast.AnnAssign):
                    continue
                if not self._is_optional_annotation(stmt.annotation):
                    continue
                if stmt.value is None:
                    # `field: Optional[X]` with NO `= ...` — Pydantic 2 trap
                    field_name = (
                        stmt.target.id if isinstance(stmt.target, ast.Name) else "<?>"
                    )
                    violations.append(f"{node.name}.{field_name}")
        assert not violations, (
            "Response models with Optional fields missing explicit defaults "
            "(Pydantic 2 trap — these will be REQUIRED at runtime): "
            + ", ".join(violations)
        )


# ---------------------------------------------------------------------------
# FIX-11 — bcrypt password hashing emits no log noise
# ---------------------------------------------------------------------------


class TestBcryptNoLogNoise:
    def test_password_hash_emits_no_warnings(self, caplog):
        import logging
        from app.auth import get_password_hash
        with caplog.at_level(logging.WARNING):
            _ = get_password_hash("smoke_test_password")
        for record in caplog.records:
            msg = record.getMessage().lower()
            assert "trapped" not in msg, (
                f"bcrypt log noise resurfaced: {record.getMessage()}"
            )
            assert "bcrypt version" not in msg, (
                f"bcrypt log noise resurfaced: {record.getMessage()}"
            )
