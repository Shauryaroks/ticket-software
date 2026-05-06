'use client';
import type { HistoryEntry } from '@/lib/types';

function formatTime(iso: string): string {
  return new Date(iso).toLocaleString();
}

export function AuditTrailRow({ entry }: { entry: HistoryEntry }) {
  const hasValueChange = entry.old_value !== null || entry.new_value !== null;
  return (
    <li className="flex flex-col gap-1 border-b border-border-default py-3 last:border-b-0">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="font-medium text-fg-default">
          #{entry.ticket_id} — {entry.ticket_title}
        </span>
        <time
          dateTime={entry.timestamp}
          className="text-xs text-fg-muted whitespace-nowrap"
        >
          {formatTime(entry.timestamp)}
        </time>
      </div>
      <div className="text-xs text-fg-muted">
        <span className="font-medium">
          {entry.changed_by_name ?? `user #${entry.changed_by}`}
        </span>
        {' • '}
        <span>{entry.change_type}</span>
        {hasValueChange ? (
          <>
            {' • '}
            <span>
              {entry.old_value ?? '∅'} → {entry.new_value ?? '∅'}
            </span>
          </>
        ) : null}
      </div>
    </li>
  );
}
