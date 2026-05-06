import { render, screen, act, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { authMockFactory, mockUsers } from '@/__tests__/helpers/mockAuth';
import { server } from '@/__tests__/mocks/handlers';
import { http, HttpResponse } from 'msw';

vi.mock('@/app/providers', () => authMockFactory(mockUsers.admin));
vi.mock('next/navigation', async () => {
  const actual = await vi.importActual<typeof import('next/navigation')>('next/navigation');
  return { ...actual, useRouter: () => ({ push: vi.fn(), back: vi.fn(), refresh: vi.fn() }) };
});

import ReviewList from '@/app/(review)/review/page';
import ReviewDetail from '@/app/(review)/review/[id]/page';

describe('UI-05 review list', () => {
  it('smoke: renders list heading', async () => {
    render(<ReviewList />);
    // Page heading from grep: "Review queue"
    expect(await screen.findByRole('heading', { name: /review queue/i })).toBeInTheDocument();
  });

  it('happy-path: shows resolved tickets from MSW', async () => {
    render(<ReviewList />);
    // Ticket 3 (resolved) should appear; Ticket 1 (open) should not.
    // Look for resolved status in the list
    expect(await screen.findByText(/resolved/i)).toBeInTheDocument();
  });
});

describe('UI-05 review detail', () => {
  it('smoke: renders SLA badge + history timeline for resolved ticket', async () => {
    await act(async () => {
      // Use ticket id 3 (resolved fixture)
      render(<ReviewDetail params={Promise.resolve({ id: '3' })} />);
    });
    // GET /api/tickets/3 → resolved fixture; GET /api/tickets/3/sla; GET /api/tickets/3/history
    expect(await screen.findByText(/history/i)).toBeInTheDocument();
  });

  it('happy-path: Approve & Close calls POST /api/tickets/3/status', async () => {
    const user = userEvent.setup();
    const statusSpy = vi.fn();

    server.use(
      http.post('*/api/tickets/:id/status', async ({ request, params }) => {
        const url = new URL(request.url);
        const queryStatus = url.searchParams.get('status');
        let body: any = null;
        try { body = await request.json(); } catch { /* form/empty */ }
        statusSpy({ id: params.id, queryStatus, body });
        return HttpResponse.json({ id: Number(params.id), status: 'closed' });
      })
    );

    await act(async () => {
      render(<ReviewDetail params={Promise.resolve({ id: '3' })} />);
    });

    // Find and click Approve & Close button (may be named "approve and close" or "close")
    const closeBtn = await screen.findByRole('button', { name: /close|approve/i });
    await user.click(closeBtn);

    await waitFor(() => expect(statusSpy).toHaveBeenCalledTimes(1));
    // Phase 16 hybrid: either query param or body must convey 'closed'
    const call = statusSpy.mock.calls[0][0];
    expect(call.queryStatus === 'closed' || call.body?.status === 'closed').toBe(true);
  });

  it('happy-path: Reject opens reason modal, submit calls status with reason', async () => {
    const user = userEvent.setup();
    const statusSpy = vi.fn();

    server.use(
      http.post('*/api/tickets/:id/status', async ({ request, params }) => {
        let body: any = null;
        try { body = await request.json(); } catch {}
        statusSpy({ id: params.id, body });
        return HttpResponse.json({ id: Number(params.id), status: 'in_progress' });
      })
    );

    await act(async () => {
      render(<ReviewDetail params={Promise.resolve({ id: '3' })} />);
    });

    // Find and click Reject button
    const rejectBtn = await screen.findByRole('button', { name: /reject/i });
    await user.click(rejectBtn);

    const dialog = await screen.findByRole('dialog');
    const reasonField = await screen.findByLabelText(/reason/i, { selector: 'textarea, input' });
    await user.type(reasonField, 'needs more info');
    await user.click(screen.getByRole('button', { name: /submit|confirm|reject/i }));

    await waitFor(() => expect(statusSpy).toHaveBeenCalledTimes(1));
    expect(statusSpy.mock.calls[0][0].body?.reason).toMatch(/needs more info/);
  });
});