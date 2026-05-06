// client/app/(auth)/login/page.tsx
'use client';

import { useState } from 'react';
import { useAuth } from '@/app/providers';

export default function LoginPage() {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const me = await login(username, password);
      window.location.href = `/${me.role}`;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg-canvas">
      <div className="w-full max-w-md rounded-lg border border-border-default bg-bg-subtle p-8 shadow-lg">
        {/* Stitch-inspired header */}
        <div className="mb-6 text-center">
          <div className="mb-2 inline-flex h-12 w-12 items-center justify-center rounded-full bg-accent-emphasis">
            <svg className="h-6 w-6 text-on-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
            </svg>
          </div>
          <h1 className="text-2xl font-semibold text-fg-default">TicketFlow</h1>
          <p className="mt-1 text-sm text-fg-muted">Issue Management System</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="username" className="mb-1 block text-sm font-medium text-fg-muted">
              Username
            </label>
            <input
              id="username"
              type="text"
              autoComplete="username"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded border border-border-default bg-bg-canvas px-3 py-2 text-fg-default placeholder:text-fg-muted focus:border-accent-primary focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-1 block text-sm font-medium text-fg-muted">
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded border border-border-default bg-bg-canvas px-3 py-2 text-fg-default placeholder:text-fg-muted focus:border-accent-primary focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded border border-danger-fg/40 bg-danger-subtle px-3 py-2 text-sm text-danger-fg">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded bg-accent-emphasis px-4 py-2 font-medium text-on-accent hover:bg-accent-emphasis/80 disabled:opacity-60"
          >
            {submitting ? 'Signing in...' : 'Authenticate System'}
          </button>
        </form>

        {/* Footer */}
        <p className="mt-6 text-center text-xs text-fg-muted">
          &copy; 2024 TicketFlow. All operations monitored.
        </p>
      </div>
    </div>
  );
}