import React, { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard, Users, Calendar, TrendingUp, Shield,
  Settings, LogOut, Menu, X, ChevronRight, Bell, User
} from 'lucide-react';
import useAuthStore from '../services/authStore';
import toast from 'react-hot-toast';

const NAV_ITEMS = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/teams', icon: Users, label: 'Équipes' },
  { to: '/matches', icon: Calendar, label: 'Matchs' },
  { to: '/predictions', icon: TrendingUp, label: 'Prédictions' },
  { to: '/security', icon: Shield, label: 'Sécurité' },
];

const ADMIN_ITEMS = [
  { to: '/admin', icon: Settings, label: 'Admin Panel' },
];

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    toast.success('Déconnexion réussie');
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen pitch-bg">
      {/* Sidebar */}
      <motion.aside
        initial={{ x: 0 }}
        animate={{ x: sidebarOpen ? 0 : -240 }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        className="fixed left-0 top-0 h-full z-40 flex flex-col"
        style={{
          width: 240,
          background: 'linear-gradient(180deg, #041209 0%, #020c06 100%)',
          borderRight: '1px solid rgba(16,185,129,0.12)',
        }}
      >
        {/* Logo */}
        <div className="p-6 border-b border-emerald-900/30">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg flex items-center justify-center"
              style={{ background: 'linear-gradient(135deg, #10b981, #059669)' }}>
              <span className="text-pitch-950 font-display text-sm font-black">BSA</span>
            </div>
            <div>
              <p className="font-display text-white text-sm leading-none">Botola</p>
              <p className="text-emerald-400 text-xs font-mono">Secure Analytics</p>
            </div>
          </div>
        </div>

        {/* Season badge */}
        <div className="mx-4 mt-4 px-3 py-2 rounded-lg"
          style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.15)' }}>
          <p className="text-xs text-slate-400 font-mono">Saison Active</p>
          <p className="text-emerald-400 text-sm font-semibold">Botola Pro 2025-26</p>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          <p className="text-xs text-slate-500 font-mono uppercase tracking-widest px-3 mb-2">
            Navigation
          </p>

          {NAV_ITEMS.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-200 group ${
                  isActive
                    ? 'nav-active font-semibold'
                    : 'text-slate-400 hover:text-emerald-300 hover:bg-emerald-900/20'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon size={18} className={isActive ? 'text-emerald-400' : 'text-slate-500 group-hover:text-emerald-400'} />
                  <span>{label}</span>
                  {isActive && <ChevronRight size={14} className="ml-auto text-emerald-500" />}
                </>
              )}
            </NavLink>
          ))}

          {user?.role === 'admin' && (
            <>
              <p className="text-xs text-slate-500 font-mono uppercase tracking-widest px-3 mb-2 mt-4">
                Admin
              </p>
              {ADMIN_ITEMS.map(({ to, icon: Icon, label }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-200 group ${
                      isActive ? 'nav-active font-semibold' : 'text-slate-400 hover:text-gold-300 hover:bg-yellow-900/20'
                    }`
                  }
                >
                  <Icon size={18} className="text-gold-400" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </>
          )}
        </nav>

        {/* User area */}
        <div className="p-4 border-t border-emerald-900/20">
          <NavLink to="/profile" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-emerald-900/20 transition-colors">
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold"
              style={{ background: 'linear-gradient(135deg, #10b981, #059669)', color: '#020c06' }}>
              {user?.username?.[0]?.toUpperCase() || 'U'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm text-white font-medium truncate">{user?.username}</p>
              <p className="text-xs text-slate-400 truncate">{user?.role}</p>
            </div>
            <User size={14} className="text-slate-500" />
          </NavLink>

          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-slate-400 hover:text-crimson-400 hover:bg-red-900/20 transition-colors mt-1"
          >
            <LogOut size={16} />
            <span>Déconnexion</span>
          </button>
        </div>
      </motion.aside>

      {/* Main content */}
      <div
        className="flex-1 flex flex-col transition-all duration-300"
        style={{ marginLeft: sidebarOpen ? 240 : 0 }}
      >
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between px-6 py-4"
          style={{
            background: 'rgba(2,12,6,0.8)',
            backdropFilter: 'blur(12px)',
            borderBottom: '1px solid rgba(16,185,129,0.1)'
          }}>
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-emerald-900/20 transition-colors"
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>

          <div className="flex items-center gap-3">
            {/* Live indicator */}
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full"
              style={{ background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.2)' }}>
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-xs text-emerald-400 font-mono">LIVE</span>
            </div>

            <button className="p-2 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-emerald-900/20 transition-colors relative">
              <Bell size={18} />
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-crimson-500" />
            </button>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 p-6 overflow-auto">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>
    </div>
  );
}
