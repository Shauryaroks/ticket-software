import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { tickets } from '../fixtures/tickets';
import { software } from '../fixtures/software';
import type { Ticket, Software } from '@/lib/types';

const seededUser = {
  id: 2,
  username: 'employee1',
  email: 'emp1@example.com',
  full_name: 'Employee One',
  role: 'employee' as const,
  department: null,
  phone: null,
  created_at: new Date().toISOString(),
};

const seededDeveloper = {
  id: 1,
  user_id: 3,
};

export const handlers = [
  // ── Auth ──────────────────────────────────────────────────────
  http.post('*/api/auth/login', async () => {
    return HttpResponse.json({
      access_token: 'mock-jwt-token',
      token_type: 'bearer',
    });
  }),

  http.get('*/api/users/me', () => {
    return HttpResponse.json(seededUser);
  }),

  // ── Tickets ───────────────────────────────────────────────────
  http.get('*/api/tickets', ({ request }) => {
    const url = new URL(request.url);
    const reportedBy = url.searchParams.get('reported_by');
    const status = url.searchParams.get('status');
    const assignedTo = url.searchParams.get('assigned_to');
    const softwareId = url.searchParams.get('software_id');
    const unassigned = url.searchParams.get('unassigned');
    const priority = url.searchParams.get('priority');

    let result: Ticket[] = [...tickets];
    if (reportedBy) result = result.filter((t) => t.reported_by === Number(reportedBy));
    if (status) result = result.filter((t) => t.status === status);
    if (assignedTo) result = result.filter((t) => t.assigned_to === Number(assignedTo));
    if (softwareId) result = result.filter((t) => t.software_id === Number(softwareId));
    if (unassigned === 'true') result = result.filter((t) => t.assigned_to == null);
    if (priority) result = result.filter((t) => t.priority === priority);

    return HttpResponse.json(result);
  }),

  http.post('*/api/tickets', async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    const created: Ticket = {
      id: 999,
      title: (body.title as string) ?? 'New Ticket',
      description: (body.description as string) ?? null,
      status: 'open',
      priority: (body.priority as Ticket['priority']) ?? 'medium',
      software_id: (body.software_id as number) ?? 1,
      reported_by: 2,
      assigned_to: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      resolved_at: null,
      software_name: 'AppOne',
      reported_by_name: 'Employee One',
      assigned_to_name: null,
    };
    return HttpResponse.json(created, { status: 201 });
  }),

  http.get('*/api/tickets/:id', ({ params }) => {
    const id = Number(params.id);
    const ticket = tickets.find((t) => t.id === id);
    if (!ticket) return HttpResponse.json({ detail: 'Not found' }, { status: 404 });
    return HttpResponse.json(ticket);
  }),

  http.get('*/api/tickets/:id/history', ({ params }) => {
    const id = Number(params.id);
    return HttpResponse.json([
      {
        id: 1,
        ticket_id: id,
        change_type: 'created',
        old_value: null,
        new_value: 'open',
        changed_by: 2,
        changed_by_name: 'Employee One',
        timestamp: '2026-05-01T09:00:00Z' as const,
      },
    ]);
  }),

  http.get('*/api/tickets/:id/sla', ({ params }) => {
    const id = Number(params.id);
    return HttpResponse.json({
      ticket_id: id,
      status: 'compliant' as const,
      priority: 'high' as const,
      sla_hours: 4,
      hours_used: 2,
      due_at: '2026-05-08T12:00:00Z',
      resolved_at: null,
    });
  }),

  http.post('*/api/tickets/:id/status', async ({ request, params }) => {
    const id = Number(params.id);
    const url = new URL(request.url);
    let newStatus = url.searchParams.get('status');
    if (!newStatus) {
      try {
        const body = (await request.json()) as Record<string, unknown>;
        newStatus = (body.status as string) ?? 'open';
      } catch {
        newStatus = 'open';
      }
    }
    const ticket = tickets.find((t) => t.id === id);
    return HttpResponse.json({
      ...(ticket ?? {}),
      id,
      status: newStatus,
    });
  }),

  http.post('*/api/tickets/:id/assign', ({ request, params }) => {
    const id = Number(params.id);
    const url = new URL(request.url);
    const developerId = url.searchParams.get('developer_id');
    const ticket = tickets.find((t) => t.id === id);
    return HttpResponse.json({
      ...(ticket ?? {}),
      id,
      assigned_to: developerId ? Number(developerId) : null,
      assigned_to_name: developerId ? 'Dev One' : null,
    });
  }),

  // ── Software ──────────────────────────────────────────────────
  http.get('*/api/software', () => {
    return HttpResponse.json(software);
  }),

  http.get('*/api/software/stats', () => {
    return HttpResponse.json(
      software.map((s: Software) => ({
        id: s.id,
        name: s.name,
        version: s.version,
        total_tickets: 3,
        open_tickets: 1,
        in_progress_tickets: 1,
        resolved_tickets: 1,
        closed_tickets: 0,
      })),
    );
  }),

  // ── Stats / History / Developers ──────────────────────────────
  http.get('*/api/stats', () => {
    return HttpResponse.json({
      total_tickets: 5,
      open_tickets: 2,
      in_progress_tickets: 1,
      resolved_tickets: 1,
      closed_tickets: 1,
      total_users: 3,
      total_developers: 1,
    });
  }),

  http.get('*/api/history', ({ request }) => {
    const url = new URL(request.url);
    const limit = Number(url.searchParams.get('limit') ?? 50);
    const entries = Array.from({ length: Math.min(limit, 3) }, (_, i) => ({
      id: i + 1,
      ticket_id: 1,
      change_type: 'status_change' as const,
      old_value: 'open',
      new_value: 'in_progress',
      changed_by: 3,
      changed_by_name: 'Dev One',
      timestamp: '2026-05-05T10:00:00Z' as const,
    }));
    return HttpResponse.json(entries);
  }),

  http.get('*/api/developers/me', () => {
    return HttpResponse.json(seededDeveloper);
  }),
];

export const server = setupServer(...handlers);