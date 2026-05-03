'use client';

import { useState, useEffect } from 'react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost/api';

interface User {
  id: number;
  username: string;
  email: string;
  full_name: string | null;
  role: string;
  department: string | null;
}

interface Ticket {
  id: number;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  software_id: number;
  created_at: string;
}

interface Software {
  id: number;
  name: string;
  version: string | null;
  description: string | null;
  platform: string | null;
}

interface Stats {
  total_tickets: number;
  open_tickets: number;
  in_progress_tickets: number;
  resolved_tickets: number;
  total_software: number;
  total_developers: number;
  total_users: number;
}

type NavItem = 'dashboard' | 'tickets' | 'software' | 'queue' | 'reviews' | 'admin';

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [activeNav, setActiveNav] = useState<NavItem>('dashboard');
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [software, setSoftware] = useState<Software[]>([]);
  const [stats, setStats] = useState<Stats>({} as Stats);

  useEffect(() => {
    const savedToken = localStorage.getItem('token');
    if (savedToken) {
      setToken(savedToken);
      fetchUser(savedToken);
    }
  }, []);

  const fetchUser = async (authToken: string) => {
    try {
      const res = await fetch(`${API_URL}/users/me`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const userData = await res.json();
        setUser(userData);
        fetchStats(authToken);
      } else {
        localStorage.removeItem('token');
        setToken(null);
      }
    } catch (err) {
      console.error('Failed to fetch user:', err);
    }
  };

  const fetchStats = async (authToken: string) => {
    try {
      const res = await fetch(`${API_URL}/stats`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        setStats(data);
      }
    } catch (err) {
      console.error('Failed to fetch stats:', err);
    }
  };

  const handleLogin = async (username: string, password: string) => {
    try {
      const formData = new URLSearchParams();
      formData.append('username', username);
      formData.append('password', password);
      
      const res = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData,
      });
      
      if (res.ok) {
        const data = await res.json();
        localStorage.setItem('token', data.access_token);
        setToken(data.access_token);
        fetchUser(data.access_token);
      } else {
        alert('Login failed - invalid credentials');
      }
    } catch (err) {
      console.error('Login error:', err);
      alert('Login failed - server error');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
  };

  const fetchTickets = async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/tickets`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setTickets(data);
      }
    } catch (err) {
      console.error('Failed to fetch tickets:', err);
    }
  };

  const fetchSoftware = async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/software`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setSoftware(data);
      }
    } catch (err) {
      console.error('Failed to fetch software:', err);
    }
  };

  useEffect(() => {
    if (!token) return;
    if (activeNav === 'tickets') fetchTickets();
    if (activeNav === 'software') fetchSoftware();
  }, [activeNav, token]);

  if (!token || !user) {
    return <LoginPage onLogin={handleLogin} />;
  }

  return (
    <div className="min-h-screen bg-[#0d1117] flex">
      {/* Sidebar */}
      <aside className="w-64 bg-[#161b22] border-r border-[#30363d] flex flex-col">
        <div className="p-4 border-b border-[#30363d]">
          <h1 className="text-xl font-bold text-[#58a6ff] flex items-center gap-2">
            <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
              <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z"/>
            </svg>
            TicketFlow
          </h1>
        </div>
        
        <nav className="flex-1 p-4 space-y-2">
          <NavButton active={activeNav === 'dashboard'} onClick={() => setActiveNav('dashboard')} icon={
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"/></svg>
          } label="Dashboard" />
          <NavButton active={activeNav === 'queue'} onClick={() => setActiveNav('queue')} icon={
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01"/></svg>
          } label="Ticket Queue" />
          <NavButton active={activeNav === 'tickets'} onClick={() => setActiveNav('tickets')} icon={
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
          } label="All Tickets" />
          {(user.role === 'admin' || user.role === 'developer') && (
            <>
              <NavButton active={activeNav === 'software'} onClick={() => setActiveNav('software')} icon={
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/></svg>
              } label="Software" />
              <NavButton active={activeNav === 'admin'} onClick={() => setActiveNav('admin')} icon={
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
              } label="Admin Panel" />
            </>
          )}
        </nav>

        <div className="p-4 border-t border-[#30363d]">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-[#58a6ff] flex items-center justify-center text-sm font-bold text-white">
              {user.username[0].toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-[#e6edf3] truncate">{user.full_name || user.username}</p>
              <p className="text-xs text-[#8b949e] capitalize">{user.role}</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <header className="h-16 bg-[#161b22] border-b border-[#30363d] flex items-center justify-between px-6">
          <div className="flex items-center gap-4">
            <h2 className="text-lg font-semibold text-[#e6edf3]">
              {activeNav === 'dashboard' && 'System Dashboard'}
              {activeNav === 'queue' && 'Ticket Queue'}
              {activeNav === 'tickets' && 'All Tickets'}
              {activeNav === 'software' && 'Software'}
              {activeNav === 'admin' && 'Admin Panel'}
            </h2>
          </div>
          <div className="flex items-center gap-4">
            <button className="p-2 text-[#8b949e] hover:text-[#e6edf3] hover:bg-[#30363d] rounded-lg">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"/></svg>
            </button>
            <button className="p-2 text-[#8b949e] hover:text-[#e6edf3] hover:bg-[#30363d] rounded-lg">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
            </button>
            <button onClick={handleLogout} className="text-sm text-[#8b949e] hover:text-[#e6edf3]">Logout</button>
          </div>
        </header>

        {/* Content Area */}
        <main className="flex-1 p-6 overflow-auto">
          {activeNav === 'dashboard' && <DashboardView stats={stats} user={user} tickets={tickets} token={token} onCreateTicket={fetchTickets} />}
          {activeNav === 'queue' && <TicketQueue tickets={tickets} token={token} onRefresh={fetchTickets} />}
          {activeNav === 'tickets' && <TicketsView tickets={tickets} token={token} onRefresh={fetchTickets} />}
          {activeNav === 'software' && <SoftwareView software={software} />}
          {activeNav === 'admin' && <AdminView stats={stats} />}
        </main>
      </div>
    </div>
  );
}

function NavButton({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
        active ? 'bg-[#58a6ff] text-white' : 'text-[#8b949e] hover:bg-[#30363d] hover:text-[#e6edf3]'
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function LoginPage({ onLogin }: { onLogin: (u: string, p: string) => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  return (
    <div className="min-h-screen bg-[#0d1117] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-[#58a6ff] flex items-center justify-center gap-3">
            <svg className="w-10 h-10" fill="currentColor" viewBox="0 0 24 24">
              <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z"/>
            </svg>
            TicketFlow
          </h1>
          <p className="text-[#8b949e] mt-2">Corporate Ticket Management System</p>
        </div>
        <div className="bg-[#161b22] rounded-xl shadow-lg p-8 border border-[#30363d]">
          <h2 className="text-xl font-semibold text-[#e6edf3] mb-6 text-center">Sign In</h2>
          <form onSubmit={(e) => { e.preventDefault(); onLogin(username, password); }} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-[#8b949e] mb-1">Username</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-4 py-3 bg-[#0d1117] border border-[#30363d] rounded-lg text-[#e6edf3] focus:outline-none focus:border-[#58a6ff] focus:border-2 transition-colors"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#8b949e] mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 bg-[#0d1117] border border-[#30363d] rounded-lg text-[#e6edf3] focus:outline-none focus:border-[#58a6ff] focus:border-2 transition-colors"
                required
              />
            </div>
            <button type="submit" className="w-full bg-[#238636] text-white py-3 rounded-lg hover:bg-[#2ea043] transition-colors font-medium">
              Login
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

function DashboardView({ stats, user, tickets, token, onCreateTicket }: { stats: Stats; user: User; tickets: Ticket[]; token: string; onCreateTicket: () => void }) {
  const [recentTickets, setRecentTickets] = useState<Ticket[]>([]);

  useEffect(() => {
    if (token) {
      fetch(`${API_URL}/tickets`, { headers: { Authorization: `Bearer ${token}` } })
        .then(r => r.json())
        .then(setRecentTickets)
        .catch(console.error);
    }
  }, [token]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#e6edf3]">Welcome back, {user.full_name?.split(' ')[0] || user.username}!</h1>
          <p className="text-[#8b949e]">Here's what's happening with your tickets today.</p>
        </div>
        <div className="flex items-center gap-2 text-sm text-[#8b949e]">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>
          Last 30 Days
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Tickets" value={stats.total_tickets || 0} trend="+12.5%" trendUp color="#58a6ff" icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
        } />
        <StatCard label="Open Tickets" value={stats.open_tickets || 0} trend="+5.2%" trendUp color="#f0883e" icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
        } />
        <StatCard label="In Progress" value={stats.in_progress_tickets || 0} color="#a371f7" icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>
        } />
        <StatCard label="Resolved" value={stats.resolved_tickets || 0} trend="+15.3%" trendUp color="#3fb950" icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
        } />
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Ticket Distribution */}
        <div className="bg-[#161b22] rounded-xl p-6 border border-[#30363d]">
          <h3 className="text-lg font-semibold text-[#e6edf3] mb-4">Ticket Distribution</h3>
          <div className="space-y-4">
            <ProgressBar label="Open" value={(stats.open_tickets || 0) / Math.max(stats.total_tickets || 1) * 100} color="#58a6ff" />
            <ProgressBar label="In Progress" value={(stats.in_progress_tickets || 0) / Math.max(stats.total_tickets || 1) * 100} color="#a371f7" />
            <ProgressBar label="Resolved" value={(stats.resolved_tickets || 0) / Math.max(stats.total_tickets || 1) * 100} color="#3fb950" />
          </div>
        </div>

        {/* Quick Stats */}
        <div className="bg-[#161b22] rounded-xl p-6 border border-[#30363d]">
          <h3 className="text-lg font-semibold text-[#e6edf3] mb-4">Quick Overview</h3>
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-[#0d1117] rounded-lg p-4">
              <p className="text-2xl font-bold text-[#58a6ff]">{stats.total_software || 0}</p>
              <p className="text-sm text-[#8b949e]">Software</p>
            </div>
            <div className="bg-[#0d1117] rounded-lg p-4">
              <p className="text-2xl font-bold text-[#a371f7]">{stats.total_developers || 0}</p>
              <p className="text-sm text-[#8b949e]">Developers</p>
            </div>
            <div className="bg-[#0d1117] rounded-lg p-4">
              <p className="text-2xl font-bold text-[#3fb950]">{stats.total_users || 0}</p>
              <p className="text-sm text-[#8b949e]">Users</p>
            </div>
            <div className="bg-[#0d1117] rounded-lg p-4">
              <p className="text-2xl font-bold text-[#f0883e]">4h</p>
              <p className="text-sm text-[#8b949e]">Avg Resolution</p>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Tickets */}
      <div className="bg-[#161b22] rounded-xl border border-[#30363d]">
        <div className="p-4 border-b border-[#30363d] flex items-center justify-between">
          <h3 className="text-lg font-semibold text-[#e6edf3]">Recent Tickets</h3>
          <button className="text-sm text-[#58a6ff] hover:underline">View All</button>
        </div>
        <div className="divide-y divide-[#30363d]">
          {recentTickets.slice(0, 5).map(ticket => (
            <div key={ticket.id} className="p-4 flex items-center justify-between hover:bg-[#0d1117]">
              <div className="flex items-center gap-4">
                <div className={`w-2 h-2 rounded-full ${ticket.status === 'open' ? 'bg-[#58a6ff]' : ticket.status === 'in_progress' ? 'bg-[#a371f7]' : 'bg-[#3fb950]'}`} />
                <div>
                  <p className="font-medium text-[#e6edf3]">{ticket.title}</p>
                  <p className="text-sm text-[#8b949e]">#{ticket.id}</p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <span className={`px-2 py-1 rounded text-xs font-medium ${ticket.priority === 'critical' ? 'bg-[#da3633] text-white' : ticket.priority === 'high' ? 'bg-[#f0883e] text-white' : 'bg-[#30363d] text-[#8b949e]'}`}>
                  {ticket.priority}
                </span>
                <span className="text-xs text-[#8b949e]">
                  {new Date(ticket.created_at).toLocaleDateString()}
                </span>
              </div>
            </div>
          ))}
          {recentTickets.length === 0 && (
            <div className="p-8 text-center text-[#8b949e]">No tickets yet</div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, trend, trendUp, trendDown, color, icon }: { label: string; value: number; trend?: string; trendUp?: boolean; trendDown?: boolean; color: string; icon: React.ReactNode }) {
  return (
    <div className="bg-[#161b22] rounded-xl p-5 border border-[#30363d]">
      <div className="flex items-center justify-between mb-3">
        <div className="p-2 rounded-lg" style={{ backgroundColor: color + '20', color: color }}>
          {icon}
        </div>
        {trend && (
          <span className={`text-sm font-medium ${trendUp ? 'text-[#3fb950]' : 'text-[#f85149]'}`}>
            {trend}
          </span>
        )}
      </div>
      <p className="text-3xl font-bold text-[#e6edf3]">{value}</p>
      <p className="text-sm text-[#8b949e] mt-1">{label}</p>
    </div>
  );
}

function ProgressBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-sm text-[#8b949e]">{label}</span>
        <span className="text-sm text-[#e6edf3]">{value.toFixed(1)}%</span>
      </div>
      <div className="h-2 bg-[#0d1117] rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all" style={{ width: `${value}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}

function TicketQueue({ tickets, token, onRefresh }: { tickets: Ticket[]; token: string; onRefresh: () => void }) {
  useEffect(() => { onRefresh(); }, []);
  
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-[#e6edf3]">Ticket Queue</h2>
        <div className="flex gap-2">
          <button className="px-3 py-1.5 text-sm bg-[#30363d] text-[#e6edf3] rounded-lg hover:bg-[#484f58]">All</button>
          <button className="px-3 py-1.5 text-sm bg-[#0d1117] text-[#8b949e] rounded-lg hover:bg-[#30363d]">P1 Only</button>
          <button className="px-3 py-1.5 text-sm bg-[#0d1117] text-[#8b949e] rounded-lg hover:bg-[#30363d]">Assigned</button>
        </div>
      </div>
      <div className="space-y-3">
        {tickets.map(ticket => (
          <div key={ticket.id} className="bg-[#161b22] p-4 rounded-xl border border-[#30363d] hover:border-[#58a6ff] cursor-pointer transition-colors">
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-3">
                <div className={`w-3 h-3 rounded mt-1.5 ${ticket.priority === 'critical' ? 'bg-[#da3633]' : ticket.priority === 'high' ? 'bg-[#f0883e]' : 'bg-[#58a6ff]'}`} />
                <div>
                  <p className="font-medium text-[#e6edf3]">{ticket.title}</p>
                  <p className="text-sm text-[#8b949e] mt-1">#{ticket.id}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className={`px-2 py-1 rounded text-xs font-medium ${
                  ticket.status === 'open' ? 'bg-[#58a6ff] text-white' :
                  ticket.status === 'in_progress' ? 'bg-[#a371f7] text-white' :
                  'bg-[#3fb950] text-white'
                }`}>
                  {ticket.status.replace('_', ' ')}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function TicketsView({ tickets, token, onRefresh }: { tickets: Ticket[]; token: string; onRefresh: () => void }) {
  const [newTicket, setNewTicket] = useState({ title: '', description: '', priority: 'medium' });

  const handleCreate = async () => {
    if (!newTicket.title.trim()) return;
    try {
      await fetch(`${API_URL}/tickets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ...newTicket, software_id: 1 }),
      });
      setNewTicket({ title: '', description: '', priority: 'medium' });
      onRefresh();
    } catch (err) {
      console.error('Failed to create ticket:', err);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#161b22] p-6 rounded-xl border border-[#30363d]">
        <h3 className="text-lg font-semibold text-[#e6edf3] mb-4">Create New Ticket</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input
            type="text"
            placeholder="Ticket title"
            value={newTicket.title}
            onChange={(e) => setNewTicket({ ...newTicket, title: e.target.value })}
            className="px-4 py-2 bg-[#0d1117] border border-[#30363d] rounded-lg text-[#e6edf3] focus:outline-none focus:border-[#58a6ff]"
          />
          <select
            value={newTicket.priority}
            onChange={(e) => setNewTicket({ ...newTicket, priority: e.target.value })}
            className="px-4 py-2 bg-[#0d1117] border border-[#30363d] rounded-lg text-[#e6edf3] focus:outline-none focus:border-[#58a6ff]"
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </select>
          <textarea
            placeholder="Description"
            value={newTicket.description}
            onChange={(e) => setNewTicket({ ...newTicket, description: e.target.value })}
            className="md:col-span-2 px-4 py-2 bg-[#0d1117] border border-[#30363d] rounded-lg text-[#e6edf3] focus:outline-none focus:border-[#58a6ff] min-h-[100px]"
          />
          <button onClick={handleCreate} className="md:col-span-2 bg-[#238636] text-white py-2 rounded-lg hover:bg-[#2ea043] font-medium">
            Create Ticket
          </button>
        </div>
      </div>

      <div className="grid gap-3">
        {tickets.map(ticket => (
          <div key={ticket.id} className="bg-[#161b22] p-4 rounded-xl border border-[#30363d]">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-medium text-[#e6edf3]">{ticket.title}</p>
                <p className="text-sm text-[#8b949e] mt-1">{ticket.description}</p>
              </div>
              <div className="flex gap-2">
                <span className={`px-2 py-1 rounded text-xs font-medium ${
                  ticket.status === 'open' ? 'bg-[#58a6ff] text-white' :
                  ticket.status === 'in_progress' ? 'bg-[#a371f7] text-white' : 'bg-[#3fb950] text-white'
                }`}>{ticket.status.replace('_', ' ')}</span>
                <span className={`px-2 py-1 rounded text-xs font-medium ${
                  ticket.priority === 'critical' ? 'bg-[#da3633] text-white' :
                  ticket.priority === 'high' ? 'bg-[#f0883e] text-white' : 'bg-[#30363d] text-[#8b949e]'
                }`}>{ticket.priority}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function SoftwareView({ software }: { software: Software[] }) {
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold text-[#e6edf3]">Software Overview</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {software.map(sw => (
          <div key={sw.id} className="bg-[#161b22] p-5 rounded-xl border border-[#30363d] hover:border-[#58a6ff] transition-colors">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-lg bg-[#58a6ff]/20 flex items-center justify-center text-[#58a6ff]">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/></svg>
              </div>
              <div>
                <h3 className="font-medium text-[#e6edf3]">{sw.name}</h3>
                <p className="text-sm text-[#8b949e]">v{sw.version || '1.0'}</p>
              </div>
            </div>
            <p className="text-sm text-[#8b949e]">{sw.description}</p>
            {sw.platform && (
              <span className="inline-block mt-3 px-2 py-1 bg-[#30363d] text-xs rounded text-[#8b949e]">{sw.platform}</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function AdminView({ stats }: { stats: Stats }) {
  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold text-[#e6edf3]">Admin Panel</h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[#161b22] p-6 rounded-xl border border-[#30363d]">
          <h3 className="text-lg font-medium text-[#e6edf3] mb-4">System Health</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[#8b949e]">Database</span>
              <span className="text-[#3fb950] flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#3fb950]"></span> Healthy</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#8b949e]">API</span>
              <span className="text-[#3fb950] flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#3fb950]"></span> Online</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#8b949e]">Uptime</span>
              <span className="text-[#e6edf3]">99.9%</span>
            </div>
          </div>
        </div>
        <div className="bg-[#161b22] p-6 rounded-xl border border-[#30363d]">
          <h3 className="text-lg font-medium text-[#e6edf3] mb-4">Users</h3>
          <p className="text-3xl font-bold text-[#58a6ff]">{stats.total_users || 0}</p>
          <p className="text-sm text-[#8b949e]">Total users</p>
        </div>
        <div className="bg-[#161b22] p-6 rounded-xl border border-[#30363d]">
          <h3 className="text-lg font-medium text-[#e6edf3] mb-4">Tickets</h3>
          <p className="text-3xl font-bold text-[#a371f7]">{stats.total_tickets || 0}</p>
          <p className="text-sm text-[#8b949e]">Total tickets</p>
        </div>
      </div>
    </div>
  );
}