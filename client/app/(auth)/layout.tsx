// client/app/(auth)/layout.tsx
// Server Component — no 'use client'. Auth pages (login) don't gate on user
// state because they ARE the entry point for unauthenticated visitors.

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-bg-canvas px-4">
      {children}
    </div>
  );
}