'use client';

// Phase 16-03 UI-05 — Review Portal list page (D-91).
// Lists status=resolved tickets only (admin queue awaiting approve/reject).
// TicketCard hardcodes its href to /developer/tickets/[id], so this page
// uses a bespoke row that links to /review/[id] instead.
// Stitch variant: A (d9236203a5cc4ebc817be6fe15b85b94); fallback FEATURES.md §Screen 5.

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/app/providers';
import { listTickets } from '@/lib/api';
import type { Ticket } from '@/lib/types';
import { TicketStatusPill } from '@/components/TicketStatusPill';
import { computeCompliance } from '@/lib/sla';

export default function ReviewListPage() {
  const { fetchAuthed } = useAuth();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Cancellation-safe loader (admin page pattern).
  const load = useCallback(() => {
    let cancelled = false;
    listTickets(fetchAuthed, { status: 'resolved' })
      .then((rows) => { if (!cancelled) { setTickets(rows); setError(null); } })
      .catch((e) => { if (!cancelled) setError(e instanceof Error ? e.message : String(e)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [fetchAuthed]);

  useEffect(() => {
    const cancel = load();
    return cancel;
  }, [load]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Resolution Review Portal</h1>
        <p className="mt-1 text-sm text-fg-muted">
          Review developer fixes and decide the next steps
        </p>
      </header>

      {loading ? (
        <p className="text-fg-muted">Loading…</p>
      ) : error ? (
        <p className="rounded border border-danger-fg/40 bg-danger-subtle p-3 text-sm text-danger-fg">
          Failed to load review queue: {error}
        </p>
      ) : tickets.length === 0 ? (
        <div className="rounded-lg border border-border-default bg-bg-subtle p-8 text-center">
          <svg className="mx-auto h-12 w-12 text-fg-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p className="mt-4 text-fg-muted">No resolved tickets awaiting review.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {tickets.map((t) => {
            const compliance = computeCompliance({
              created_at: t.created_at,
              priority: t.priority,
              resolved_at: t.resolved_at,
            });
            return (
              <Link
                key={t.id}
                href={`/review/${t.id}`}
                className="group rounded-lg border border-border-default bg-bg-subtle p-4 transition hover:border-accent-primary/50 hover:bg-bg-emphasis"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className={`h-2 w-2 rounded-full ${
                        t.priority === 'critical' ? 'bg-danger-fg' :
                        t.priority === 'high' ? 'bg-accent-primary' :
                        t.priority === 'medium' ? 'bg-attention-fg' :
                        'bg-success-fg'
                      }`} />
                      <span className="text-xs font-mono text-fg-muted">#{t.id}</span>
                      <h2 className="truncate text-sm font-medium text-fg-default group-hover:text-accent-primary">
                        {t.title}
                      </h2>
                    </div>
                    <p className="mt-2 text-xs text-fg-muted">
                      <span className="text-accent-primary">{t.software_name ?? 'Unknown software'}</span>
                      {' · '}
                      Reporter: <span className="text-fg-default">{t.reported_by_name ?? `#${t.reported_by}`}</span>
                      {' · '}
                      Assignee: <span className="text-fg-default">{t.assigned_to_name ?? 'Unassigned'}</span>
                    </p>
                  </div>
                  <div className="flex flex-shrink-0 items-center gap-2">
                    <TicketStatusPill status={t.status} />
                    <span className={`rounded px-2 py-0.5 text-xs font-medium ${
                      t.priority === 'critical' ? 'bg-danger-subtle text-danger-fg' :
                      t.priority === 'high' ? 'bg-accent-subtle text-accent-fg' :
                      t.priority === 'medium' ? 'bg-attention-subtle text-attention-fg' :
                      'bg-success-subtle text-success-fg'
                    }`}>
                      {t.priority}
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
