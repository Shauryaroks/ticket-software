'use client';
import type { Ticket, TicketStatus, Developer } from '@/lib/types';

interface Props {
  ticket: Ticket;
  myDeveloper: Developer | null;          // null = not a developer; hide claim
  isBusy: boolean;
  onClaim: () => void | Promise<void>;
  onTransition: (next: TicketStatus) => void | Promise<void>;
}

export function ActionBar({ ticket, myDeveloper, isBusy, onClaim, onTransition }: Props) {
  const myDevId = myDeveloper?.id ?? null;
  const assignedToMe = myDevId !== null && ticket.assigned_to === myDevId;

  if (
    ticket.status === 'closed' ||
    ticket.status === 'resolved' ||
    ticket.status === 'rejected'
  ) {
    const banner =
      ticket.status === 'resolved' ? 'Awaiting review' :
      ticket.status === 'closed'   ? 'Closed' :
                                     'Rejected';
    return (
      <p className="rounded border border-border-default bg-bg-subtle px-3 py-1 text-sm text-fg-muted">
        {banner}
      </p>
    );
  }

  // status is open | in_progress
  return (
    <div className="flex flex-wrap gap-2">
      {ticket.status === 'open' && ticket.assigned_to === null && myDevId !== null && (
        <button
          type="button"
          onClick={onClaim}
          disabled={isBusy}
          className="rounded bg-accent-emphasis px-3 py-1 text-sm text-on-accent disabled:opacity-50"
        >
          Claim
        </button>
      )}
      {ticket.status === 'open' && assignedToMe && (
        <button
          type="button"
          onClick={() => onTransition('in_progress')}
          disabled={isBusy}
          className="rounded bg-accent-emphasis px-3 py-1 text-sm text-on-accent disabled:opacity-50"
        >
          Start
        </button>
      )}
      {ticket.status === 'in_progress' && assignedToMe && (
        <button
          type="button"
          onClick={() => onTransition('resolved')}
          disabled={isBusy}
          className="rounded bg-success-emphasis px-3 py-1 text-sm text-on-accent disabled:opacity-50"
        >
          Resolve
        </button>
      )}
      {/* In_progress AND assigned to someone else: no actionable buttons (read-only).
          Phase 14 does NOT include reassign UI — lands in Phase 15+. */}
    </div>
  );
}
