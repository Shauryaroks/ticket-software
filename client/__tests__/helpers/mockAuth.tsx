import type { ReactNode } from 'react';
import { vi } from 'vitest';
import type { Role, User } from '@/lib/types';

// Real role enum from lib/types.ts: 'employee' | 'developer' | 'admin'
// (NO 'reviewer' role — admin acts as reviewer per Phase 13/16.)
export const mockUsers = {
  employee: {
    id: 2,
    username: 'employee1',
    email: 'employee1@test',
    full_name: 'Employee One',
    role: 'employee' as Role,
    department: null,
    phone: null,
    created_at: new Date().toISOString(),
  } satisfies User,
  developer: {
    id: 3,
    username: 'dev1',
    email: 'dev1@test',
    full_name: 'Dev One',
    role: 'developer' as Role,
    department: null,
    phone: null,
    created_at: new Date().toISOString(),
  } satisfies User,
  admin: {
    id: 1,
    username: 'admin',
    email: 'admin@test',
    full_name: 'Admin',
    role: 'admin' as Role,
    department: null,
    phone: null,
    created_at: new Date().toISOString(),
  } satisfies User,
} as const;

// Mock API_URL to match what providers.tsx uses
const MOCK_API_URL = 'http://localhost/api';

// Factory returns the module-shape that vi.mock expects.
// Each test file calls: vi.mock('@/app/providers', () => authMockFactory(mockUsers.employee));
export function authMockFactory(user: User | null) {
  return {
    AuthProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
    useAuth: () => ({
      user,
      // Wrap fetchAuthed to include API_URL prefix like the real implementation
      fetchAuthed: (input: string, init?: RequestInit) => {
        const url = input.startsWith('http') ? input : `${MOCK_API_URL}${input}`;
        return globalThis.fetch(url, init);
      },
      loading: false,
      login: vi.fn().mockResolvedValue(undefined),
      logout: vi.fn(),
    }),
    UnauthorizedError: class UnauthorizedError extends Error {},
  };
}