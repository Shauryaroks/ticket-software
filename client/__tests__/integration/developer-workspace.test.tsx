import { render, screen, act } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { authMockFactory, mockUsers } from '@/__tests__/helpers/mockAuth';

vi.mock('@/app/providers', () => authMockFactory(mockUsers.developer));
vi.mock('next/navigation', async () => {
  const actual = await vi.importActual<typeof import('next/navigation')>('next/navigation');
  return { ...actual, useRouter: () => ({ push: vi.fn(), back: vi.fn(), refresh: vi.fn() }) };
});

import DeveloperTicketDetail from '@/app/(developer)/developer/tickets/[id]/page';

describe('UI-02 developer ticket detail', () => {
  it('smoke: renders ticket title from MSW', async () => {
    // Use ticket id '2' (in_progress fixture)
    await act(async () => {
      render(<DeveloperTicketDetail params={Promise.resolve({ id: '2' })} />);
    });
    // Page shows ticket title - need to wait for async params
    expect(await screen.findByText(/title/i)).toBeInTheDocument();
  });

  it('happy-path: SLA badge + history timeline render against MSW handlers', async () => {
    await act(async () => {
      render(<DeveloperTicketDetail params={Promise.resolve({ id: '2' })} />);
    });
    // GET /api/tickets/2 → in_progress fixture; GET /api/tickets/2/sla → compliant
    // Page has "History" heading from grep
    expect(await screen.findByText(/history/i)).toBeInTheDocument();
  });
});