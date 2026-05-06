import type { ReactNode } from 'react';
import Link from 'next/link';
import type { Ticket, Priority } from '@/lib/types';
import { computeCompliance } from '@/lib/sla';
import { TicketStatusPill } from './TicketStatusPill';
import { SlaBadge } from './SlaBadge';
import { useState } from 'react';
import { useAuth } from '@/app/providers';
import { transitionStatus } from '@/lib/api';

// Color by priority - left border bar + accent
const priorityStyles: Record<Priority, string> = {
  critical: 'border-l-4 border-l-danger-fg bg-danger-subtle/30',
  high: 'border-l-4 border-l-accent-primary bg-accent-primary/10',
  medium: 'border-l-4 border-l-accent-emphasis bg-accent-emphasis/20',
  low: 'border-l-4 border-l-success-bg bg-success-subtle/20',
};

interface Props {
  ticket: Ticket;
  actions?: ReactNode;
  userId?: number;
}

export function TicketCard({ ticket, actions, userId }: Props) {
  const { fetchAuthed } = useAuth();
  const compliance = computeCompliance({
    created_at: ticket.created_at,
    priority: ticket.priority,
    resolved_at: ticket.resolved_at,
  });

  const priorityClass = priorityStyles[ticket.priority] || '';

  const [resolveReason, setResolveReason] = useState('');
  const [isResolving, setIsResolving] = useState(false);
  const [resolved, setResolved] = useState(false);

  const handleResolve = async () => {
    if (!resolveReason.trim()) return;
    setIsResolving(true);
    try {
      await transitionStatus(fetchAuthed, ticket.id, 'resolved', resolveReason);
      setResolved(true);
      // Refresh page after a brief delay to show success state
      setTimeout(() => {
        window.location.reload();
      }, 1000);
    } catch (error) {
      setIsResolving(false);
      console.error('Failed to resolve ticket:', error);
      // TODO: Show error to user
    }
  };

  return (
    <div className={`rounded border border-border-default bg-bg-default hover:bg-bg-subtle transition ${priorityClass}`}>
      <Link
        href={`/developer/tickets/${ticket.id}`}
        className="block p-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h3 className="truncate text-sm font-medium text-fg-default">{ticket.title}</h3>
              {/* Priority indicator dot */}
              <span
                className={`h-2 w-2 rounded-full ${
                  ticket.priority === 'critical' ? 'bg-danger-fg' :
                  ticket.priority === 'high' ? 'bg-accent-primary' :
                  ticket.priority === 'medium' ? 'bg-accent-emphasis' :
                  'bg-success-bg'
                }`}
                title={ticket.priority}
              />
            </div>
            <p className="mt-1 text-xs text-fg-muted">
              {ticket.software_name ?? 'Unknown software'}
              {' · '}
              {ticket.assigned_to_name ? `Assigned: ${ticket.assigned_to_name}` : 'Unassigned'}
            </p>
          </div>
          <div className="flex flex-shrink-0 flex-col items-end gap-1">
            <TicketStatusPill status={ticket.status} />
            <SlaBadge status={compliance} />
          </div>
        </div>
      </Link>
      {actions ? (
        <div className="border-t border-border-default px-4 py-2 flex justify-end">
          {actions}
        </div>
      ) : (
        // Show resolve button for tickets assigned to current user
        userId !== undefined && ticket.assigned_to === userId && ticket.status !== 'resolved' && ticket.status !== 'closed' ? (
          <div className="border-t border-border-default px-4 py-2 flex flex-col gap-2">
            {resolved ? (
              <div className="flex items-center gap-2 text-success-fg">
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                <span className="text-xs font-medium">Ticket resolved! Refreshing...</span>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <label className="text-xs text-fg-muted">Resolution note:</label>
                <textarea
                  value={resolveReason}
                  onChange={(e) => setResolveReason(e.target.value)}
                  placeholder="Describe how you resolved this issue..."
                  className="w-full p-2 rounded border border-border-default bg-bg-subtle text-fg-default text-sm focus:outline-none focus:ring-2 focus:ring-accent-primary resize-none"
                  rows={2}
                />
                <button
                  onClick={handleResolve}
                  disabled={isResolving || !resolveReason.trim()}
                  className={`w-full px-3 py-1.5 rounded text-xs font-medium transition-all ${
                    isResolving || !resolveReason.trim() 
                      ? 'bg-bg-emphasis text-fg-muted cursor-not-allowed' 
                      : 'bg-success-bg text-success-fg hover:bg-success-bg/80'
                  }`}
                >
                  {isResolving ? 'Resolving...' : 'Mark as Resolved'}
                </button>
              </div>
            )}
          </div>
        ) : null
      )}
    </div>
  );
}
