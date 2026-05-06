import type { Priority } from '@/lib/types';

const TONE: Record<Priority, string> = {
  low:      'bg-neutral-subtle text-neutral-fg',
  medium:   'bg-accent-subtle text-accent-fg',
  high:     'bg-attention-subtle text-attention-fg',
  critical: 'bg-danger-subtle text-danger-fg',
};

export function PriorityBadge({ priority }: { priority: Priority }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium uppercase tracking-wide ${TONE[priority]}`}>
      {priority}
    </span>
  );
}
