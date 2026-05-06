import '@testing-library/jest-dom';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { setupServer } from 'msw/node';
import { handlers } from './mocks/handlers';

// Disable MSW 2.x experimental features that are incompatible with happy-dom
// These features use TypedEvent which happy-dom doesn't fully support
process.env.MSW_EXPERIMENTAL = 'false';

export const server = setupServer(...handlers);

// Use onUnhandledRequest: 'bypass' to avoid errors with unmocked requests
// and disable the experimental HTTP interceptor that causes happy-dom issues
beforeAll(() => server.listen({ onUnhandledRequest: 'bypass' }));
afterEach(() => {
  server.resetHandlers();
  localStorage.clear();
});
afterAll(() => server.close());
