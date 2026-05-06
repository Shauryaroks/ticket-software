'use client';
import { useState } from 'react';
import type { Software, TicketCreate, Priority } from '@/lib/types';

interface Props {
  open: boolean;
  software: Software[];
  submitting: boolean;
  onClose: () => void;
  onSubmit: (body: TicketCreate) => Promise<void> | void;
}

const PRIORITIES: Priority[] = ['low', 'medium', 'high', 'critical'];

export function NewTicketForm({ open, software, submitting, onClose, onSubmit }: Props) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<Priority>('medium');
  const [softwareId, setSoftwareId] = useState<number | ''>('');

  if (!open) return null;

  const noSoftware = software.length === 0;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (typeof softwareId !== 'number') return;
    await onSubmit({
      title: title.trim(),
      description: description.trim() || undefined,
      priority,
      software_id: softwareId,
    });
    setTitle(''); setDescription(''); setPriority('medium'); setSoftwareId('');
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-ticket-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-bg-canvas/60"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg rounded-lg bg-bg-default p-6 shadow-lg border border-border-default"
      >
        <h2 id="new-ticket-title" className="text-lg font-semibold text-fg-default">File new ticket</h2>

        <label className="mt-4 block text-sm text-fg-default">
          Title
          <input
            required maxLength={200}
            value={title} onChange={(e) => setTitle(e.target.value)}
            className="mt-1 block w-full rounded border border-border-default bg-bg-default px-2 py-1 text-fg-default"
          />
        </label>

        <label className="mt-3 block text-sm text-fg-default">
          Description
          <textarea
            rows={4} maxLength={2000}
            value={description} onChange={(e) => setDescription(e.target.value)}
            className="mt-1 block w-full rounded border border-border-default bg-bg-default px-2 py-1 text-fg-default"
          />
        </label>

        <label className="mt-3 block text-sm text-fg-default">
          Priority
          <select
            value={priority} onChange={(e) => setPriority(e.target.value as Priority)}
            className="mt-1 block w-full rounded border border-border-default bg-bg-default px-2 py-1 text-fg-default"
          >
            {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>

        <label className="mt-3 block text-sm text-fg-default">
          Software
          <select
            required
            value={softwareId === '' ? '' : String(softwareId)}
            onChange={(e) => setSoftwareId(e.target.value ? Number(e.target.value) : '')}
            disabled={noSoftware}
            className="mt-1 block w-full rounded border border-border-default bg-bg-default px-2 py-1 text-fg-default"
          >
            <option value="" disabled>{noSoftware ? '— No software registered —' : 'Select software…'}</option>
            {software.map((s) => <option key={s.id} value={s.id}>{s.name}{s.version ? ` (${s.version})` : ''}</option>)}
          </select>
          {noSoftware && (
            <span className="mt-1 block text-xs text-fg-muted">No software registered — contact admin.</span>
          )}
        </label>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button" onClick={onClose}
            className="rounded border border-border-default px-3 py-1 text-sm text-fg-default hover:bg-bg-subtle"
          >
            Cancel
          </button>
          <button
            type="submit" disabled={submitting || noSoftware || !title.trim() || softwareId === ''}
            className="rounded bg-accent-emphasis px-3 py-1 text-sm text-on-accent disabled:opacity-50"
          >
            {submitting ? 'Submitting…' : 'Submit'}
          </button>
        </div>
      </form>
    </div>
  );
}
