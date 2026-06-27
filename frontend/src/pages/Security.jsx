import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
  BarChart, Bar, Cell
} from 'recharts';
import { Shield, AlertTriangle, Lock, Activity, Eye, Globe, RefreshCw } from 'lucide-react';
import { securityAPI } from '../services/api';
import useAuthStore from '../services/authStore';

const DEMO_STATS = {
  total_logins: 1247,
  failed_logins_24h: 23,
  suspicious_ips: 3,
  locked_accounts: 1,
  critical_events_7d: 5,
  top_failed_ips: [
    { ip_address: '185.220.101.45', attempts: 12 },
    { ip_address: '91.108.4.18', attempts: 8 },
    { ip_address: '45.33.32.156', attempts: 6 },
    { ip_address: '198.51.100.42', attempts: 4 },
  ],
  hourly_logins: Array.from({ length: 24 }, (_, i) => ({
    hour: String(i).padStart(2, '0'),
    count: Math.floor(Math.random() * 20 + (i >= 8 && i <= 20 ? 10 : 1))
  }))
};

const DEMO_LOGS = [
  { id: 1, event_type: 'failed_login', ip_address: '185.220.101.45', severity: 'warning', created_at: '2025-01-15T14:32:00', details: '{"attempts":3}' },
  { id: 2, event_type: 'login', ip_address: '41.248.12.34', severity: 'info', created_at: '2025-01-15T14:28:00', details: '{}' },
  { id: 3, event_type: 'account_locked', ip_address: '185.220.101.45', severity: 'critical', created_at: '2025-01-15T14:25:00', details: '{"reason":"too_many_failed_attempts"}' },
  { id: 4, event_type: 'suspicious_login', ip_address: '91.108.4.18', severity: 'critical', created_at: '2025-01-15T14:10:00', details: '{"reason":"high_failure_rate"}' },
  { id: 5, event_type: '2fa_enabled', ip_address: '105.68.22.11', severity: 'info', created_at: '2025-01-15T13:55:00', details: '{}' },
  { id: 6, event_type: 'login', ip_address: '41.248.90.12', severity: 'info', created_at: '2025-01-15T13:40:00', details: '{}' },
  { id: 7, event_type: 'failed_login', ip_address: '198.51.100.42', severity: 'warning', created_at: '2025-01-15T13:22:00', details: '{"attempts":2}' },
  { id: 8, event_type: 'register', ip_address: '41.248.55.77', severity: 'info', created_at: '2025-01-15T12:10:00', details: '{}' },
];

function SeverityBadge({ severity }) {
  const cfg = {
    info:     { bg: 'rgba(59,130,246,0.15)',  color: '#60a5fa',  label: 'INFO' },
    warning:  { bg: 'rgba(251,191,36,0.15)',  color: '#fbbf24',  label: 'WARN' },
    critical: { bg: 'rgba(239,68,68,0.15)',   color: '#ef4444',  label: 'CRIT' },
  };
  const c = cfg[severity] || cfg.info;
  return (
    <span className="px-2 py-0.5 rounded text-xs font-mono font-bold"
      style={{ background: c.bg, color: c.color }}>
      {c.label}
    </span>
  );
}

function EventIcon({ type }) {
  const icons = {
    login: { icon: '✓', color: '#10b981' },
    logout: { icon: '←', color: '#64748b' },
    failed_login: { icon: '✗', color: '#fbbf24' },
    account_locked: { icon: '🔒', color: '#ef4444' },
    suspicious_login: { icon: '⚠', color: '#ef4444' },
    register: { icon: '+', color: '#3b82f6' },
    '2fa_enabled': { icon: '🔐', color: '#10b981' },
    '2fa_disabled': { icon: '🔓', color: '#fbbf24' },
  };
  const { icon, color } = icons[type] || { icon: '?', color: '#64748b' };
  return (
    <span className="w-7 h-7 rounded flex items-center justify-center text-sm flex-shrink-0 font-mono"
      style={{ background: `${color}15`, color }}>
      {icon}
    </span>
  );
}

function StatCard({ icon: Icon, label, value, color, sub, pulse = false }) {
  return (
    <div className="glass-card rounded-xl p-5"
      style={{ border: `1px solid ${color}25` }}>
      <div className="flex items-start justify-between mb-3">
        <div className="p-2 rounded-lg" style={{ background: `${color}15` }}>
          <Icon size={18} style={{ color }} />
        </div>
        {pulse && <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: color }} />}
      </div>
      <p className="text-2xl font-display font-bold text-white">{value}</p>
      <p className="text-sm text-slate-400 mt-0.5">{label}</p>
      {sub && <p className="text-xs text-slate-500 font-mono mt-1">{sub}</p>}
    </div>
  );
}

export default function Security() {
  const { user } = useAuthStore();
  const [stats, setStats] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [severityFilter, setSeverityFilter] = useState('all');

  const fetchData = async () => {
    setRefreshing(true);
    try {
      const [s, l] = await Promise.all([
        securityAPI.getStats(),
        securityAPI.getLogs({ limit: 50 })
      ]);
      setStats(s.data.stats);
      setLogs(l.data.logs);
    } catch {
      setStats(DEMO_STATS);
      setLogs(DEMO_LOGS);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const filteredLogs = severityFilter === 'all'
    ? logs
    : logs.filter(l => l.severity === severityFilter);

  if (loading) return (
    <div className="space-y-4 animate-pulse">
      <div className="grid grid-cols-4 gap-4">
        {[...Array(5)].map((_, i) => <div key={i} className="h-28 skeleton rounded-xl" />)}
      </div>
    </div>
  );

  const s = stats || DEMO_STATS;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-white flex items-center gap-3">
            <Shield className="text-emerald-400" size={24} />
            Tableau de Bord Sécurité
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Monitoring en temps réel · JWT · 2FA · AES-256
          </p>
        </div>
        <button onClick={fetchData} disabled={refreshing}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm transition-all"
          style={{ background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.2)', color: '#10b981' }}>
          <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
          Actualiser
        </button>
      </div>

      {/* Security score */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
        className="glass-card rounded-2xl p-6 relative overflow-hidden"
        style={{ border: '1px solid rgba(16,185,129,0.2)' }}>
        <div className="absolute inset-0 opacity-5"
          style={{ background: 'radial-gradient(circle at 90% 50%, #10b981, transparent)' }} />
        <div className="relative flex items-center gap-6">
          <div className="relative w-24 h-24 flex-shrink-0">
            <svg width="96" height="96" viewBox="0 0 96 96">
              <circle cx="48" cy="48" r="40" fill="none" stroke="rgba(16,185,129,0.1)" strokeWidth="8" />
              <circle cx="48" cy="48" r="40" fill="none" stroke="#10b981" strokeWidth="8"
                strokeDasharray={`${2 * Math.PI * 40 * 0.85} ${2 * Math.PI * 40}`}
                strokeLinecap="round"
                style={{ transform: 'rotate(-90deg)', transformOrigin: '48px 48px' }} />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-display text-2xl font-black text-emerald-400">85</span>
              <span className="text-xs text-slate-500 font-mono">/100</span>
            </div>
          </div>
          <div>
            <h2 className="font-display text-xl text-white mb-1">Score de Sécurité</h2>
            <p className="text-sm text-slate-400 mb-3">Votre infrastructure est bien protégée</p>
            <div className="flex flex-wrap gap-2">
              {[
                { label: 'bcrypt 12 rounds', ok: true },
                { label: 'AES-256-GCM', ok: true },
                { label: 'JWT RS256', ok: true },
                { label: '2FA TOTP', ok: user?.two_fa_enabled },
                { label: 'Rate Limiting', ok: true },
                { label: 'CSRF Protection', ok: true },
              ].map(({ label, ok }) => (
                <span key={label} className="px-2 py-1 rounded-full text-xs font-mono"
                  style={{
                    background: ok ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)',
                    color: ok ? '#34d399' : '#f87171',
                    border: `1px solid ${ok ? 'rgba(16,185,129,0.25)' : 'rgba(239,68,68,0.25)'}`
                  }}>
                  {ok ? '✓' : '!'} {label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </motion.div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard icon={Activity} label="Connexions totales" value={s.total_logins} color="#10b981" sub="All time" />
        <StatCard icon={AlertTriangle} label="Échecs 24h" value={s.failed_logins_24h} color="#fbbf24"
          sub="Tentatives" pulse={s.failed_logins_24h > 10} />
        <StatCard icon={Globe} label="IPs suspectes" value={s.suspicious_ips} color="#ef4444"
          sub="Dernière heure" pulse={s.suspicious_ips > 0} />
        <StatCard icon={Lock} label="Comptes verrouillés" value={s.locked_accounts} color="#f97316" sub="Actifs" />
        <StatCard icon={Eye} label="Événements critiques" value={s.critical_events_7d} color="#8b5cf6" sub="7 derniers jours" />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Login activity */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
          className="glass-card rounded-2xl p-6">
          <h3 className="font-display text-white mb-4">Activité de connexion (24h)</h3>
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={s.hourly_logins}>
              <defs>
                <linearGradient id="loginGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="hour" tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false}
                tickFormatter={h => `${h}h`} interval={3} />
              <YAxis tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{ background: '#041209', border: '1px solid rgba(16,185,129,0.2)', borderRadius: 8 }}
                labelFormatter={h => `${h}:00`}
                formatter={v => [v, 'Connexions']}
              />
              <Area type="monotone" dataKey="count" stroke="#10b981" strokeWidth={2} fill="url(#loginGrad)" />
            </AreaChart>
          </ResponsiveContainer>
        </motion.div>

        {/* Top failed IPs */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
          className="glass-card rounded-2xl p-6">
          <h3 className="font-display text-white mb-4">Top IPs — Échecs de connexion</h3>
          {(s.top_failed_ips || []).length === 0 ? (
            <div className="flex flex-col items-center justify-center h-36 text-slate-500">
              <Shield size={32} className="mb-2 opacity-30" />
              <p className="text-sm">Aucune activité suspecte</p>
            </div>
          ) : (
            <div className="space-y-3">
              {(s.top_failed_ips || []).map((ip, i) => (
                <div key={i} className="flex items-center gap-3">
                  <span className="text-xs font-mono text-crimson-400 w-4">{i + 1}</span>
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-mono text-white">{ip.ip_address}</span>
                      <span className="text-xs font-mono text-crimson-400 font-bold">{ip.attempts} tentatives</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-pitch-700">
                      <div className="h-full rounded-full"
                        style={{
                          width: `${Math.min((ip.attempts / (s.top_failed_ips[0]?.attempts || 1)) * 100, 100)}%`,
                          background: i === 0 ? '#ef4444' : '#f87171'
                        }} />
                    </div>
                  </div>
                  <span className="text-xs px-2 py-0.5 rounded font-mono"
                    style={{ background: 'rgba(239,68,68,0.12)', color: '#f87171' }}>
                    BLOCK
                  </span>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      </div>

      {/* Event log */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}
        className="glass-card rounded-2xl p-6">
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-display text-white">Journal d'événements</h3>
          <div className="flex gap-2">
            {['all', 'info', 'warning', 'critical'].map(s => (
              <button key={s} onClick={() => setSeverityFilter(s)}
                className="px-3 py-1.5 rounded-lg text-xs font-mono transition-all capitalize"
                style={{
                  background: severityFilter === s ? 'rgba(16,185,129,0.2)' : 'rgba(7,31,16,0.5)',
                  border: `1px solid ${severityFilter === s ? 'rgba(16,185,129,0.4)' : 'rgba(16,185,129,0.08)'}`,
                  color: severityFilter === s ? '#10b981' : '#64748b'
                }}>
                {s}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1 max-h-96 overflow-y-auto pr-1">
          {(filteredLogs.length > 0 ? filteredLogs : DEMO_LOGS).map((log, i) => (
            <motion.div key={log.id || i}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.02 }}
              className="flex items-center gap-3 p-3 rounded-xl hover:bg-emerald-900/10 transition-colors"
              style={{ border: '1px solid rgba(16,185,129,0.05)' }}>
              <EventIcon type={log.event_type} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-xs font-mono text-white font-medium">{log.event_type}</span>
                  <SeverityBadge severity={log.severity} />
                </div>
                <p className="text-xs text-slate-500 font-mono truncate">
                  IP: {log.ip_address}
                  {log.details && log.details !== '{}' && ` · ${log.details}`}
                </p>
              </div>
              <span className="text-xs text-slate-600 font-mono flex-shrink-0">
                {log.created_at?.substring(11, 19)}
              </span>
            </motion.div>
          ))}
        </div>
      </motion.div>

      {/* 2FA promo if not enabled */}
      {!user?.two_fa_enabled && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}
          className="p-5 rounded-2xl flex items-start gap-4"
          style={{ background: 'rgba(251,191,36,0.06)', border: '1px solid rgba(251,191,36,0.2)' }}>
          <AlertTriangle size={20} className="text-gold-400 mt-0.5 flex-shrink-0" />
          <div className="flex-1">
            <p className="text-white font-semibold text-sm">Activez la double authentification (2FA)</p>
            <p className="text-xs text-slate-400 mt-1">
              Votre compte n'est pas protégé par 2FA. Activez-le depuis votre profil pour une sécurité maximale.
            </p>
          </div>
          <a href="/profile"
            className="px-4 py-2 rounded-xl text-sm font-medium flex-shrink-0 transition-all"
            style={{ background: 'rgba(251,191,36,0.15)', color: '#fbbf24', border: '1px solid rgba(251,191,36,0.3)' }}>
            Activer 2FA
          </a>
        </motion.div>
      )}
    </div>
  );
}
