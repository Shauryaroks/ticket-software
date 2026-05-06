'use client';

import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/app/providers';
import { listTickets, assignTicket, getMyDeveloperRecord, listSoftware } from '@/lib/api';
import type { Ticket, Developer, Priority, Software } from '@/lib/types';
import { TicketCard } from '@/components/TicketCard';
import { KanbanColumn } from '@/components/KanbanColumn';
import { QueueFilters, type FilterState } from '@/components/QueueFilters';

const PRIORITY_RANK: Record<Priority, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

export default function DeveloperQueuePage() {
  const { user, fetchAuthed } = useAuth();
  const [myDeveloper, setMyDeveloper] = useState<Developer | null>(null);
  const [unassigned, setUnassigned] = useState<Ticket[]>([]);
  const [myQueue, setMyQueue] = useState<Ticket[]>([]);
  const [awaiting, setAwaiting] = useState<Ticket[]>([]);
  const [allSoftware, setAllSoftware] = useState<Software[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [filterState, setFilterState] = useState<FilterState>({
    priority: 'all',
    software_id: 'all',
    sort: 'priority',
  });

  // Mount fetch — cancelled-flag pattern (mirrors UI-02). D-73.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        // Step 1: get my developer record (drives whether queue 2+3 fire at all).
        const me = await getMyDeveloperRecord(fetchAuthed);
        if (cancelled) return;
        setMyDeveloper(me);

        // Step 2: parallel three-fetch — gated on `me`.
        const [u, q, a, sw] = await Promise.all([
          listTickets(fetchAuthed, { status: 'open', unassigned: true }),
          me
            ? listTickets(fetchAuthed, { assigned_to: me.id, status: 'in_progress' })
            : Promise.resolve([] as Ticket[]),
          me
            ? listTickets(fetchAuthed, { assigned_to: me.id, status: 'resolved' })
            : Promise.resolve([] as Ticket[]),
          listSoftware(fetchAuthed),
        ]);
        if (cancelled) return;
        setUnassigned(u);
        setMyQueue(q);
        setAwaiting(a);
        setAllSoftware(sw);
      } catch (e) {
        if (!cancelled) setError(String(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, fetchAuthed]);

  async function refetch() {
    if (!myDeveloper) {
      const [u, q, a, sw] = await Promise.all([
        listTickets(fetchAuthed, { status: 'open', unassigned: true }),
        Promise.resolve([] as Ticket[]),
        Promise.resolve([] as Ticket[]),
        listSoftware(fetchAuthed),
      ]);
      setUnassigned(u);
      setMyQueue(q);
      setAwaiting(a);
      setAllSoftware(sw);
      return;
    }
    const [u, q, a, sw] = await Promise.all([
      listTickets(fetchAuthed, { status: 'open', unassigned: true }),
      listTickets(fetchAuthed, { assigned_to: myDeveloper.id, status: 'in_progress' }),
      listTickets(fetchAuthed, { assigned_to: myDeveloper.id, status: 'resolved' }),
      listSoftware(fetchAuthed),
    ]);
    setUnassigned(u);
    setMyQueue(q);
    setAwaiting(a);
    setAllSoftware(sw);
  }

  async function onClaim(ticket: Ticket) {
    if (!myDeveloper) return; // admin without dev record — D-71.
    if (busyId !== null) return; // single-flight guard.
    setBusyId(ticket.id);
    try {
      await assignTicket(fetchAuthed, ticket.id, myDeveloper.id);
      await refetch();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusyId(null);
    }
  }

  // Software dropdown options — use all software from API
  const softwareOptions = allSoftware;

  const applyView = useMemo(() => {
    return (list: Ticket[]): Ticket[] => {
      const filtered = list.filter(
        (t) =>
          (filterState.priority === 'all' || t.priority === filterState.priority) &&
          (filterState.software_id === 'all' || t.software_id === filterState.software_id),
      );
      const sorted = [...filtered].sort((a, b) =>
        filterState.sort === 'priority'
          ? PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
          : new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
      );
      return sorted;
    };
  }, [filterState]);

  const unassignedView = useMemo(() => applyView(unassigned), [applyView, unassigned]);
  const myQueueView = useMemo(() => applyView(myQueue), [applyView, myQueue]);
  const awaitingView = useMemo(() => applyView(awaiting), [applyView, awaiting]);

  if (!user) return null;
  if (loading) return <div className="p-6 text-fg-muted">Loading…</div>;
  if (error) return <div className="p-6 text-danger-fg">Failed to load: {error}</div>;

  return (
    <div className="space-y-6 text-fg-default">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Developer Queue</h1>
        <button
          type="button"
          onClick={refetch}
          className="rounded border border-border-default bg-bg-default px-2 py-1 text-xs text-fg-muted hover:text-fg-default"
        >
          Refresh
        </button>
      </header>

      {!myDeveloper && (
        <p className="mb-3 rounded border border-border-default bg-bg-subtle px-3 py-2 text-xs text-fg-muted">
          You don&apos;t have a developer profile — viewing read-only Unassigned column.
        </p>
      )}

      <QueueFilters
        value={filterState}
        onChange={setFilterState}
        softwareOptions={softwareOptions}
      />

      <section
        className={
          'mt-4 grid gap-4 ' +
          (myDeveloper ? 'grid-cols-1 md:grid-cols-3' : 'grid-cols-1')
        }
      >
        <KanbanColumn
          title="Unassigned"
          tickets={unassignedView}
          emptyState="Pick something to work on"
          renderCard={(t) => (
            <TicketCard
              ticket={t}
              actions={
                myDeveloper ? (
                  <button
                    type="button"
                    disabled={busyId === t.id}
                    onClick={() => onClaim(t)}
                    className="rounded bg-accent-emphasis px-2 py-1 text-xs text-on-accent disabled:opacity-50"
                  >
                    {busyId === t.id ? 'Claiming…' : 'Claim'}
                  </button>
                ) : (
                  <span className="text-xs text-fg-muted">Admin can&apos;t claim</span>
                )
              }
            />
          )}
        />
        {myDeveloper && (
          <>
            <KanbanColumn
              title="My queue"
              tickets={myQueueView}
              emptyState="All caught up"
              renderCard={(t) => <TicketCard ticket={t} />}
            />
            <KanbanColumn
              title="Awaiting review"
              tickets={awaitingView}
              emptyState="Nothing awaiting review"
              renderCard={(t) => <TicketCard ticket={t} />}
            />
          </>
        )}
      </section>
    </div>
  );
}
