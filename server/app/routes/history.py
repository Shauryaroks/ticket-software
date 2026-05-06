"""Phase 16-01 / D-79 — system-wide audit trail (admin-only).

GET /api/history?limit=N returns the most recent ticket_history entries
JOIN-pre-joined with ticket title and the changed_by user's full_name, so
the UI-04 admin dashboard does not need to chain follow-up requests.

Admin gate is inline (FIX-05 pattern, D-83).
LIMIT is clamped 1..200 via Query(le=200) — runaway-protection per D-79.
"""
from fastapi import APIRouter, Depends, HTTPException, Query
from typing import List
from .. import database
from ..auth import get_current_user
from ..models import HistoryEntry

router = APIRouter(prefix="/api/history", tags=["history"])


@router.get("", response_model=List[HistoryEntry])
def list_history(
    limit: int = Query(50, ge=1, le=200),
    current_user: dict = Depends(get_current_user),
):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin role required")

    rows = database.execute_query_all(
        """
        SELECT h.id, h.ticket_id, t.title AS ticket_title,
               h.changed_by, u.full_name AS changed_by_name,
               h.change_type, h.old_value, h.new_value, h.timestamp
        FROM ticket_history h
        JOIN tickets t ON h.ticket_id = t.id
        JOIN users u ON h.changed_by = u.id
        ORDER BY h.timestamp DESC
        LIMIT %s
        """,
        (limit,),
    )
    return rows or []
