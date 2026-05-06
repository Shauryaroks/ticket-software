from pydantic import BaseModel, EmailStr
from typing import Optional
from datetime import datetime
from enum import Enum


class UserRole(str, Enum):
    employee = "employee"
    developer = "developer"
    admin = "admin"


class TicketStatus(str, Enum):
    open = "open"
    in_progress = "in_progress"
    resolved = "resolved"
    closed = "closed"
    rejected = "rejected"


class TicketPriority(str, Enum):
    low = "low"
    medium = "medium"
    high = "high"
    critical = "critical"


class DeveloperStatus(str, Enum):
    available = "available"
    busy = "busy"
    on_leave = "on_leave"


# User models
class UserCreate(BaseModel):
    username: str
    email: EmailStr
    password: str
    full_name: Optional[str] = None
    role: Optional[UserRole] = UserRole.employee
    department: Optional[str] = None
    phone: Optional[str] = None


class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    department: Optional[str] = None
    phone: Optional[str] = None
    role: Optional[UserRole] = None


class UserResponse(BaseModel):
    id: int
    username: str
    email: str
    full_name: Optional[str] = None
    role: str
    department: Optional[str] = None
    phone: Optional[str] = None
    created_at: datetime


# Software models
class SoftwareCreate(BaseModel):
    name: str
    version: Optional[str] = None
    description: Optional[str] = None
    platform: Optional[str] = None


class SoftwareUpdate(BaseModel):
    name: Optional[str] = None
    version: Optional[str] = None
    description: Optional[str] = None
    platform: Optional[str] = None


class SoftwareResponse(BaseModel):
    id: int
    name: str
    version: Optional[str] = None
    description: Optional[str] = None
    platform: Optional[str] = None
    created_at: datetime


# Developer models
class DeveloperCreate(BaseModel):
    user_id: int
    skill_set: Optional[str] = None
    experience_years: Optional[int] = 0
    status: Optional[DeveloperStatus] = DeveloperStatus.available


class DeveloperUpdate(BaseModel):
    skill_set: Optional[str] = None
    experience_years: Optional[int] = None
    status: Optional[DeveloperStatus] = None


class DeveloperResponse(BaseModel):
    id: int
    user_id: int
    skill_set: Optional[str] = None
    experience_years: int
    status: str
    created_at: datetime
    user_name: Optional[str] = None
    user_email: Optional[str] = None


# Ticket models
class TicketCreate(BaseModel):
    title: str
    description: Optional[str] = None
    priority: Optional[TicketPriority] = TicketPriority.medium
    software_id: int
    assigned_to: Optional[int] = None


class TicketUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[TicketStatus] = None
    priority: Optional[TicketPriority] = None
    assigned_to: Optional[int] = None


class TicketResponse(BaseModel):
    id: int
    title: str
    description: Optional[str] = None
    status: str
    priority: str
    software_id: int
    reported_by: int
    assigned_to: Optional[int] = None
    created_at: datetime
    updated_at: datetime
    resolved_at: Optional[datetime] = None
    software_name: Optional[str] = None
    reported_by_name: Optional[str] = None
    assigned_to_name: Optional[str] = None


# SLA models (Phase 14-01 / D-51 / D-54)
class SLAResponse(BaseModel):
    ticket_id: int
    status: str  # "compliant" | "breached" — string per D-51
    priority: str
    sla_hours: int
    hours_used: int
    due_at: datetime
    resolved_at: Optional[datetime] = None  # explicit None per D-02


# Ticket History models
class TicketHistoryResponse(BaseModel):
    id: int
    ticket_id: int
    changed_by: int
    change_type: str
    old_value: Optional[str] = None
    new_value: Optional[str] = None
    timestamp: datetime


# Token models
class Token(BaseModel):
    access_token: str
    token_type: str


class TokenData(BaseModel):
    user_id: Optional[int] = None


# View models
class TicketSummary(BaseModel):
    id: int
    title: str
    status: str
    priority: str
    created_at: datetime
    updated_at: datetime
    software_name: str
    # reported_by_name is sourced from users.full_name (nullable column).
    # Marking it Optional here unblocks FIX-03 / Plan 09-01's success criterion;
    # the broader Optional audit across all 11 Response models is Plan 09-04 (D-02).
    reported_by_name: Optional[str] = None
    developer_id: Optional[int] = None
    resolution_time_hours: Optional[int] = None


class DeveloperWorkload(BaseModel):
    id: int
    full_name: str
    email: str
    status: str
    assigned_tickets: int
    in_progress_tickets: int
    resolved_tickets: int


class SoftwareStats(BaseModel):
    id: int
    name: str
    version: Optional[str] = None
    total_tickets: int
    open_tickets: int
    in_progress_tickets: int
    resolved_tickets: int
    closed_tickets: int


# Phase 16-01 / D-79, D-80 — system-wide audit trail entry (JOIN-pre-joined).
class HistoryEntry(BaseModel):
    id: int
    ticket_id: int
    ticket_title: str
    changed_by: int
    changed_by_name: Optional[str] = None
    change_type: str
    old_value: Optional[str] = None
    new_value: Optional[str] = None
    timestamp: datetime


# Phase 16-01 / D-82 — JSON body for POST /api/tickets/{id}/status.
# Backward-compat: legacy ?new_status= query param still accepted.
class StatusUpdate(BaseModel):
    status: str
    reason: Optional[str] = None
