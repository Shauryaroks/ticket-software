'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/app/providers';
import { listTickets, getMyDeveloperRecord } from '@/lib/api';
import type { Ticket, Developer } from '@/lib/types';
import { TicketCard } from '@/components/TicketCard';

export default function DeveloperWorkspace() {
  const { user, fetchAuthed } = useAuth();
  const [myDeveloper, setMyDeveloper] = useState<Developer | null>(null);
  const [myTickets, setMyTickets] = useState<Ticket[]>([]);
  const [unassignedTickets, setUnassignedTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const me = await getMyDeveloperRecord(fetchAuthed);
        if (cancelled) return;
        setMyDeveloper(me);

        const [assigned, unassigned] = await Promise.all([
          me ? listTickets(fetchAuthed, { assigned_to: me.id }) : Promise.resolve([]),
          listTickets(fetchAuthed, { status: 'open', unassigned: true }),
        ]);
        if (!cancelled) {
          setMyTickets(assigned);
          setUnassignedTickets(unassigned);
        }
      } catch (e) {
        if (!cancelled) setError(String(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [user, fetchAuthed]);

  if (!user) return null;
  if (loading) return <div className="p-6 text-fg-muted">Loading…</div>;
  if (error) return <div className="p-6 text-danger-fg">Failed: {error}</div>;

  const inProgress = myTickets.filter(t => t.status === 'in_progress');
  const resolved = myTickets.filter(t => t.status === 'resolved');
  const critical = myTickets.filter(t => t.priority === 'critical' && t.status !== 'closed' && t.status !== 'resolved');
  const openTickets = myTickets.filter(t => t.status === 'open');

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Ticket Resolution Workspace</h1>
        <p className="mt-1 text-sm text-fg-muted">Project Alpha / Issues</p>
      </header>

      {!myDeveloper && (
        <div className="rounded-lg border border-border-default bg-bg-subtle p-4 text-sm text-fg-muted">
          No developer profile found. Contact admin to create one.
        </div>
      )}

      <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="rounded-lg border border-border-default bg-bg-subtle p-4">
          <p className="text-xs uppercase tracking-wide text-fg-muted">Open</p>
          <p className="text-2xl font-semibold text-fg-default">{openTickets.length}</p>
        </div>
        <div className="rounded-lg border border-border-default bg-bg-subtle p-4">
          <p className="text-xs uppercase tracking-wide text-fg-muted">In Progress</p>
          <p className="text-2xl font-semibold text-accent-primary">{inProgress.length}</p>
        </div>
        <div className="rounded-lg border border-border-default bg-bg-subtle p-4">
          <p className="text-xs uppercase tracking-wide text-fg-muted">Resolved</p>
          <p className="text-2xl font-semibold text-success-fg">{resolved.length}</p>
        </div>
        <div className="rounded-lg border border-border-default bg-bg-subtle p-4">
          <p className="text-xs uppercase tracking-wide text-fg-muted">Available</p>
          <p className="text-2xl font-semibold text-purple">{unassignedTickets.length}</p>
          <a href="/developer/queue" className="text-xs text-purple hover:underline">View queue</a>
        </div>
      </section>

      {critical.length > 0 && (
        <section className="rounded-lg border-l-4 border-l-danger-fg bg-danger-subtle/30 p-4">
          <div className="flex items-center gap-2 mb-2">
            <span className="h-2 w-2 rounded-full bg-danger-fg animate-pulse" />
            <span className="text-sm font-semibold text-danger-fg">Critical</span>
          </div>
          {critical.slice(0, 1).map(ticket => (
            <div key={ticket.id} className="mt-3">
              <div className="flex items-center gap-3 text-sm">
                <span className="font-mono text-fg-muted">#{ticket.id}</span>
                <span className="font-medium text-fg-default">{ticket.title}</span>
              </div>
              <p className="mt-1 text-xs text-fg-muted">
                Reporter: {ticket.reported_by_name ?? `#${ticket.reported_by}`}
                {' · '}
                {ticket.software_name ?? 'Unknown software'}
              </p>
            </div>
          ))}
        </section>
      )}

      {unassignedTickets.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">Available Tickets</h2>
            <a href="/developer/queue" className="text-sm text-accent-primary hover:text-accent-primary/80">
              View all ({unassignedTickets.length}) →
            </a>
          </div>
          <div className="space-y-2">
            {unassignedTickets.slice(0, 5).map(ticket => (
              <div key={ticket.id} className="rounded-lg border border-border-default bg-bg-subtle p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className={`h-2 w-2 rounded-full flex-shrink-0 ${
                        ticket.priority === 'critical' ? 'bg-danger-fg' :
                        ticket.priority === 'high' ? 'bg-accent-primary' :
                        ticket.priority === 'medium' ? 'bg-purple' :
                        'bg-success-fg'
                      }`} />
                      <span className="font-mono text-xs text-fg-muted">#{ticket.id}</span>
                      <h3 className="truncate text-sm font-medium text-fg-default">{ticket.title}</h3>
                    </div>
                    <p className="mt-2 text-xs text-fg-muted">
                      {ticket.software_name ?? 'Unknown software'}
                      {' · '}
                      {ticket.reported_by_name ?? `User #${ticket.reported_by}`}
                    </p>
                  </div>
                  <span className={`rounded px-2 py-0.5 text-xs font-medium ${
                    ticket.priority === 'critical' ? 'bg-danger-subtle text-danger-fg' :
                    ticket.priority === 'high' ? 'bg-accent-subtle text-accent-fg' :
                    ticket.priority === 'medium' ? 'bg-purple/20 text-purple' :
                    'bg-success-subtle text-success-fg'
                  }`}>
                    {ticket.priority}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">My Tickets</h2>
        </div>
        {myTickets.length === 0 ? (
          <div className="rounded-lg border border-border-default bg-bg-subtle p-8 text-center">
            <svg className="mx-auto h-12 w-12 text-fg-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
            <p className="mt-4 text-sm text-fg-muted">No tickets assigned yet.</p>
            {unassignedTickets.length > 0 && (
              <a href="/developer/queue" className="mt-2 inline-block text-sm text-accent-primary hover:text-accent-primary/80">
                Browse available tickets ({unassignedTickets.length})
              </a>
            )}
          </div>
        ) : (
          <div className="space-y-2">
{myTickets.map(ticket => (
              <TicketCard key={ticket.id} ticket={ticket} userId={myDeveloper?.id} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}