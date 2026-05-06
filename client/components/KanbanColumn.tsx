import type { ReactNode } from 'react';
import type { Ticket } from '@/lib/types';

interface Props {
  title: string;
  tickets: Ticket[];
  emptyState: string;
  renderCard: (ticket: Ticket) => ReactNode;
}

export function KanbanColumn({ title, tickets, emptyState, renderCard }: Props) {
  return (
    <section className="flex flex-col rounded border border-border-default bg-bg-default">
      <header className="flex items-center justify-between border-b border-border-default px-3 py-2">
        <h2 className="text-sm font-medium text-fg-default">{title}</h2>
        <span className="rounded bg-bg-subtle px-2 py-0.5 text-xs text-fg-muted">
          {tickets.length}
        </span>
      </header>
      <div className="flex flex-col gap-2 p-2 overflow-y-auto max-h-[calc(100vh-12rem)]">
        {tickets.length === 0 ? (
          <p className="px-2 py-6 text-center text-xs text-fg-muted">{emptyState}</p>
        ) : (
          tickets.map((t) => <div key={t.id}>{renderCard(t)}</div>)
        )}
      </div>
    </section>
  );
}
