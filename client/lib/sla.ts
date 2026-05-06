// client/lib/sla.ts — Phase 14-02 (D-58: client-side SLA verdict for UI-01 rows)
import type { Priority } from './types';

const SLA_HOURS: Record<Priority, number> = {
  critical: 4,
  high: 24,
  medium: 72,
  low: 168,
};

/**
 * Compute SLA compliance from data already on the Ticket row.
 * - Open / in_progress tickets: compare elapsed hours since `created_at` to the
 *   priority bucket; "compliant" iff still inside the window.
 * - Resolved tickets: compare hours from `created_at` to `resolved_at`; once
 *   resolved, the verdict is final.
 *
 * Mirrors backend SLA logic (server/app/routes/tickets.py SLA endpoint) but
 * computed client-side per D-58 to avoid an N+1 fetch on the dashboard.
 */
export function computeCompliance(args: {
  created_at: string;
  priority: Priority;
  resolved_at?: string | null;
}): 'compliant' | 'breached' {
  const sla_hours = SLA_HOURS[args.priority];
  const end = args.resolved_at ? new Date(args.resolved_at) : new Date();
  const hours_used = (end.getTime() - new Date(args.created_at).getTime()) / 3_600_000;
  return hours_used <= sla_hours ? 'compliant' : 'breached';
}
