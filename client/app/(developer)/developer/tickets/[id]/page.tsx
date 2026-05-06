'use client';
import { use, useEffect, useState } from 'react';
import { notFound } from 'next/navigation';
import { useAuth } from '@/app/providers';
import {
  getTicket, getTicketHistory, getTicketSla,
  transitionStatus, assignTicket, getMyDeveloperRecord,
} from '@/lib/api';
import type {
  Ticket, TicketHistoryEntry, SlaInfo, TicketStatus, Developer,
} from '@/lib/types';
import { TicketStatusPill } from '@/components/TicketStatusPill';
import { PriorityBadge } from '@/components/PriorityBadge';
import { SlaBadge } from '@/components/SlaBadge';
import { HistoryTimeline } from '@/components/HistoryTimeline';
import { ActionBar } from '@/components/ActionBar';

export default function TicketDetailPage(
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = use(params);
  const ticketId = Number(id);
  if (!Number.isFinite(ticketId) || Number.isNaN(ticketId)) notFound();

  const { user, fetchAuthed } = useAuth();
  const [ticket, setTicket]   = useState<Ticket | null>(null);
  const [history, setHistory] = useState<TicketHistoryEntry[]>([]);
  const [sla, setSla]         = useState<SlaInfo | null>(null);
  const [me, setMe]           = useState<Developer | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState<string | null>(null);
  const [busy, setBusy]       = useState(false);
  // Initialized lazily inside the ticker effect to keep render pure
  // (eslint react-hooks/purity disallows Date.now() during render).
  const [now, setNow]         = useState<number>(0);

  // Mount: parallel quad-fetch (ticket + history + sla + my developer record).
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    Promise.all([
      getTicket(fetchAuthed, ticketId),
      getTicketHistory(fetchAuthed, ticketId),
      getTicketSla(fetchAuthed, ticketId),
      getMyDeveloperRecord(fetchAuthed),  // null for users without a developer row
    ])
      .then(([t, h, s, m]) => {
        if (cancelled) return;
        setTicket(t); setHistory(h); setSla(s); setMe(m);
      })
      .catch((e) => { if (!cancelled) setError(String(e)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [user, fetchAuthed, ticketId]);

  // SLA countdown ticker — only while unresolved. Cleanup on unmount AND on
  // status flip (status is in deps, so the previous interval is cleared
  // when the effect re-runs).
  useEffect(() => {
    if (!ticket) return;
    if (
      ticket.status === 'resolved' ||
      ticket.status === 'closed' ||
      ticket.status === 'rejected'
    ) return;
    // Tick immediately on a microtask so the very first render of the countdown
    // doesn't flash with `now=0` (1s of staleness avoided). queueMicrotask is
    // an external system call, not synchronous state during the effect body,
    // so it satisfies react-hooks/set-state-in-effect.
    queueMicrotask(() => setNow(Date.now()));
    const tid = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tid);
  }, [ticket?.status, ticket]);

  async function refresh(includeSla = false) {
    const work: Promise<unknown>[] = [
      getTicket(fetchAuthed, ticketId).then(setTicket),
      getTicketHistory(fetchAuthed, ticketId).then(setHistory),
    ];
    if (includeSla) work.push(getTicketSla(fetchAuthed, ticketId).then(setSla));
    await Promise.all(work);
  }

  async function onClaim() {
    if (!me) return;
    setBusy(true);
    try {
      await assignTicket(fetchAuthed, ticketId, me.id);
      await refresh(false);
    } finally {
      setBusy(false);
    }
  }

  async function onTransition(next: TicketStatus) {
    setBusy(true);
    try {
      await transitionStatus(fetchAuthed, ticketId, next);
      // Resolution affects hours_used + compliance verdict — refetch SLA too.
      await refresh(next === 'resolved');
    } finally {
      setBusy(false);
    }
  }

  if (!user)   return null;
  if (loading) return <main className="p-6 text-fg-muted">Loading…</main>;
  if (error)   return <main className="p-6 text-danger-fg">Failed to load: {error}</main>;
  if (!ticket) return <main className="p-6 text-fg-muted">Ticket not found.</main>;

  // SLA countdown text
  let slaCountdown: string | null = null;
  if (sla) {
    const dueMs = new Date(sla.due_at).getTime();
    const remainingMs = dueMs - now;
    const isBreached = sla.status === 'breached';
    const abs = Math.abs(remainingMs);
    const hours = Math.floor(abs / 3_600_000);
    const mins  = Math.floor((abs % 3_600_000) / 60_000);
    const secs  = Math.floor((abs % 60_000) / 1000);
    slaCountdown = isBreached
      ? `Breached by ${hours}h ${mins}m ${secs}s`
      : `${hours}h ${mins}m ${secs}s until breach`;
  }

  const isTerminal =
    ticket.status === 'resolved' ||
    ticket.status === 'closed' ||
    ticket.status === 'rejected';

  return (
    <main className="mx-auto max-w-4xl p-6">
      <header className="mb-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-fg-default">{ticket.title}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <TicketStatusPill status={ticket.status} />
              <PriorityBadge priority={ticket.priority} />
              {sla && (
                <SlaBadge sla={sla}>
                  {slaCountdown && !isTerminal ? (
                    <span className="ml-1">· {slaCountdown}</span>
                  ) : null}
                </SlaBadge>
              )}
            </div>
          </div>
          <ActionBar
            ticket={ticket}
            myDeveloper={me}
            isBusy={busy}
            onClaim={onClaim}
            onTransition={onTransition}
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
