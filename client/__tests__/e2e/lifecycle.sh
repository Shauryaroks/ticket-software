#!/usr/bin/env bash
# Phase 17 E2E lifecycle script (D-103, D-104, R-7)
#
# PRECONDITIONS (the script does NOT auto-provision these):
#   1. `docker compose up -d` from repo root; all services healthy.
#   2. Seed users present (per server/app/database.py):
#        admin     / admin123    (admin)
#        employee1 / emp123      (employee)
#        dev1      / dev123      (developer; has developers row id=1)
#   3. Caddy proxy reachable at $API_BASE (default http://localhost/api)
#   4. MySQL container = $DB_CONTAINER (default `db`); root pw = `example`; DB = `ticket_software`.
#
# EXIT CODES: 0 = full lifecycle green; non-zero with stderr message otherwise.
# NO cleanup: closed ticket is left in DB for inspection.

set -euo pipefail

API_BASE="${API_BASE:-http://localhost/api}"
DB_CONTAINER="${DB_CONTAINER:-db}"
MYSQL="docker compose exec -T $DB_CONTAINER mysql -uroot -pexample ticket_software -N -B -e"

step() { echo; echo "==> [$1] $2"; }
fail() { echo "FAIL at step $1: $2" >&2; exit "$1"; }
need() { command -v "$1" >/dev/null 2>&1 || fail 0 "missing required tool: $1"; }
need curl
need jq

login() {
  # Args: $1 username, $2 password. Echoes access_token to stdout.
  local user="$1" pw="$2"
  curl -fsS -X POST "$API_BASE/auth/login" \
    -H "Content-Type: application/x-www-form-urlencoded" \
    -d "username=${user}&password=${pw}" | jq -r .access_token
}

# Step 1: Login as employee1
step 1 "Login employee1"
EMP_TOKEN=$(login employee1 emp123) || fail 1 "employee1 login"
[[ -n "$EMP_TOKEN" && "$EMP_TOKEN" != "null" ]] || fail 1 "no employee access_token"

# Step 2: Capture employee user id (needed for final filter assertion)
step 2 "GET /users/me employee"
EMP_ID=$(curl -fsS -H "Authorization: Bearer $EMP_TOKEN" "$API_BASE/users/me" | jq -r .id)
[[ -n "$EMP_ID" && "$EMP_ID" != "null" ]] || fail 2 "no employee id"

# Step 3: Employee creates a ticket
step 3 "Create ticket as employee1"
TICKET_JSON=$(curl -fsS -X POST "$API_BASE/tickets" \
  -H "Authorization: Bearer $EMP_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title":"E2E lifecycle ticket","description":"phase 17 lifecycle","software_id":1,"priority":"medium"}')
TID=$(echo "$TICKET_JSON" | jq -r .id)
[[ -n "$TID" && "$TID" != "null" ]] || fail 3 "no ticket id from create"

# Step 4: DB assert — ticket exists with status='open'
step 4 "DB assert ticket=open"
DB_STATUS=$($MYSQL "SELECT status FROM tickets WHERE id=$TID" | tr -d '\r\n')
[[ "$DB_STATUS" == "open" ]] || fail 4 "expected open, got '$DB_STATUS'"

# Step 5: Login as dev1; capture developer_id from /developers/me
step 5 "Login dev1; resolve developer_id"
DEV_TOKEN=$(login dev1 dev123) || fail 5 "dev1 login"
DEV_ID=$(curl -fsS -H "Authorization: Bearer $DEV_TOKEN" "$API_BASE/developers/me" | jq -r .id)
[[ -n "$DEV_ID" && "$DEV_ID" != "null" ]] || fail 5 "no developer id"

# Step 6: Dev assigns ticket to self via query-param contract
step 6 "POST /tickets/$TID/assign?developer_id=$DEV_ID"
curl -fsS -X POST -H "Authorization: Bearer $DEV_TOKEN" \
  "$API_BASE/tickets/$TID/assign?developer_id=$DEV_ID" >/dev/null || fail 6 "assign failed"

# Step 7: DB assert assigned_to = $DEV_ID
step 7 "DB assert assigned_to=$DEV_ID"
DB_ASSIGNED=$($MYSQL "SELECT assigned_to FROM tickets WHERE id=$TID" | tr -d '\r\n')
[[ "$DB_ASSIGNED" == "$DEV_ID" ]] || fail 7 "expected assigned_to=$DEV_ID, got '$DB_ASSIGNED'"

# Step 8: Dev transitions to in_progress (query-param form)
step 8 "POST /tickets/$TID/status?new_status=in_progress"
curl -fsS -X POST -H "Authorization: Bearer $DEV_TOKEN" \
  "$API_BASE/tickets/$TID/status?new_status=in_progress" >/dev/null || fail 8 "in_progress transition"

# Step 9: DB assert status=in_progress
step 9 "DB assert in_progress"
DB_STATUS=$($MYSQL "SELECT status FROM tickets WHERE id=$TID" | tr -d '\r\n')
[[ "$DB_STATUS" == "in_progress" ]] || fail 9 "expected in_progress, got '$DB_STATUS'"

# Step 10: Dev transitions to resolved
step 10 "POST /tickets/$TID/status?new_status=resolved"
curl -fsS -X POST -H "Authorization: Bearer $DEV_TOKEN" \
  "$API_BASE/tickets/$TID/status?new_status=resolved" >/dev/null || fail 10 "resolved transition"

# Step 11: DB assert status=resolved AND resolved_at NOT NULL
step 11 "DB assert resolved + resolved_at set"
DB_ROW=$($MYSQL "SELECT status, IF(resolved_at IS NULL,'NULL','SET') FROM tickets WHERE id=$TID")
echo "$DB_ROW" | grep -qE "resolved\s+SET" || fail 11 "expected resolved+resolved_at SET, got '$DB_ROW'"

# Step 12: Login as admin (acts as reviewer per real role enum — NO 'reviewer' role exists)
step 12 "Login admin (review role)"
ADMIN_TOKEN=$(login admin admin123) || fail 12 "admin login"

# Step 13: Admin closes via JSON body (Phase 16 hybrid form)
step 13 "POST /tickets/$TID/status (admin closes via JSON body)"
curl -fsS -X POST -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"status":"closed","reason":"e2e final close"}' \
  "$API_BASE/tickets/$TID/status" >/dev/null || fail 13 "close failed"

# Step 14: DB asserts — status=closed AND ≥4 history rows (created, assign, in_progress, resolved, closed = ≥4 transitions)
step 14 "DB assert closed + history >=4 rows"
DB_STATUS=$($MYSQL "SELECT status FROM tickets WHERE id=$TID" | tr -d '\r\n')
[[ "$DB_STATUS" == "closed" ]] || fail 14 "expected closed, got '$DB_STATUS'"
HIST_COUNT=$($MYSQL "SELECT COUNT(*) FROM ticket_history WHERE ticket_id=$TID" | tr -d '\r\n')
[[ "$HIST_COUNT" -ge 4 ]] || fail 14 "expected >=4 history rows, got '$HIST_COUNT'"

# Step 15: Re-login as employee, list closed tickets reported by self, assert ticket present
step 15 "Employee final list assertion"
EMP_TOKEN2=$(login employee1 emp123) || fail 15 "employee re-login"
LIST=$(curl -fsS -H "Authorization: Bearer $EMP_TOKEN2" \
  "$API_BASE/tickets?reported_by=$EMP_ID&status=closed")
echo "$LIST" | jq -e --argjson tid "$TID" 'map(.id) | index($tid) != null' >/dev/null \
  || fail 15 "ticket $TID not found in employee's closed list"

echo
echo "E2E LIFECYCLE PASSED (ticket $TID, 15 steps) — no cleanup; row left in DB for inspection"