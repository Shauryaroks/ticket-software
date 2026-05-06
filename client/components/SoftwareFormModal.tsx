'use client';
import { useState } from 'react';
import type { Software, SoftwareCreate, SoftwareUpdate } from '@/lib/types';

type Mode = 'create' | 'edit';

interface Props {
  mode: Mode;
  initial?: Software;
  submitting: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (body: SoftwareCreate | SoftwareUpdate) => Promise<void> | void;
}

export function SoftwareFormModal({ mode, initial, submitting, error, onClose, onSubmit }: Props) {
  const [name, setName] = useState(initial?.name ?? '');
  const [version, setVersion] = useState(initial?.version ?? '');
  const [platform, setPlatform] = useState(initial?.platform ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const body = {
      name: name.trim(),
      version: version.trim() || null,
      platform: platform.trim() || null,
      description: description.trim() || null,
    };
    await onSubmit(body);
  }

  const title = mode === 'create' ? 'Create software' : `Edit software: ${initial?.name ?? ''}`;
  const submitLabel = mode === 'create' ? 'Create' : 'Save';
  const canSubmit = !submitting && name.trim() !== '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="software-form-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-bg-canvas/60"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg rounded-lg bg-bg-default p-6 shadow-lg border border-border-default"
      >
        <h2 id="software-form-title" className="text-lg font-semibold text-fg-default">{title}</h2>

        <label className="mt-4 block text-sm text-fg-default">
          Name
          <input
            required maxLength={100}
            value={name} onChange={(e) => setName(e.target.value)}
            className="mt-1 block w-full rounded border border-border-default bg-bg-default px-2 py-1 text-fg-default"
          />
        </label>

        <label className="mt-3 block text-sm text-fg-default">
          Version
          <input
            maxLength={50}
            value={version ?? ''} onChange={(e) => setVersion(e.target.value)}
            className="mt-1 block w-full rounded border border-border-default bg-bg-default px-2 py-1 text-fg-default"
          />
        </label>

        <label className="mt-3 block text-sm text-fg-default">
          Platform
          <input
            maxLength={50}
            value={platform ?? ''} onChange={(e) => setPlatform(e.target.value)}
            className="mt-1 block w-full rounded border border-border-default bg-bg-default px-2 py-1 text-fg-default"
          />
        </label>

        <label className="mt-3 block text-sm text-fg-default">
          Description
          <textarea
            rows={3} maxLength={2000}
            value={description ?? ''} onChange={(e) => setDescription(e.target.value)}
            className="mt-1 block w-full rounded border border-border-default bg-bg-default px-2 py-1 text-fg-default"
          />
        </label>

        {error && (
          <p className="mt-3 text-xs text-danger-fg" role="alert">{error}</p>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button" onClick={onClose}
            className="rounded border border-border-default px-3 py-1 text-sm text-fg-default hover:bg-bg-subtle"
          >
            Cancel
          </button>
          <button
            type="submit" disabled={!canSubmit}
            className="rounded bg-accent-emphasis px-3 py-1 text-sm text-on-accent disabled:opacity-50"
          >
            {submitting ? 'Saving…' : submitLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
