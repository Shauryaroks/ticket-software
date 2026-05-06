import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { AuthProvider } from '@/app/providers';
import LoginPage from '@/app/(auth)/login/page';

describe('login (real AuthProvider)', () => {
  beforeEach(() => {
    // Stub window.location to prevent hard-redirect crash in happy-dom
    // AuthProvider uses window.location.href = ... for hard redirect
    const originalLocation = window.location;
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...originalLocation, href: 'http://localhost/', assign: vi.fn() },
    });
  });

  afterEach(() => {
    // Clean up localStorage from previous test runs
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('smoke: renders login form', () => {
    render(
      <AuthProvider>
        <LoginPage />
      </AuthProvider>
    );
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
  });

  it('happy-path: submits credentials and stores token in localStorage', async () => {
    const user = userEvent.setup();

    render(
      <AuthProvider>
        <LoginPage />
      </AuthProvider>
    );

    // Login uses username (not email) per backend OAuth2PasswordRequestForm
    await user.type(screen.getByLabelText(/username/i), 'employee1');
    await user.type(screen.getByLabelText(/password/i), 'emp123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    // MSW POST /api/auth/login returns { access_token, token_type }
    // AuthProvider stores the token in localStorage under 'auth_token'
    // Assert via localStorage since location was stubbed
    await vi.waitFor(() => {
      expect(localStorage.getItem('auth_token')).toBeTruthy();
    });
  });
});