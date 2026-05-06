'use client';

interface Props {
  label: string;
  value: number | string;
  hint?: string;
}

export function KpiTile({ label, value, hint }: Props) {
  return (
    <div className="rounded-lg border border-border-default bg-bg-default p-4 flex flex-col gap-1">
      <span className="text-xs uppercase tracking-wide text-fg-muted">{label}</span>
      <span className="text-2xl font-semibold text-fg-default">{value}</span>
      {hint ? <span className="text-xs text-fg-muted">{hint}</span> : null}
    </div>
  );
}
