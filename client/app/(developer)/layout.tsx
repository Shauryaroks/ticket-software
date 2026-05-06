'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/app/providers';

export default function DeveloperLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    if (isMobile) setSidebarOpen(false);
  }, [isMobile]);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      window.location.href = '/login';
      return;
    }
    if (user.role !== 'developer' && user.role !== 'admin') {
      window.location.href = `/${user.role}`;
    }
  }, [user, loading]);

  if (loading) return null;
  if (!user) return null;
  if (user.role !== 'developer' && user.role !== 'admin') return null;

  return (
    <div className="flex min-h-screen bg-bg-canvas">
      {/* Sidebar */}
      <aside
        className={`fixed left-0 top-0 z-40 h-screen border-r border-border-default bg-bg-subtle transition-all duration-300 ${
          sidebarOpen ? 'w-64' : 'w-16'
        }`}
        style={isMobile && !sidebarOpen ? { transform: 'translateX(-100%)' } : undefined}
      >
        <div className="flex h-14 items-center justify-between border-b border-border-default px-4">
          {sidebarOpen && (
            <span className="text-lg font-semibold text-fg-default">TicketFlow</span>
          )}
          <button
            type="button"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="rounded p-1 text-fg-muted hover:bg-bg-default"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              {sidebarOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
              )}
            </svg>
          </button>
        </div>

        {sidebarOpen && (
          <div className="border-b border-border-default p-4">
            <p className="text-sm font-medium text-fg-default">{user.full_name}</p>
            <p className="text-xs text-fg-muted">{user.role}</p>
          </div>
        )}

        <nav className="p-2">
          <a
            href="/developer"
            className="flex items-center gap-3 rounded px-3 py-2 text-sm text-fg-default hover:bg-bg-default"
          >
            <svg className="h-5 w-5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.25-3M9.75 17L15 12l-5.25-5zM15 12l-5.25 5.25" />
            </svg>
            {sidebarOpen && <span>Workspace</span>}
          </a>
          <a
            href="/developer/queue"
            className="flex items-center gap-3 rounded px-3 py-2 text-sm text-fg-default hover:bg-bg-default"
          >
            <svg className="h-5 w-5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
            </svg>
            {sidebarOpen && <span>Queue</span>}
          </a>
        </nav>

        <div className="absolute bottom-0 w-full border-t border-border-default p-2">
          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center gap-3 rounded px-3 py-2 text-sm text-fg-muted hover:bg-bg-default hover:text-fg-default"
          >
            <svg className="h-5 w-5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            {sidebarOpen && <span>Log out</span>}
          </button>
        </div>
      </aside>

      {isMobile && !sidebarOpen && (
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          className="fixed bottom-4 left-4 z-50 rounded-full bg-accent-emphasis p-3 text-on-accent shadow-lg"
        >
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
      )}

      <main className={`flex-1 transition-all duration-300 ${sidebarOpen ? 'ml-64' : 'ml-16'} ${isMobile ? 'p-4' : 'p-6'}`}>
        {children}
      </main>
    </div>
  );
}