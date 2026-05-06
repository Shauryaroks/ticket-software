import type { TicketHistoryEntry } from '@/lib/types';

interface Props {
  entries: TicketHistoryEntry[];
}

function formatChange(e: TicketHistoryEntry): string {
  if (e.change_type === 'created') return 'Ticket created';
  if (e.change_type === 'status_change' || e.change_type === 'status_changed') {
    return `Status: ${e.old_value ?? '—'} → ${e.new_value ?? '—'}`;
  }
  if (e.change_type === 'assigned') {
    return `Assigned: ${e.old_value ?? 'Unassigned'} → ${e.new_value ?? 'Unassigned'}`;
  }
  if (e.change_type === 'priority_change' || e.change_type === 'priority_changed') {
    return `Priority: ${e.old_value ?? '—'} → ${e.new_value ?? '—'}`;
  }
  return `${e.change_type}: ${e.old_value ?? '—'} → ${e.new_value ?? '—'}`;
}

export function HistoryTimeline({ entries }: Props) {
  if (entries.length === 0) {
    return <p className="text-xs text-fg-muted">No history entries yet.</p>;
  }
  // Sorted by timestamp ascending; backend should already return ordered, but be defensive.
  const sorted = [...entries].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  return (
    <ol className="relative ml-3 border-l border-border-default pl-4">
      {sorted.map((e) => (
        <li key={e.id} className="relative mb-3 last:mb-0">
          <span
            aria-hidden="true"
            className="absolute -left-5 top-1 h-3 w-3 rounded-full bg-accent-emphasis"
          />
          <p className="text-sm text-fg-default">{formatChange(e)}</p>
          <p className="text-xs text-fg-muted">
            <time dateTime={e.timestamp}>{new Date(e.timestamp).toLocaleString()}</time>
            {' · changed by user #'}{e.changed_by}
          </p>
        </li>
      ))}
    </ol>
  );
}
