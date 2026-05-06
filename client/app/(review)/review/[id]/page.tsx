'use client';

// Phase 16-03 UI-05 — Review Portal detail workspace (D-91, D-93).
// Read-mostly admin view of a resolved ticket. Reuses Phase 14 components
// (TicketStatusPill, PriorityBadge, SlaBadge, HistoryTimeline) and replaces
// UI-02's <ActionBar> with <ReviewActionBar> (Approve & Close / Reject).

import { use, useCallback, useEffect, useState } from 'react';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/app/providers';
import {
  getTicket, getTicketHistory, getTicketSla,
} from '@/lib/api';
import type {
  Ticket, TicketHistoryEntry, SlaInfo,
} from '@/lib/types';
import { TicketStatusPill } from '@/components/TicketStatusPill';
import { PriorityBadge } from '@/components/PriorityBadge';
import { SlaBadge } from '@/components/SlaBadge';
import { HistoryTimeline } from '@/components/HistoryTimeline';
import { ReviewActionBar } from '@/components/ReviewActionBar';

export default function ReviewDetailPage(
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = use(params);
  const ticketId = Number(id);
  if (!Number.isFinite(ticketId) || Number.isNaN(ticketId)) notFound();

  const { user, fetchAuthed } = useAuth();
  const [ticket, setTicket]   = useState<Ticket | null>(null);
  const [history, setHistory] = useState<TicketHistoryEntry[]>([]);
  const [sla, setSla]         = useState<SlaInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState<string | null>(null);

  // Cancellation-safe loader (admin page pattern, D-87 #5). Does NOT flip
  // `loading`; bootstrap `useState(true)` covers initial mount and the
  // initial value flips to false on first settle. Avoids
  // react-hooks/set-state-in-effect for the bootstrap effect.
  const load = useCallback(() => {
    let cancelled = false;
    Promise.all([
      getTicket(fetchAuthed, ticketId),
      getTicketHistory(fetchAuthed, ticketId),
      getTicketSla(fetchAuthed, ticketId),
    ])
      .then(([t, h, s]) => {
        if (cancelled) return;
        setTicket(t);
        setHistory(h);
        setSla(s);
        setError(null);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [fetchAuthed, ticketId]);

  useEffect(() => {
    if (!user) return;
    const cancel = load();
    return cancel;
  }, [user, load]);

  if (!user)   return null;
  if (loading) return <main className="p-6 text-fg-muted">Loading…</main>;
  if (error)   return <main className="p-6 text-danger-fg">Failed to load: {error}</main>;
  if (!ticket) return <main className="p-6 text-fg-muted">Ticket not found.</main>;

  return (
    <main className="mx-auto min-h-screen max-w-4xl bg-bg-canvas p-6 text-fg-default">
      <nav className="mb-3 text-xs text-fg-muted">
        <Link href="/review" className="hover:text-fg-default">
          ← Review queue
        </Link>
      </nav>

      <header className="mb-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl font-semibold text-fg-default">
              {ticket.title}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <TicketStatusPill status={ticket.status} />
              <PriorityBadge priority={ticket.priority} />
              {sla ? <SlaBadge sla={sla} /> : null}
            </div>
          </div>
          <ReviewActionBar
            ticketId={ticket.id}
            onTransitioned={() => { load(); }}
          />
        </div>
      </header>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded border border-border-default bg-bg-default p-3">
          <h2 className="text-sm font-medium text-fg-default">Reporter</h2>
          <p className="mt-1 text-sm text-fg-muted">
            {ticket.reported_by_name ?? `User #${ticket.reported_by}`}
          </p>
        </div>
        <div className="rounded border border-border-default bg-bg-default p-3">
          <h2 className="text-sm font-medium text-fg-default">Software</h2>
          <p className="mt-1 text-sm text-fg-muted">
            {ticket.software_name ?? `#${ticket.software_id}`}
          </p>
        </div>
      </section>

      <section className="mt-4 rounded border border-border-default bg-bg-default p-3">
        <h2 className="text-sm font-medium text-fg-default">Description</h2>
        <pre className="mt-1 whitespace-pre-wrap text-sm text-fg-default">
          {ticket.description ?? '(no description)'}
        </pre>
      </section>

      <section className="mt-4 rounded border border-border-default bg-bg-default p-3">
        <h2 className="mb-2 text-sm font-medium text-fg-default">History</h2>
        <HistoryTimeline entries={history} />
      </section>
    </main>
  );
}
