'use client';
import { useEffect, useState } from 'react';
import { useAuth } from '@/app/providers';
import { listTickets, createTicket, listSoftware } from '@/lib/api';
import type { Ticket, Software, TicketCreate } from '@/lib/types';
import { NewTicketForm } from '@/components/NewTicketForm';

export default function EmployeeDashboard() {
  const { user, fetchAuthed } = useAuth();
  const [tickets, setTickets]       = useState<Ticket[]>([]);
  const [software, setSoftware]     = useState<Software[]>([]);
  const [formOpen, setFormOpen]     = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    Promise.all([
      listTickets(fetchAuthed, { reported_by: user.id }),
      listSoftware(fetchAuthed),
    ])
      .then(([t, s]) => {
        if (cancelled) return;
        setTickets(t);
        setSoftware(s);
      })
      .catch((e) => { if (!cancelled) setError(String(e)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [user, fetchAuthed]);

  async function handleSubmit(body: TicketCreate) {
    if (!user) return;
    setSubmitting(true);
    try {
      await createTicket(fetchAuthed, body);
      const refreshed = await listTickets(fetchAuthed, { reported_by: user.id });
      setTickets(refreshed);
      setFormOpen(false);
    } finally {
      setSubmitting(false);
    }
  }

  if (!user) return null; // layout handles auth-loading
  if (loading) return <main className="p-6 text-fg-muted">Loading…</main>;
  if (error)   return <main className="p-6 text-danger-fg">Failed to load: {error}</main>;

  // Group tickets by status for KPI counts
  const statusCounts = { open: 0, in_progress: 0, resolved: 0, closed: 0, rejected: 0 };
  for (const t of tickets) {
    if (t.status in statusCounts) statusCounts[t.status as keyof typeof statusCounts]++;
  }

  // KPI counts from Stitch design
  const totalReported = tickets.length;
  const inProgress = statusCounts.in_progress;
  const resolved = statusCounts.resolved + statusCounts.closed;

  // Calculate percentage for progress bar
  const progressPercent = totalReported > 0 ? Math.round((inProgress / totalReported) * 100) : 0;
  const resolvedPercent = totalReported > 0 ? Math.round((resolved / totalReported) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Enhanced KPI section with progress bars */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-lg border border-border-default bg-bg-subtle p-5">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-fg-muted">Total Reported</p>
            <div className="h-8 w-8 rounded-full bg-accent-primary/20 flex items-center justify-center">
              <svg className="h-4 w-4 text-accent-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
            </div>
          </div>
          <p className="text-3xl font-semibold text-fg-default">{totalReported}</p>
        </div>
        <div className="rounded-lg border border-border-default bg-bg-subtle p-5">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-fg-muted">In Progress</p>
            <div className="h-8 w-8 rounded-full bg-purple/20 flex items-center justify-center">
              <svg className="h-4 w-4 text-purple" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
            </div>
          </div>
          <p className="text-3xl font-semibold text-purple">{inProgress}</p>
          <div className="mt-2 h-1.5 rounded-full bg-bg-emphasis overflow-hidden">
            <div className="h-full bg-purple transition-all" style={{ width: `${progressPercent}%` }} />
          </div>
        </div>
        <div className="rounded-lg border border-border-default bg-bg-subtle p-5">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-fg-muted">Resolved</p>
            <div className="h-8 w-8 rounded-full bg-success-fg/20 flex items-center justify-center">
              <svg className="h-4 w-4 text-success-fg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
          </div>
          <p className="text-3xl font-semibold text-success-fg">{resolved}</p>
          <div className="mt-2 h-1.5 rounded-full bg-bg-emphasis overflow-hidden">
            <div className="h-full bg-success-fg transition-all" style={{ width: `${resolvedPercent}%` }} />
          </div>
        </div>
      </section>

      {/* Quick Report Form */}
      <section className="rounded-lg border border-border-default bg-bg-subtle p-6">
        <h2 className="mb-4 text-lg font-semibold text-fg-default">Report New Issue</h2>
        <button
          type="button"
          onClick={() => setFormOpen(true)}
          className="rounded bg-accent-emphasis px-4 py-2 text-sm font-medium text-on-accent hover:bg-accent-emphasis/80"
        >
          Submit Ticket
        </button>
      </section>

      {/* Reported tickets with status bars */}
      <section>
        <h2 className="mb-4 text-lg font-semibold text-fg-default">My Tickets</h2>
        {tickets.length === 0 ? (
          <div className="rounded-lg border border-border-default bg-bg-subtle p-8 text-center">
            <svg className="mx-auto h-12 w-12 text-fg-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
            <p className="mt-4 text-sm text-fg-muted">No tickets yet — file your first one.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {tickets.map((t) => (
              <div key={t.id} className="rounded-lg border border-border-default bg-bg-subtle p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className={`h-2 w-2 rounded-full flex-shrink-0 ${
                        t.priority === 'critical' ? 'bg-danger-fg' :
                        t.priority === 'high' ? 'bg-accent-primary' :
                        t.priority === 'medium' ? 'bg-purple' :
                        'bg-success-fg'
                      }`} />
                      <span className="font-mono text-xs text-fg-muted">#{t.id}</span>
                      <h3 className="truncate text-sm font-medium text-fg-default">{t.title}</h3>
                    </div>
                    <p className="mt-2 text-xs text-fg-muted">
                      {t.software_name ?? 'Unknown software'}
                      {' · '}
                      {new Date(t.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex flex-shrink-0 items-center gap-2">
                    <span className={`rounded px-2 py-0.5 text-xs font-medium ${
                      t.status === 'open' ? 'bg-danger-subtle text-danger-fg' :
                      t.status === 'in_progress' ? 'bg-accent-subtle text-accent-fg' :
                      t.status === 'resolved' ? 'bg-purple/20 text-purple' :
                      t.status === 'closed' ? 'bg-success-subtle text-success-fg' :
                      'bg-bg-emphasis text-fg-muted'
                    }`}>
                      {t.status.replace('_', ' ')}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <NewTicketForm
        open={formOpen}
        software={software}
        submitting={submitting}
        onClose={() => setFormOpen(false)}
        onSubmit={handleSubmit}
      />
    </div>
  );
}
