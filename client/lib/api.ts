// client/lib/api.ts
// Hand-rolled typed API helpers. NO TanStack Query, NO SWR, NO axios, NO codegen.
// Per D-42 / Decision #5. Add one named export per backend route as phases require it.

import type {
  User, LoginResponse,
  Ticket, TicketCreate, TicketStatus,
  SlaInfo, Software,
  TicketHistoryEntry, Developer,
  Stats, HistoryEntry, SoftwareStats,
  UserCreate, UserUpdate,
  SoftwareCreate, SoftwareUpdate,
} from './types';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost/api';

export type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

/**
 * Unauthenticated login call. Returns just the token; caller follows up with
 * getUserMe() to populate the user object (Token schema has no embedded user —
 * verified against openapi.json).
 *
 * Uses URLSearchParams (form-encoding) because FastAPI's
 * OAuth2PasswordRequestForm rejects JSON with 422.
 */
export async function login(username: string, password: string): Promise<LoginResponse> {
  const body = new URLSearchParams({ username, password });
  const res = await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(text || `Login failed (${res.status})`);
  }
  return res.json();
}

/**
 * Authenticated fetch of the current user. Caller must pass a fetchAuthed
 * (typically `useAuth().fetchAuthed`) so this stays React-hook-free.
 */
export async function getUserMe(fetchAuthed: Fetcher): Promise<User> {
  const res = await fetchAuthed('/users/me');
  if (!res.ok) throw new Error(`GET /users/me failed (${res.status})`);
  return res.json();
}

// ---- Phase 14-02 additions (Pattern A — fetchAuthed first arg) -----------

interface ListTicketsFilter {
  reported_by?: number;
  assigned_to?: number;
  software_id?: number;
  status?: TicketStatus;
  priority?: string;
  unassigned?: boolean;
}

export async function listTickets(
  fetchAuthed: Fetcher,
  filter: ListTicketsFilter = {},
): Promise<Ticket[]> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(filter)) {
    if (v !== undefined) qs.set(k, String(v));
  }
  const url = '/tickets' + (qs.toString() ? `?${qs}` : '');
  const res = await fetchAuthed(url);
  if (!res.ok) throw new Error(`GET /tickets failed (${res.status})`);
  return res.json();
}

export async function createTicket(
  fetchAuthed: Fetcher, body: TicketCreate,
): Promise<Ticket> {
  const res = await fetchAuthed('/tickets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`POST /tickets failed (${res.status})`);
  return res.json();
}

export async function getTicket(fetchAuthed: Fetcher, id: number): Promise<Ticket> {
  const res = await fetchAuthed(`/tickets/${id}`);
  if (!res.ok) throw new Error(`GET /tickets/${id} failed (${res.status})`);
  return res.json();
}

export async function getTicketSla(fetchAuthed: Fetcher, id: number): Promise<SlaInfo> {
  const res = await fetchAuthed(`/tickets/${id}/sla`);
  if (!res.ok) throw new Error(`GET /tickets/${id}/sla failed (${res.status})`);
  return res.json();
}

export async function listSoftware(fetchAuthed: Fetcher): Promise<Software[]> {
  const res = await fetchAuthed('/software');
  if (!res.ok) throw new Error(`GET /software failed (${res.status})`);
  return res.json();
}

// ---- Phase 14-03 additions (Pattern A — UI-02 helpers) -------------------

export async function getTicketHistory(
  fetchAuthed: Fetcher, id: number,
): Promise<TicketHistoryEntry[]> {
  const res = await fetchAuthed(`/tickets/${id}/history`);
  if (!res.ok) throw new Error(`GET /tickets/${id}/history failed (${res.status})`);
  return res.json();
}

export async function transitionStatus(
  fetchAuthed: Fetcher, id: number, status: TicketStatus, reason?: string,
): Promise<{ message: string }> {
  // Phase 16-03: additive `reason` extension.
  // - When `reason` is undefined / empty, keep the Phase 14 query-param wire
  //   shape exactly (zero-risk for existing callers — UI-02 ActionBar etc.).
  // - When `reason` is a non-empty string, switch to JSON body
  //   `{ status, reason }` against the Phase 16-01 hybrid backend handler.
  let res: Response;
  if (reason && reason.trim().length > 0) {
    res = await fetchAuthed(`/tickets/${id}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, reason }),
    });
  } else {
    res = await fetchAuthed(
      `/tickets/${id}/status?new_status=${encodeURIComponent(status)}`,
      { method: 'POST' },
    );
  }
  if (!res.ok) throw new Error(`POST /tickets/${id}/status failed (${res.status})`);
  return res.json();
}

export async function assignTicket(
  fetchAuthed: Fetcher, id: number, developer_id: number,
): Promise<{ message: string }> {
  // Backend reads `developer_id` as a query param (verified at tickets.py).
  const res = await fetchAuthed(
    `/tickets/${id}/assign?developer_id=${developer_id}`,
    { method: 'POST' },
  );
  if (!res.ok) throw new Error(`POST /tickets/${id}/assign failed (${res.status})`);
  return res.json();
}

/**
 * Returns the developer row for the current user, or null if the user has
 * no developer record (admin-only / employee users). Backed by
 * GET /api/developers/me which returns 404 in the no-record case.
 */
export async function getMyDeveloperRecord(
  fetchAuthed: Fetcher,
): Promise<Developer | null> {
  const res = await fetchAuthed('/developers/me');
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GET /developers/me failed (${res.status})`);
  return res.json();
}

// ---- Phase 16-02 additions (Pattern A — UI-04 admin dashboard) ----------
// All helpers below append-only per directive #11; do NOT refactor existing
// helpers. Phase 16-03 owns transitionStatus's reason-body extension.

export async function getStats(fetchAuthed: Fetcher): Promise<Stats> {
  const res = await fetchAuthed('/stats');
  if (!res.ok) throw new Error(`GET /stats failed (${res.status})`);
  return res.json();
}

export async function listHistory(
  fetchAuthed: Fetcher,
  opts: { limit?: number } = {},
): Promise<HistoryEntry[]> {
  const limit = opts.limit ?? 50;
  const res = await fetchAuthed(`/history?limit=${limit}`);
  if (!res.ok) throw new Error(`GET /history failed (${res.status})`);
  return res.json();
}

export async function getSoftwareStats(fetchAuthed: Fetcher): Promise<SoftwareStats[]> {
  const res = await fetchAuthed('/software/stats');
  if (!res.ok) throw new Error(`GET /software/stats failed (${res.status})`);
  return res.json();
}

// User CRUD --------------------------------------------------------------
export async function listUsers(fetchAuthed: Fetcher): Promise<User[]> {
  const res = await fetchAuthed('/users');
  if (!res.ok) throw new Error(`GET /users failed (${res.status})`);
  return res.json();
}

export async function createUser(fetchAuthed: Fetcher, body: UserCreate): Promise<User> {
  const res = await fetchAuthed('/users', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`POST /users failed (${res.status})`);
  return res.json();
}

export async function updateUser(
  fetchAuthed: Fetcher, id: number, body: UserUpdate,
): Promise<User> {
  const res = await fetchAuthed(`/users/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`PUT /users/${id} failed (${res.status})`);
  return res.json();
}

export async function deleteUser(fetchAuthed: Fetcher, id: number): Promise<void> {
  const res = await fetchAuthed(`/users/${id}`, { method: 'DELETE' });
  if (!res.ok && res.status !== 204) {
    throw new Error(`DELETE /users/${id} failed (${res.status})`);
  }
}

// Software CRUD ----------------------------------------------------------
export async function createSoftware(
  fetchAuthed: Fetcher, body: SoftwareCreate,
): Promise<Software> {
  const res = await fetchAuthed('/software', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`POST /software failed (${res.status})`);
  return res.json();
}

export async function updateSoftware(
  fetchAuthed: Fetcher, id: number, body: SoftwareUpdate,
): Promise<Software> {
  const res = await fetchAuthed(`/software/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`PUT /software/${id} failed (${res.status})`);
  return res.json();
}

export async function deleteSoftware(fetchAuthed: Fetcher, id: number): Promise<void> {
  const res = await fetchAuthed(`/software/${id}`, { method: 'DELETE' });
  if (!res.ok && res.status !== 204) {
    throw new Error(`DELETE /software/${id} failed (${res.status})`);
  }
}
