import type { Ticket } from '@/lib/types';

export const ticketOpen: Ticket = {
  id: 1,
  title: 'Login page broken',
  description: 'Cannot log in via SSO',
  status: 'open',
  priority: 'high',
  software_id: 1,
  reported_by: 2,
  assigned_to: null,
  created_at: '2026-05-01T09:00:00Z',
  updated_at: '2026-05-01T09:00:00Z',
  resolved_at: null,
  software_name: 'AppOne',
  reported_by_name: 'Employee One',
  assigned_to_name: null,
};

export const ticketInProgress: Ticket = {
  id: 2,
  title: 'Slow dashboard load',
  description: 'Dashboard takes >5s to load',
  status: 'in_progress',
  priority: 'medium',
  software_id: 1,
  reported_by: 2,
  assigned_to: 1,
  created_at: '2026-05-02T10:00:00Z',
  updated_at: '2026-05-03T11:00:00Z',
  resolved_at: null,
  software_name: 'AppOne',
  reported_by_name: 'Employee One',
  assigned_to_name: 'Dev One',
};

export const ticketResolved: Ticket = {
  id: 3,
  title: 'Typo in footer',
  description: 'Copyright year wrong',
  status: 'resolved',
  priority: 'low',
  software_id: 1,
  reported_by: 2,
  assigned_to: 1,
  created_at: '2026-04-20T08:00:00Z',
  updated_at: '2026-04-25T12:00:00Z',
  resolved_at: '2026-04-25T12:00:00Z',
  software_name: 'AppOne',
  reported_by_name: 'Employee One',
  assigned_to_name: 'Dev One',
};

export const ticketClosed: Ticket = {
  id: 4,
  title: 'Email notifications missing',
  description: 'No emails sent on ticket assignment',
  status: 'closed',
  priority: 'critical',
  software_id: 1,
  reported_by: 2,
  assigned_to: 1,
  created_at: '2026-04-10T14:00:00Z',
  updated_at: '2026-04-30T16:00:00Z',
  resolved_at: '2026-04-30T16:00:00Z',
  software_name: 'AppOne',
  reported_by_name: 'Employee One',
  assigned_to_name: 'Dev One',
};

export const ticketUnassigned: Ticket = {
  id: 5,
  title: 'New feature request: dark mode',
  description: 'Please add dark mode support',
  status: 'open',
  priority: 'medium',
  software_id: 1,
  reported_by: 2,
  assigned_to: null,
  created_at: '2026-05-05T09:30:00Z',
  updated_at: '2026-05-05T09:30:00Z',
  resolved_at: null,
  software_name: 'AppOne',
  reported_by_name: 'Employee One',
  assigned_to_name: null,
};

export const tickets: Ticket[] = [
  ticketOpen,
  ticketInProgress,
  ticketResolved,
  ticketClosed,
  ticketUnassigned,
];