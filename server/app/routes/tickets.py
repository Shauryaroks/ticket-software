from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, status, Query, Body
from typing import List, Optional
from .. import database
from ..auth import get_current_user
from ..models import (
    TicketCreate,
    TicketUpdate,
    TicketResponse,
    TicketStatus,
    TicketSummary,
    TicketHistoryResponse,
    SLAResponse,
    StatusUpdate,
)

router = APIRouter(prefix="/api/tickets", tags=["tickets"])

# Phase 14-01 / D-53 — priority → SLA hours mapping (mirrors get_sla_compliance SP).
_SLA_HOURS = {"critical": 4, "high": 24, "medium": 72, "low": 168}


def verify_ticket_access(ticket_id: int, user_id: int, role: str):
    """Verify user has access to ticket. Returns the ticket row dict, or None (404)."""
    if role == "admin":
        return database.execute_query_one(
            "SELECT id FROM tickets WHERE id = %s", (ticket_id,)
        )
    # For developers: assigned_to stores developer.id, not user.id
    # So we need to join through the developers table
    return database.execute_query_one(
        """SELECT t.id FROM tickets t
           LEFT JOIN developers d ON t.assigned_to = d.id
           WHERE t.id = %s AND (t.reported_by = %s OR d.user_id = %s)""",
        (ticket_id, user_id, user_id),
    )


@router.get("", response_model=List[TicketResponse])
def list_tickets(
    software_id: Optional[int] = Query(None),
    assigned_to: Optional[int] = Query(None),
    unassigned: Optional[bool] = Query(
        None,
        description="If true, return only tickets with assigned_to IS NULL. "
                    "If false, return only tickets with assigned_to IS NOT NULL. "
                    "Mutually exclusive with assigned_to.",
    ),
    status: Optional[str] = Query(None),
    priority: Optional[str] = Query(None),
    current_user: dict = Depends(get_current_user),
):
    if unassigned is not None and assigned_to is not None:
        raise HTTPException(
            status_code=422,
            detail="Pass either ?unassigned=true OR ?assigned_to=N, not both.",
        )

    base_select = """
        SELECT
            t.id, t.title, t.description, t.status, t.priority,
            t.software_id, t.reported_by, t.assigned_to,
            t.created_at, t.updated_at, t.resolved_at,
            s.name AS software_name,
            ur.full_name AS reported_by_name,
            ua.full_name AS assigned_to_name
        FROM tickets t
        JOIN software s ON t.software_id = s.id
        JOIN users ur ON t.reported_by = ur.id
        LEFT JOIN developers d ON t.assigned_to = d.id
        LEFT JOIN users ua ON d.user_id = ua.id
    """

    if current_user["role"] == "admin":
        query = base_select + " WHERE 1=1"
        params: list = []
    elif current_user["role"] == "developer" and unassigned is True:
        # Special case: developers querying unassigned tickets can see ALL unassigned
        # tickets (for the queue/pickup functionality). This enables them to claim work.
        query = base_select + " WHERE 1=1"
        params = []
    else:
        # For developers: match tickets they reported OR tickets assigned to their developer record.
        # assigned_to stores developer.id, not user.id, so we need to look up developer_id.
        # For employees: only match tickets they reported.
        if current_user["role"] == "developer":
            dev_row = database.execute_query_one(
                "SELECT id FROM developers WHERE user_id = %s", (current_user["id"],)
            )
            developer_id = dev_row["id"] if dev_row else None
            if developer_id:
                query = base_select + " WHERE (t.reported_by = %s OR t.assigned_to = %s)"
                params = [current_user["id"], developer_id]
            else:
                # Developer user with no developer record — show only reported tickets
                query = base_select + " WHERE t.reported_by = %s"
                params = [current_user["id"]]
        else:
            # Employee: only see tickets they reported
            query = base_select + " WHERE t.reported_by = %s"
            params = [current_user["id"]]

    if software_id is not None:
        query += " AND t.software_id = %s"
        params.append(software_id)
    if assigned_to is not None:
        query += " AND t.assigned_to = %s"
        params.append(assigned_to)
    if unassigned is True:
        query += " AND t.assigned_to IS NULL"
    elif unassigned is False:
        query += " AND t.assigned_to IS NOT NULL"
    if status is not None:
        query += " AND t.status = %s"
        params.append(status)
    if priority is not None:
        query += " AND t.priority = %s"
        params.append(priority)

    query += " ORDER BY t.created_at DESC"

    return database.execute_query_all(query, tuple(params) if params else None)


@router.post("", response_model=TicketResponse, status_code=status.HTTP_201_CREATED)
def create_ticket(ticket: TicketCreate, current_user: dict = Depends(get_current_user)):
    software = database.execute_query_one(
        "SELECT id FROM software WHERE id = %s", (ticket.software_id,)
    )
    if not software:
        raise HTTPException(status_code=404, detail="Software not found")

    if ticket.assigned_to:
        dev = database.execute_query_one(
            "SELECT id FROM developers WHERE id = %s", (ticket.assigned_to,)
        )
        if not dev:
            raise HTTPException(status_code=404, detail="Developer not found")

    ticket_id = database.execute_insert(
        "INSERT INTO tickets (title, description, status, priority, software_id, reported_by, assigned_to) VALUES (%s, %s, %s, %s, %s, %s, %s)",
        (
            ticket.title,
            ticket.description,
            TicketStatus.open.value,
            ticket.priority.value if ticket.priority else "medium",
            ticket.software_id,
            current_user["id"],
            ticket.assigned_to,
        ),
    )

    database.execute_update(
        "INSERT INTO ticket_history (ticket_id, changed_by, change_type, new_value) VALUES (%s, %s, %s, %s)",
        (ticket_id, current_user["id"], "created", "open"),
    )

    result = database.execute_query_one("SELECT * FROM tickets WHERE id = %s", (ticket_id,))
    return result


@router.get("/summary", response_model=List[TicketSummary])
def get_ticket_summary(
    software_id: Optional[int] = Query(None),
    current_user: dict = Depends(get_current_user),
):
    query = "SELECT * FROM ticket_summary WHERE 1=1"
    params = []
    if software_id:
        query += " AND software_id = %s"
        params.append(software_id)

    summary = database.execute_query_all(
        query, tuple(params) if params else None
    )
    return summary or []


@router.get("/{ticket_id}/history", response_model=List[TicketHistoryResponse])
def get_ticket_history(ticket_id: int, current_user: dict = Depends(get_current_user)):
    ticket = database.execute_query_one(
        "SELECT id FROM tickets WHERE id = %s", (ticket_id,)
    )
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")

    history = database.execute_query_all(
        "SELECT * FROM ticket_history WHERE ticket_id = %s ORDER BY timestamp DESC",
        (ticket_id,),
    )
    return history or []


@router.get("/{ticket_id}/sla", response_model=SLAResponse)
def get_ticket_sla(ticket_id: int, current_user: dict = Depends(get_current_user)):
    """Return SLA compliance + countdown payload (D-51, 7 fields).

    Row-level access scoping per security domain (V4 ASVS): cross-tenant
    requests get 404 instead of leaking SLA data (BOLA prevention).
    """
    access = verify_ticket_access(ticket_id, current_user["id"], current_user["role"])
    if not access:
        raise HTTPException(status_code=404, detail="Ticket not found")

    ticket = database.execute_query_one(
        "SELECT id, priority, created_at, resolved_at FROM tickets WHERE id = %s",
        (ticket_id,),
    )
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")

    compliance = database.execute_query_one(
        "SELECT get_sla_compliance(%s) AS status", (ticket_id,)
    )
    sla_hours = _SLA_HOURS.get(ticket["priority"], 168)
    end_ts = ticket["resolved_at"] or datetime.now()
    hours_used = int((end_ts - ticket["created_at"]).total_seconds() // 3600)

    return SLAResponse(
        ticket_id=ticket["id"],
        status=compliance["status"],
        priority=ticket["priority"],
        sla_hours=sla_hours,
        hours_used=hours_used,
        due_at=ticket["created_at"] + timedelta(hours=sla_hours),
        resolved_at=ticket["resolved_at"],
    )


@router.post("/{ticket_id}/assign")
def assign_ticket(
    ticket_id: int,
    developer_id: int,
    current_user: dict = Depends(get_current_user),
):
    if current_user["role"] not in ["admin", "developer"]:
        raise HTTPException(status_code=403, detail="Only admins can assign tickets")

    ticket = database.execute_query_one(
        "SELECT id FROM tickets WHERE id = %s", (ticket_id,)
    )
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")

    developer = database.execute_query_one(
        "SELECT id FROM developers WHERE id = %s", (developer_id,)
    )
    if not developer:
        raise HTTPException(status_code=404, detail="Developer not found")

    database.execute_update(
        "UPDATE tickets SET assigned_to = %s, status = 'in_progress' WHERE id = %s",
        (developer_id, ticket_id),
    )

    database.execute_update(
        "INSERT INTO ticket_history (ticket_id, changed_by, change_type, old_value, new_value) VALUES (%s, %s, %s, %s, %s)",
        (
            ticket_id,
            current_user["id"],
            "assigned",
            "unassigned",
            f"developer:{developer_id}",
        ),
    )

    return {"message": "Ticket assigned successfully"}


@router.post("/{ticket_id}/status")
def update_ticket_status(
    ticket_id: int,
    new_status: Optional[str] = Query(None),       # legacy — Phase 14 callers (UI-02)
    body: Optional[StatusUpdate] = Body(None),     # Phase 16-01 / D-82 — new JSON body
    current_user: dict = Depends(get_current_user),
):
    # Resolve effective status + reason: body wins if provided.
    if body is not None:
        status_value = body.status
        reason = body.reason
    elif new_status is not None:
        status_value = new_status
        reason = None
    else:
        raise HTTPException(
            status_code=422,
            detail="status required (body or query param)",
        )

    # Sanitize reason — strip the "|reason=" delimiter so attackers can't inject
    # a forged delimiter into the storage representation. Phase 16-01 / D-82.
    if reason is not None:
        reason = reason.replace("|reason=", "").strip()

    valid_statuses = ["open", "in_progress", "resolved", "closed", "rejected"]
    if status_value not in valid_statuses:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid status. Must be one of: {valid_statuses}",
        )

    ticket = database.execute_query_one(
        "SELECT id, status FROM tickets WHERE id = %s", (ticket_id,)
    )
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")

    old_status = ticket["status"]

    if status_value == "resolved":
        database.execute_update(
            "UPDATE tickets SET status = %s, resolved_at = NOW() WHERE id = %s",
            (status_value, ticket_id),
        )
    else:
        database.execute_update(
            "UPDATE tickets SET status = %s WHERE id = %s",
            (status_value, ticket_id),
        )

    # Append reason to new_value when provided (D-82, no schema migration).
    new_value_stored = (
        f"{status_value}|reason={reason}" if reason else status_value
    )

    database.execute_update(
        "INSERT INTO ticket_history (ticket_id, changed_by, change_type, old_value, new_value) VALUES (%s, %s, %s, %s, %s)",
        (ticket_id, current_user["id"], "status_changed", old_status, new_value_stored),
    )

    return {"message": f"Status updated to {status_value}"}


@router.get("/{ticket_id}", response_model=TicketResponse)
def get_ticket(ticket_id: int, current_user: dict = Depends(get_current_user)):
    access = verify_ticket_access(ticket_id, current_user["id"], current_user["role"])
    if not access:
        raise HTTPException(status_code=404, detail="Ticket not found")

    ticket = database.execute_query_one(
        """
        SELECT t.*, s.name as software_name
        FROM tickets t
        JOIN software s ON t.software_id = s.id
        WHERE t.id = %s
    """,
        (ticket_id,),
    )
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    return ticket


@router.put("/{ticket_id}", response_model=TicketResponse)
def update_ticket(
    ticket_id: int, ticket: TicketUpdate, current_user: dict = Depends(get_current_user)
):
    access = verify_ticket_access(ticket_id, current_user["id"], current_user["role"])
    if not access:
        raise HTTPException(status_code=404, detail="Ticket not found")

    existing = database.execute_query_one(
        "SELECT id FROM tickets WHERE id = %s", (ticket_id,)
    )
    if not existing:
        raise HTTPException(status_code=404, detail="Ticket not found")

    updates = []
    params = []
    if ticket.title is not None:
        updates.append("title = %s")
        params.append(ticket.title)
    if ticket.description is not None:
        updates.append("description = %s")
        params.append(ticket.description)
    if ticket.status is not None:
        updates.append("status = %s")
        params.append(ticket.status.value)
    if ticket.priority is not None:
        updates.append("priority = %s")
        params.append(ticket.priority.value)
    if ticket.assigned_to is not None:
        updates.append("assigned_to = %s")
        params.append(ticket.assigned_to)

    if updates:
        params.append(ticket_id)
        database.execute_update(
            f"UPDATE tickets SET {', '.join(updates)} WHERE id = %s",
            tuple(params),
        )

    result = database.execute_query_one("SELECT * FROM tickets WHERE id = %s", (ticket_id,))
    return result


@router.delete("/{ticket_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_ticket(ticket_id: int, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Only admins can delete tickets")

    access = verify_ticket_access(ticket_id, current_user["id"], current_user["role"])
    if not access:
        raise HTTPException(status_code=404, detail="Ticket not found")

    existing = database.execute_query_one(
        "SELECT id FROM tickets WHERE id = %s", (ticket_id,)
    )
    if not existing:
        raise HTTPException(status_code=404, detail="Ticket not found")

    database.execute_update(
        "DELETE FROM tickets WHERE id = %s", (ticket_id,)
    )
    return None
