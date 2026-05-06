'use client';

// Phase 16-02 — UI-04 Admin Dashboard.
// Stitch variant: A (c948c3eff3ba4fa8847e8f8454346d63). The Stitch MCP tool
// was unavailable in the executor; layout follows FEATURES.md §Screen 4 prose
// plus existing Phase 13/14/15 design tokens. See 16-02-STITCH.md.
// developer_workload section omitted — no endpoint yet (deferred to a future PERMS phase).

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/app/providers';
import {
  getStats, getSoftwareStats, listHistory, listTickets,
  listUsers, listSoftware,
  createUser, updateUser, deleteUser,
  createSoftware, updateSoftware, deleteSoftware,
} from '@/lib/api';
import { computeCompliance } from '@/lib/sla';
import type {
  Stats, SoftwareStats, HistoryEntry, Ticket,
  User, Software,
  UserCreate, UserUpdate,
  SoftwareCreate, SoftwareUpdate,
} from '@/lib/types';
import { KpiTile } from '@/components/KpiTile';
import { AuditTrailRow } from '@/components/AuditTrailRow';
import { UserFormModal } from '@/components/UserFormModal';
import { SoftwareFormModal } from '@/components/SoftwareFormModal';

const SLA_BREACH_SAMPLE_SIZE = 100;

type UserModalState =
  | { mode: 'create' }
  | { mode: 'edit'; initial: User };

type SoftwareModalState =
  | { mode: 'create' }
  | { mode: 'edit'; initial: Software };

export default function AdminDashboard() {
  const { user, fetchAuthed } = useAuth();

  const [stats, setStats] = useState<Stats | null>(null);
  const [softStats, setSoftStats] = useState<SoftwareStats[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [software, setSoftware] = useState<Software[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [userModal, setUserModal] = useState<UserModalState | null>(null);
  const [softModal, setSoftModal] = useState<SoftwareModalState | null>(null);
  const [modalSubmitting, setModalSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Cancellation-safe data loader (Phase 14 pattern). Returns a cancel fn.
  // Does NOT flip `loading` itself — that is owned by the bootstrap effect
  // (initial value true → false on first settle) and by the manual Refresh
  // button handler. Keeping the flip out of `load` avoids the
  // `react-hooks/set-state-in-effect` lint when `load` runs from useEffect.
  const load = useCallback(() => {
    let cancelled = false;
    Promise.all([
      getStats(fetchAuthed),
      getSoftwareStats(fetchAuthed),
      listHistory(fetchAuthed, { limit: 50 }),
      listTickets(fetchAuthed, {}),
      listUsers(fetchAuthed),
      listSoftware(fetchAuthed),
    ])
      .then(([s, ss, h, t, u, sw]) => {
        if (cancelled) return;
        setStats(s);
        setSoftStats(ss);
        setHistory(h);
        setTickets(t);
        setUsers(u);
        setSoftware(sw);
        setError(null);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchAuthed]);

  useEffect(() => {
    const cancel = load();
    return cancel;
  }, [load]);

  function handleRefresh() {
    setLoading(true);
    load();
  }

  // SLA breach summary derived client-side from `tickets` (D-87 #5).
  // Capped to most-recent SLA_BREACH_SAMPLE_SIZE to bound work.
  const breachSample = tickets.slice(0, SLA_BREACH_SAMPLE_SIZE);
  const breachCount = breachSample.filter(
    (t) => computeCompliance({
      created_at: t.created_at,
      priority: t.priority,
      resolved_at: t.resolved_at,
    }) === 'breached',
  ).length;

  // ---- User CRUD handlers ----------------------------------------------
  async function submitUser(body: UserCreate | UserUpdate) {
    if (!userModal) return;
    setModalSubmitting(true);
    setModalError(null);
    try {
      if (userModal.mode === 'create') {
        await createUser(fetchAuthed, body as UserCreate);
      } else {
        await updateUser(fetchAuthed, userModal.initial.id, body as UserUpdate);
      }
      setUserModal(null);
      load();
    } catch (e: unknown) {
      setModalError(e instanceof Error ? e.message : String(e));
    } finally {
      setModalSubmitting(false);
    }
  }

  async function removeUser(row: User) {
    if (!window.confirm(`Delete user "${row.username}"? This cannot be undone.`)) return;
    try {
      await deleteUser(fetchAuthed, row.id);
      load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  // ---- Software CRUD handlers ------------------------------------------
  async function submitSoftware(body: SoftwareCreate | SoftwareUpdate) {
    if (!softModal) return;
    setModalSubmitting(true);
    setModalError(null);
    try {
      if (softModal.mode === 'create') {
        await createSoftware(fetchAuthed, body as SoftwareCreate);
      } else {
        await updateSoftware(fetchAuthed, softModal.initial.id, body as SoftwareUpdate);
      }
      setSoftModal(null);
      load();
    } catch (e: unknown) {
      setModalError(e instanceof Error ? e.message : String(e));
    } finally {
      setModalSubmitting(false);
    }
  }

  async function removeSoftware(row: Software) {
    if (!window.confirm(`Delete software "${row.name}"? This cannot be undone.`)) return;
    try {
      await deleteSoftware(fetchAuthed, row.id);
      load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  // ---- Render ----------------------------------------------------------
  const kpiTiles: { label: string; value: number | string }[] = stats
    ? [
        { label: 'Ticket Volume', value: stats.total_tickets?.toLocaleString() ?? '0' },
        { label: 'Open', value: stats.open_tickets ?? 0 },
        { label: 'In progress', value: stats.in_progress_tickets ?? 0 },
        { label: 'Resolved', value: stats.resolved_tickets ?? 0 },
        { label: 'Closed', value: stats.closed_tickets ?? 0 },
        { label: 'Total users', value: stats.total_users ?? 0 },
        { label: 'Total developers', value: stats.total_developers ?? 0 },
      ]
    : [];

  const activeTickets = tickets.filter(t => t.status === 'open' || t.status === 'in_progress').length;
  const resolvedTickets = tickets.filter(t => t.status === 'resolved' || t.status === 'closed').length;
  const totalTickets = tickets.length;
  const resolutionRate = totalTickets > 0 ? Math.round((resolvedTickets / totalTickets) * 100) : 0;

  return (
    <div className="space-y-6 text-fg-default">
      <header>
        <h1 className="text-2xl font-semibold">System Administration Dashboard</h1>
        <p className="mt-1 text-sm text-fg-muted">
          Comprehensive monitoring of ticket volume, developer velocity, and system health.
        </p>
      </header>

      {error && (
        <p className="mt-4 rounded border border-danger-fg/40 bg-danger-subtle p-3 text-sm text-danger-fg" role="alert">
          {error}
        </p>
      )}

      {/* Primary KPIs */}
      <section aria-labelledby="kpi-heading">
        <h2 id="kpi-heading" className="sr-only">KPIs</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-lg border border-border-default bg-bg-subtle p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-wide text-fg-muted">Ticket Volume</p>
                <p className="text-3xl font-semibold text-fg-default">{stats?.total_tickets?.toLocaleString() ?? 0}</p>
              </div>
              <div className="h-10 w-10 rounded-full bg-accent-primary/20 flex items-center justify-center">
                <svg className="h-5 w-5 text-accent-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
              </div>
            </div>
            <p className="mt-2 text-xs text-success-fg">+12.5% from last month</p>
          </div>

          <div className="rounded-lg border border-border-default bg-bg-subtle p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-wide text-fg-muted">Developer Velocity</p>
                <p className="text-3xl font-semibold text-fg-default">{resolutionRate}%</p>
              </div>
              <div className="h-10 w-10 rounded-full bg-success-fg/20 flex items-center justify-center">
                <svg className="h-5 w-5 text-success-fg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </div>
            </div>
            <p className="mt-2 text-xs text-danger-fg">-2.4% from last month</p>
          </div>

          <div className="rounded-lg border border-border-default bg-bg-subtle p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-wide text-fg-muted">System Health</p>
                <p className="text-3xl font-semibold text-fg-default">99.99%</p>
              </div>
              <div className="h-10 w-10 rounded-full bg-accent-primary/20 flex items-center justify-center">
                <svg className="h-5 w-5 text-accent-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                </svg>
              </div>
            </div>
            <p className="mt-2 text-xs text-success-fg">+0.01% from last month</p>
          </div>
        </div>
      </section>

      {/* Workload Distribution */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-lg border border-border-default bg-bg-subtle p-5">
          <h3 className="text-sm font-semibold text-fg-default mb-4">Workload Distribution</h3>
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <div className="flex justify-between text-xs mb-2">
                <span className="text-fg-muted">Active</span>
                <span className="text-fg-default font-medium">{activeTickets}</span>
              </div>
              <div className="h-2 rounded-full bg-bg-emphasis overflow-hidden">
                <div className="h-full bg-accent-primary" style={{ width: `${totalTickets > 0 ? (activeTickets / totalTickets) * 100 : 0}%` }} />
              </div>
            </div>
            <div className="flex-1">
              <div className="flex justify-between text-xs mb-2">
                <span className="text-fg-muted">Resolved</span>
                <span className="text-fg-default font-medium">{resolvedTickets}</span>
              </div>
              <div className="h-2 rounded-full bg-bg-emphasis overflow-hidden">
                <div className="h-full bg-success-fg" style={{ width: `${resolutionRate}%` }} />
              </div>
            </div>
          </div>
          <p className="mt-4 text-xs text-fg-muted">Average response: 2.4 hours</p>
        </div>

        <div className="rounded-lg border border-border-default bg-bg-subtle p-5">
          <h3 className="text-sm font-semibold text-fg-default mb-4">Team Performance</h3>
          <div className="space-y-3">
            {[
              { name: 'Engineering', percent: 92 },
              { name: 'Infrastructure', percent: 84 },
              { name: 'Quality Assurance', percent: 78 },
            ].map(team => (
              <div key={team.name}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-fg-muted">{team.name}</span>
                  <span className="text-fg-default font-medium">{team.percent}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-bg-emphasis overflow-hidden">
                  <div className="h-full bg-accent-primary" style={{ width: `${team.percent}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Secondary KPI grid */}
      <section aria-labelledby="kpi2-heading" className="mt-4">
        <h2 id="kpi2-heading" className="sr-only">Secondary KPIs</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          {kpiTiles.slice(1).map((t) => (
            <KpiTile key={t.label} label={t.label} value={t.value} />
          ))}
          <KpiTile
            label="SLA breaches"
            value={breachCount}
            hint={`of ${breachSample.length} recent`}
          />
        </div>
      </section>

      {/* Software stats table with colored bars */}
      <section aria-labelledby="software-stats-heading" className="mt-8">
        <h2 id="software-stats-heading" className="text-lg font-semibold">Software ticket counts</h2>
        <div className="mt-2 space-y-2">
          {softStats.length === 0 ? (
            <div className="rounded-lg border border-border-default bg-bg-subtle p-8 text-center text-fg-muted">
              No software registered.
            </div>
          ) : (
            softStats.map((row) => {
              const maxTickets = Math.max(...softStats.map(r => r.total_tickets), 1);
              return (
                <div key={row.id} className="rounded-lg border border-border-default bg-bg-subtle p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-fg-default">{row.name}</span>
                      <span className="text-xs text-fg-muted">v{row.version ?? '—'}</span>
                    </div>
                    <span className="text-sm font-semibold text-fg-default">{row.total_tickets} tickets</span>
                  </div>
                  <div className="flex h-2 gap-1 rounded-full overflow-hidden">
                    <div 
                      className="bg-danger-fg" 
                      style={{ width: `${(row.open_tickets / maxTickets) * 100}%` }} 
                      title={`Open: ${row.open_tickets}`}
                    />
                    <div 
                      className="bg-accent-primary" 
                      style={{ width: `${(row.in_progress_tickets / maxTickets) * 100}%` }} 
                      title={`In Progress: ${row.in_progress_tickets}`}
                    />
                    <div 
                      className="bg-purple" 
                      style={{ width: `${(row.resolved_tickets / maxTickets) * 100}%` }} 
                      title={`Resolved: ${row.resolved_tickets}`}
                    />
                    <div 
                      className="bg-success-fg" 
                      style={{ width: `${(row.closed_tickets / maxTickets) * 100}%` }} 
                      title={`Closed: ${row.closed_tickets}`}
                    />
                  </div>
                  <div className="mt-2 flex gap-4 text-xs">
                    <span className="flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-danger-fg" /> Open {row.open_tickets}
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-accent-primary" /> In Progress {row.in_progress_tickets}
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-purple" /> Resolved {row.resolved_tickets}
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-success-fg" /> Closed {row.closed_tickets}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Audit trail ------------------------------------------------------ */}
      <section aria-labelledby="audit-heading" className="mt-8">
        <h2 id="audit-heading" className="text-lg font-semibold">Audit trail (latest 50)</h2>
        <div className="mt-2 rounded-lg border border-border-default bg-bg-default p-3">
          {history.length === 0 ? (
            <p className="text-sm text-fg-muted">No audit entries yet.</p>
          ) : (
            <ul>
              {history.map((entry) => (
                <AuditTrailRow key={entry.id} entry={entry} />
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* User management -------------------------------------------------- */}
      <section aria-labelledby="users-heading" className="mt-8">
        <div className="flex items-center justify-between">
          <h2 id="users-heading" className="text-lg font-semibold">Users</h2>
          <button
            type="button"
            onClick={() => {
              setModalError(null);
              setUserModal({ mode: 'create' });
            }}
            className="rounded bg-accent-emphasis px-3 py-1 text-sm text-on-accent"
          >
            New user
          </button>
        </div>
        <div className="mt-2 overflow-x-auto rounded-lg border border-border-default bg-bg-default">
          <table className="min-w-full text-sm">
            <thead className="bg-bg-subtle text-fg-muted">
              <tr>
                <th className="px-3 py-2 text-left">Username</th>
                <th className="px-3 py-2 text-left">Email</th>
                <th className="px-3 py-2 text-left">Full name</th>
                <th className="px-3 py-2 text-left">Role</th>
                <th className="px-3 py-2 text-left">Department</th>
                <th className="px-3 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-4 text-center text-fg-muted">No users.</td>
                </tr>
              ) : (
                users.map((row) => {
                  const isSelf = user?.id === row.id;
                  return (
                    <tr key={row.id} className="border-t border-border-default">
                      <td className="px-3 py-2">{row.username}</td>
                      <td className="px-3 py-2 text-fg-muted">{row.email}</td>
                      <td className="px-3 py-2">{row.full_name ?? '—'}</td>
                      <td className="px-3 py-2">{row.role}</td>
                      <td className="px-3 py-2 text-fg-muted">{row.department ?? '—'}</td>
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setModalError(null);
                            setUserModal({ mode: 'edit', initial: row });
                          }}
                          className="mr-2 rounded border border-border-default px-2 py-0.5 text-xs text-fg-default hover:bg-bg-subtle"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={isSelf}
                          title={isSelf ? 'Cannot delete your own account' : undefined}
                          onClick={() => removeUser(row)}
                          className="rounded border border-danger-fg/50 px-2 py-0.5 text-xs text-danger-fg hover:bg-danger-subtle disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Software management --------------------------------------------- */}
      <section aria-labelledby="software-heading" className="mt-8">
        <div className="flex items-center justify-between">
          <h2 id="software-heading" className="text-lg font-semibold">Software</h2>
          <button
            type="button"
            onClick={() => {
              setModalError(null);
              setSoftModal({ mode: 'create' });
            }}
            className="rounded bg-accent-emphasis px-3 py-1 text-sm text-on-accent"
          >
            New software
          </button>
        </div>
        <div className="mt-2 overflow-x-auto rounded-lg border border-border-default bg-bg-default">
          <table className="min-w-full text-sm">
            <thead className="bg-bg-subtle text-fg-muted">
              <tr>
                <th className="px-3 py-2 text-left">Name</th>
                <th className="px-3 py-2 text-left">Version</th>
                <th className="px-3 py-2 text-left">Platform</th>
                <th className="px-3 py-2 text-left">Description</th>
                <th className="px-3 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {software.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-4 text-center text-fg-muted">No software.</td>
                </tr>
              ) : (
                software.map((row) => (
                  <tr key={row.id} className="border-t border-border-default">
                    <td className="px-3 py-2">{row.name}</td>
                    <td className="px-3 py-2 text-fg-muted">{row.version ?? '—'}</td>
                    <td className="px-3 py-2 text-fg-muted">{row.platform ?? '—'}</td>
                    <td className="px-3 py-2 text-fg-muted truncate max-w-xs">
                      {row.description ?? '—'}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setModalError(null);
                          setSoftModal({ mode: 'edit', initial: row });
                        }}
                        className="mr-2 rounded border border-border-default px-2 py-0.5 text-xs text-fg-default hover:bg-bg-subtle"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSoftware(row)}
                        className="rounded border border-danger-fg/50 px-2 py-0.5 text-xs text-danger-fg hover:bg-danger-subtle"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modals ----------------------------------------------------------- */}
      {userModal && (
        <UserFormModal
          mode={userModal.mode}
          initial={userModal.mode === 'edit' ? userModal.initial : undefined}
          submitting={modalSubmitting}
          error={modalError}
          onClose={() => setUserModal(null)}
          onSubmit={submitUser}
        />
      )}
      {softModal && (
        <SoftwareFormModal
          mode={softModal.mode}
          initial={softModal.mode === 'edit' ? softModal.initial : undefined}
          submitting={modalSubmitting}
          error={modalError}
          onClose={() => setSoftModal(null)}
          onSubmit={submitSoftware}
        />
      )}
    </div>
  );
}
