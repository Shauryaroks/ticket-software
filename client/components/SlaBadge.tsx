import type { SlaInfo } from '@/lib/types';

interface Props {
  /** When omitted (UI-01 row variant), pass `status` directly via the prop below. */
  sla?: SlaInfo;
  /** Color-only variant (UI-01 row): pass status when full SlaInfo is unavailable. */
  status?: 'compliant' | 'breached';
  /** Optional countdown text (UI-02 supplies this; UI-01 leaves undefined). */
  children?: React.ReactNode;
}

export function SlaBadge({ sla, status, children }: Props) {
  const s = status ?? sla?.status ?? 'compliant';
  const cls = s === 'breached'
    ? 'bg-danger-subtle text-danger-fg border-danger'
    : 'bg-success-subtle text-success-emphasis border-success';
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs ${cls}`}>
      {s === 'breached' ? 'SLA breached' : 'SLA on track'}
      {children}
    </span>
  );
}
