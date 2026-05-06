import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { authMockFactory, mockUsers } from '@/__tests__/helpers/mockAuth';

// vi.mock is hoisted; must be at module top.
vi.mock('@/app/providers', () => authMockFactory(mockUsers.employee));

import EmployeeDashboard from '@/app/(employee)/employee/page';

describe('UI-01 employee dashboard', () => {
  it('smoke: renders heading', async () => {
    render(<EmployeeDashboard />);
    // Page heading from grep: "My tickets"
    expect(await screen.findByRole('heading', { name: /my tickets/i })).toBeInTheDocument();
  });

  it('happy-path: lists tickets from MSW handler', async () => {
    render(<EmployeeDashboard />);
    // 5 fixtures: 2 open, 1 in_progress, 1 resolved, 1 closed (lowercase TicketStatus enum)
    const rows = await screen.findAllByText(/open|in[_ ]progress|resolved|closed/i);
    expect(rows.length).toBeGreaterThan(0);
  });
});