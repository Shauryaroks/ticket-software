// client/lib/types.ts
// Mirrors backend models.py + openapi.json. Hand-typed; expand per phase.
// Phase 13 covers ONLY login-relevant subset; Phases 14-16 add their own types.

export type Role = 'employee' | 'developer' | 'admin';

export interface User {
  id: number;
  username: string;
  email: string;
  full_name: string | null;
  role: Role;
  department: string | null;
  phone: string | null;
  created_at: string; // ISO 8601
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: string; // always "bearer" but typed loose
}

// ---- Phase 14-02 additions (UI-01 + shared with UI-02) -------------------

export type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed' | 'rejected';
export type Priority = 'low' | 'medium' | 'high' | 'critical';

export interface Ticket {
  id: number;
  title: string;
  description: string | null;
  status: TicketStatus;
  priority: Priority;
  software_id: number;
  reported_by: number;
  assigned_to: number | null;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
  software_name: string | null;
  reported_by_name: string | null;
  assigned_to_name: string | null;
}

export interface TicketCreate {
  title: string;
  description?: string;
  priority?: Priority;
  software_id: number;
  assigned_to?: number;
}

export interface SlaInfo {
  ticket_id: number;
  status: 'compliant' | 'breached';
  priority: Priority;
  sla_hours: number;
  hours_used: number;
  due_at: string;            // ISO; client converts via new Date()
  resolved_at: string | null;
}

export interface Software {
  id: number;
  name: string;
  version: string | null;
  description: string | null;
  platform: string | null;
  created_at: string;
}

// ---- Phase 14-03 additions (UI-02 — developer workspace) ------------------

export interface TicketHistoryEntry {
  id: number;
  ticket_id: number;
  changed_by: number;
  change_type: string;          // e.g. 'created', 'status_change', 'assigned'
  old_value: string | null;
  new_value: string | null;
  timestamp: string;            // ISO
}

export interface Developer {
  id: number;
  user_id: number;
  // Other fields are passthrough from the backend developers row. Mirror what
  // GET /api/developers/me returns (Phase 14-01 chose to return the raw row).
  // Add fields here only if the page consumes them.
  [key: string]: unknown;       // tolerate future backend additions
}

// ---- Phase 16-02 additions (UI-04 — admin dashboard) ---------------------

// Mirrors GET /api/stats response (FIX-02 + FIX-05). The OpenAPI schema is
// untyped (free-form), so we hand-type the seven canonical KPI fields used
// by the admin dashboard. Optional/extra fields are tolerated via index sig.
export interface Stats {
  total_tickets: number;
  open_tickets: number;
  in_progress_tickets: number;
  resolved_tickets: number;
  closed_tickets: number;
  total_users: number;
  total_developers: number;
  [key: string]: number | string | undefined;
}

// Mirrors backend HistoryEntry (server/app/models.py — Phase 16-01 D-80).
// Joined fields (`ticket_title`, `changed_by_name`) are pre-computed by the
// backend SQL; `changed_by_name` may be null per OpenAPI.
export interface HistoryEntry {
  id: number;
  ticket_id: number;
  ticket_title: string;
  changed_by: number;
  changed_by_name: string | null;
  change_type: string;
  old_value: string | null;
  new_value: string | null;
  timestamp: string; // ISO 8601 (date-time)
}

// Mirrors backend SoftwareStats (rows from `software_ticket_stats` view).
// Field names verified against openapi.json (post-16-01 regen).
export interface SoftwareStats {
  id: number;
  name: string;
  version: string | null;
  total_tickets: number;
  open_tickets: number;
  in_progress_tickets: number;
  resolved_tickets: number;
  closed_tickets: number;
}

// Mirrors backend UserCreate (POST /api/users body).
export interface UserCreate {
  username: string;
  email: string;
  password: string;
  full_name?: string | null;
  role?: Role | null;
  department?: string | null;
  phone?: string | null;
}

// Mirrors backend UserUpdate (PUT /api/users/{id} body).
// `password` not editable via this endpoint per current backend.
export interface UserUpdate {
  full_name?: string | null;
  department?: string | null;
  phone?: string | null;
  role?: Role | null;
}

// Mirrors backend SoftwareCreate (POST /api/software body).
export interface SoftwareCreate {
  name: string;
  version?: string | null;
  description?: string | null;
  platform?: string | null;
}

// Mirrors backend SoftwareUpdate (PUT /api/software/{id} body).
export interface SoftwareUpdate {
  name?: string | null;
  version?: string | null;
  description?: string | null;
  platform?: string | null;
}
