'use client';

// Phase 16-03 UI-05 — Review Portal action bar.
// Replaces UI-02 <ActionBar> for the admin /review/[id] workspace.
// Two actions per D-94:
//   - Approve & Close → transitionStatus(id, 'closed')        (no reason; query-param path)
//   - Reject          → modal → transitionStatus(id, 'in_progress', reason)  (JSON body)
// Modal pattern mirrors NewTicketForm.tsx / UserFormModal.tsx (no new deps).

import { useState } from 'react';
import { useAuth } from '@/app/providers';
import { transitionStatus } from '@/lib/api';

interface Props {
  ticketId: number;
  /** Parent re-fetches ticket + history after a successful transition. */
  onTransitioned: () => void | Promise<void>;
}

const REASON_MAX = 500;

export function ReviewActionBar({ ticketId, onTransitioned }: Props) {
  const { fetchAuthed } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState('');

  async function approveAndClose() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await transitionStatus(fetchAuthed, ticketId, 'closed');
      await onTransitioned();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  function openReject() {
    if (busy) return;
    setReason('');
    setError(null);
    setRejectOpen(true);
  }

  function cancelReject() {
    setRejectOpen(false);
    setReason('');
    setError(null);
  }

  async function submitReject() {
    const trimmed = reason.trim();
    if (trimmed.length === 0) {
      setError('Reason is required to reject.');
      return;
    }
    if (trimmed.length > REASON_MAX) {
      setError(`Reason must be ${REASON_MAX} characters or fewer.`);
      return;
    }
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await transitionStatus(fetchAuthed, ticketId, 'in_progress', trimmed);
      setRejectOpen(false);
      setReason('');
      await onTransitioned();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-2">
      {error && !rejectOpen ? (
        <p className="text-xs text-danger-fg">{error}</p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={approveAndClose}
          disabled={busy}
          className="rounded bg-success-emphasis px-3 py-1 text-sm text-on-accent disabled:opacity-50"
        >
          Approve &amp; Close
        </button>
        <button
          type="button"
          onClick={openReject}
          disabled={busy}
          className="rounded border border-danger bg-danger-subtle px-3 py-1 text-sm text-danger-fg disabled:opacity-50"
        >
          Reject
        </button>
      </div>

      {rejectOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reject-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-bg-canvas/80 p-4"
        >
          <div className="w-full max-w-lg rounded border border-border-default bg-bg-default p-4 shadow-lg">
            <h3
              id="reject-modal-title"
              className="text-sm font-semibold text-fg-default"
            >
              Reject ticket — provide a reason
            </h3>
            <p className="mt-1 text-xs text-fg-muted">
              The ticket returns to In progress and the reason is recorded
              in its history.
            </p>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={4}
              maxLength={REASON_MAX}
              placeholder="Why is this being sent back?"
              className="mt-3 w-full rounded border border-border-default bg-bg-canvas p-2 text-sm text-fg-default placeholder:text-fg-muted"
            />
            <div className="mt-1 flex justify-between text-xs text-fg-muted">
              <span>{reason.length}/{REASON_MAX}</span>
              {error ? <span className="text-danger-fg">{error}</span> : null}
            </div>
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={cancelReject}
                disabled={busy}
                className="rounded border border-border-default bg-bg-default px-3 py-1 text-sm text-fg-default disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submitReject}
                disabled={busy || reason.trim().length === 0}
                className="rounded bg-danger px-3 py-1 text-sm text-on-accent disabled:opacity-50"
              >
                Submit rejection
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
