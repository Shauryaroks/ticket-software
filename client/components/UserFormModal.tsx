'use client';
import { useState } from 'react';
import type { Role, User, UserCreate, UserUpdate } from '@/lib/types';

type Mode = 'create' | 'edit';

interface Props {
  mode: Mode;
  initial?: User;
  submitting: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (body: UserCreate | UserUpdate) => Promise<void> | void;
}

const ROLES: Role[] = ['employee', 'developer', 'admin'];

export function UserFormModal({ mode, initial, submitting, error, onClose, onSubmit }: Props) {
  const [username, setUsername] = useState(initial?.username ?? '');
  const [email, setEmail] = useState(initial?.email ?? '');
  const [fullName, setFullName] = useState(initial?.full_name ?? '');
  const [role, setRole] = useState<Role>(initial?.role ?? 'employee');
  const [department, setDepartment] = useState(initial?.department ?? '');
  const [phone, setPhone] = useState(initial?.phone ?? '');
  const [password, setPassword] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (mode === 'create') {
      const body: UserCreate = {
        username: username.trim(),
        email: email.trim(),
        password,
        full_name: fullName.trim() || null,
        role,
        department: department.trim() || null,
        phone: phone.trim() || null,
      };
      await onSubmit(body);
    } else {
      // Edit mode: backend UserUpdate ignores username/email/password.
      const body: UserUpdate = {
        full_name: fullName.trim() || null,
        role,
        department: department.trim() || null,
        phone: phone.trim() || null,
      };
      await onSubmit(body);
    }
  }

  const title = mode === 'create' ? 'Create user' : `Edit user: ${initial?.username ?? ''}`;
  const submitLabel = mode === 'create' ? 'Create' : 'Save';
  const canSubmit =
    !submitting &&
    (mode === 'edit'
      ? true
      : username.trim() !== '' && email.trim() !== '' && password !== '');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-form-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-bg-canvas/60"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg rounded-lg bg-bg-default p-6 shadow-lg border border-border-default"
      >
        <h2 id="user-form-title" className="text-lg font-semibold text-fg-default">{title}</h2>

        {mode === 'create' && (
          <>
            <label className="mt-4 block text-sm text-fg-default">
              Username
              <input
                required maxLength={64}
                value={username} onChange={(e) => setUsername(e.target.value)}
                className="mt-1 block w-full rounded border border-border-default bg-bg-default px-2 py-1 text-fg-default"
              />
            </label>
            <label className="mt-3 block text-sm text-fg-default">
              Email
              <input
                required type="email" maxLength={255}
                value={email} onChange={(e) => setEmail(e.target.value)}
                className="mt-1 block w-full rounded border border-border-default bg-bg-default px-2 py-1 text-fg-default"
              />
            </label>
            <label className="mt-3 block text-sm text-fg-default">
              Password
              <input
                required type="password" minLength={1}
                value={password} onChange={(e) => setPassword(e.target.value)}
                className="mt-1 block w-full rounded border border-border-default bg-bg-default px-2 py-1 text-fg-default"
              />
            </label>
          </>
        )}

        <label className="mt-3 block text-sm text-fg-default">
          Full name
          <input
            maxLength={200}
            value={fullName ?? ''} onChange={(e) => setFullName(e.target.value)}
            className="mt-1 block w-full rounded border border-border-default bg-bg-default px-2 py-1 text-fg-default"
          />
        </label>

        <label className="mt-3 block text-sm text-fg-default">
          Role
          <select
            value={role} onChange={(e) => setRole(e.target.value as Role)}
            className="mt-1 block w-full rounded border border-border-default bg-bg-default px-2 py-1 text-fg-default"
          >
            {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </label>

        <label className="mt-3 block text-sm text-fg-default">
          Department
          <input
            maxLength={100}
            value={department ?? ''} onChange={(e) => setDepartment(e.target.value)}
            className="mt-1 block w-full rounded border border-border-default bg-bg-default px-2 py-1 text-fg-default"
          />
        </label>

        <label className="mt-3 block text-sm text-fg-default">
          Phone
          <input
            maxLength={50}
            value={phone ?? ''} onChange={(e) => setPhone(e.target.value)}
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
