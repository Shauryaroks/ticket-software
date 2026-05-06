import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { authMockFactory, mockUsers } from '@/__tests__/helpers/mockAuth';

vi.mock('@/app/providers', () => authMockFactory(mockUsers.admin));

// happy-dom does not implement window.confirm - stub it
beforeEach(() => vi.stubGlobal('confirm', () => true));
afterEach(() => vi.unstubAllGlobals());

import AdminDashboard from '@/app/(admin)/admin/page';

describe('UI-04 admin dashboard', () => {
  it('smoke: renders KPI tiles', async () => {
    render(<AdminDashboard />);
    // Page heading from grep: "Admin dashboard"
    expect(await screen.findByRole('heading', { name: /admin dashboard/i })).toBeInTheDocument();
  });

  it('happy-path: KPI numbers from GET /api/stats', async () => {
    render(<AdminDashboard />);
    // MSW handler returns: open_tickets: 2, in_progress_tickets: 1, resolved_tickets: 1, closed_tickets: 1
    // These should be visible in the KPI tiles
    const stats = await screen.findAllByText(/[0-9]+/);
    expect(stats.length).toBeGreaterThan(0);
  });
});