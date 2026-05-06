'use client';
import { useEffect } from 'react';
import { useAuth } from '@/app/providers';

// Phase 16-04 — D-95 — root redirects to login or to role-appropriate landing.
// Replaces the 639-line legacy SPA (closes triage #11).
export default function Root() {
  const { user, loading } = useAuth();
  useEffect(() => {
    if (loading) return;
    window.location.href = user ? `/${user.role}` : '/login';
  }, [user, loading]);
  return null;
}
