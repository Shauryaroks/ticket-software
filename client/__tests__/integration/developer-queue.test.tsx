import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { authMockFactory, mockUsers } from '@/__tests__/helpers/mockAuth';
import { server } from '@/__tests__/mocks/handlers';
import { http, HttpResponse } from 'msw';

vi.mock('@/app/providers', () => authMockFactory(mockUsers.developer));

import DeveloperQueue from '@/app/(developer)/developer/queue/page';

describe('UI-03 developer queue', () => {
  it('smoke: renders queue with column structure', async () => {
    render(<DeveloperQueue />);
    // Page heading from grep: "Developer Queue"
    expect(await screen.findByRole('heading', { name: /developer queue/i })).toBeInTheDocument();
  });

  it('happy-path: clicking Claim posts to /api/tickets/:id/assign?developer_id=N', async () => {
    const user = userEvent.setup();
    const assignSpy = vi.fn();

    // Override the assign handler to capture the call
    server.use(
      http.post('*/api/tickets/:id/assign', ({ request, params }) => {
        const url = new URL(request.url);
        assignSpy({ id: params.id, developer_id: url.searchParams.get('developer_id') });
        return HttpResponse.json({ id: Number(params.id), status: 'in_progress', assigned_to: 1 });
      })
    );

    render(<DeveloperQueue />);
    // Find Claim button - may be named "Claim" or "Assign to me"
    const claimBtn = await screen.findByRole('button', { name: /claim|assign to me/i });
    await user.click(claimBtn);
    await waitFor(() => expect(assignSpy).toHaveBeenCalledTimes(1));
    // developer_id query param MUST be present (real endpoint contract)
    expect(assignSpy.mock.calls[0][0].developer_id).toBeTruthy();
  });
});