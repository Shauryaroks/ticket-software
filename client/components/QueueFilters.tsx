import type { Priority, Software } from '@/lib/types';

export type FilterState = {
  priority: Priority | 'all';
  software_id: number | 'all';
  sort: 'priority' | 'age';
};

interface Props {
  value: FilterState;
  onChange: (next: FilterState) => void;
  softwareOptions: Software[];
}

const PRIORITIES: (Priority | 'all')[] = ['all', 'critical', 'high', 'medium', 'low'];

export function QueueFilters({ value, onChange, softwareOptions }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded border border-border-default bg-bg-default p-3">
      {/* Priority chips */}
      <div className="flex items-center gap-1">
        {PRIORITIES.map((p) => {
          const active = value.priority === p;
          return (
            <button
              key={p}
              type="button"
              onClick={() => onChange({ ...value, priority: p })}
              className={
                'rounded px-2 py-1 text-xs ' +
                (active
                  ? 'bg-accent-emphasis text-on-accent'
                  : 'bg-bg-subtle text-fg-muted hover:text-fg-default')
              }
            >
              {p === 'all' ? 'All' : p}
            </button>
          );
        })}
      </div>

      {/* Software dropdown */}
      <select
        value={value.software_id === 'all' ? 'all' : String(value.software_id)}
        onChange={(e) =>
          onChange({
            ...value,
            software_id: e.target.value === 'all' ? 'all' : Number(e.target.value),
          })
        }
        className="rounded border border-border-default bg-bg-default px-2 py-1 text-xs text-fg-default"
      >
        <option value="all">All software</option>
        {softwareOptions.map((s) => (
          <option key={s.id} value={s.id}>{s.name}</option>
        ))}
      </select>

      {/* Sort toggle */}
      <div className="ml-auto flex items-center gap-1">
        {(['priority', 'age'] as const).map((s) => {
          const active = value.sort === s;
          return (
            <button
              key={s}
              type="button"
              onClick={() => onChange({ ...value, sort: s })}
              className={
                'rounded px-2 py-1 text-xs ' +
                (active
                  ? 'bg-accent-emphasis text-on-accent'
                  : 'bg-bg-subtle text-fg-muted hover:text-fg-default')
              }
            >
              {s === 'priority' ? 'By priority' : 'By age'}
            </button>
          );
        })}
      </div>
    </div>
  );
}
