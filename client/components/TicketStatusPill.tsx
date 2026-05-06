import type { TicketStatus } from '@/lib/types';

const TONE: Record<TicketStatus, string> = {
  open:        'bg-accent-subtle text-accent-fg border-border-default',
  in_progress: 'bg-attention-subtle text-attention-fg border-attention',
  resolved:    'bg-success-subtle text-success-emphasis border-success',
  closed:      'bg-neutral-subtle text-neutral-fg border-border-default',
  rejected:    'bg-danger-subtle text-danger-fg border-danger',
};

const LABEL: Record<TicketStatus, string> = {
  open:        'Open',
  in_progress: 'In progress',
  resolved:    'Resolved',
  closed:      'Closed',
  rejected:    'Rejected',
};

export function TicketStatusPill({ status }: { status: TicketStatus }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${TONE[status]}`}>
      {LABEL[status]}
    </span>
  );
}
