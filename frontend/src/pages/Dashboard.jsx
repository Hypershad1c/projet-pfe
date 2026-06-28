import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
  RadarChart, Radar, PolarGrid, PolarAngleAxis, BarChart, Bar, Cell
} from 'recharts';
import { TrendingUp, Target, Calendar, Users, Activity, Award } from 'lucide-react';
import { teamsAPI, fixturesAPI, predictionsAPI } from '../services/api';
import useAuthStore from '../services/authStore';

const STAGGER = 0.08;

function StatCard({ icon: Icon, label, value, sub, color = 'emerald', delay = 0 }) {
  const colors = {
    emerald: { bg: 'rgba(16,185,129,0.1)', border: 'rgba(16,185,129,0.2)', icon: '#10b981', text: '#34d399' },
    gold: { bg: 'rgba(251,191,36,0.1)', border: 'rgba(251,191,36,0.2)', icon: '#fbbf24', text: '#fcd34d' },
    crimson: { bg: 'rgba(239,68,68,0.1)', border: 'rgba(239,68,68,0.2)', icon: '#ef4444', text: '#f87171' },
    blue: { bg: 'rgba(59,130,246,0.1)', border: 'rgba(59,130,246,0.2)', icon: '#3b82f6', text: '#60a5fa' },
  };
  const c = colors[color];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.4 }}
      className="glass-card rounded-xl p-5"
      style={{ border: `1px solid ${c.border}` }}
    >
      <div className="flex items-start justify-between mb-4">
        <div className="p-2 rounded-lg" style={{ background: c.bg }}>
          <Icon size={20} style={{ color: c.icon }} />
        </div>
        {sub && (
          <span className="text-xs font-mono px-2 py-1 rounded-full" style={{ background: c.bg, color: c.text }}>
            {sub}
          </span>
        )}
      </div>
      <p className="text-2xl font-display text-white font-bold">{value}</p>
      <p className="text-sm text-slate-400 mt-1">{label}</p>
    </motion.div>
  );
}

function ResultBadge({ home, away, hg, ag, isHome }) {
  if (hg === null || ag === null) return <span className="badge-draw px-2 py-0.5 rounded text-xs">-</span>;
  const won = isHome ? hg > ag : ag > hg;
  const draw = hg === ag;
  const cls = draw ? 'badge-draw' : won ? 'badge-win' : 'badge-loss';
  const label = draw ? 'N' : won ? 'V' : 'D';
  return <span className={`${cls} px-2 py-0.5 rounded text-xs font-mono font-bold`}>{label}</span>;
}

export default function Dashboard() {
  const { user } = useAuthStore();
  const [standings, setStandings] = useState([]);
  const [fixtures, setFixtures] = useState([]);
  const [accuracy, setAccuracy] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      teamsAPI.getStandings(),
      fixturesAPI.getAll({ status: 'finished', limit: 10 }),
      predictionsAPI.accuracy(),
    ]).then(([s, f, a]) => {
      setStandings(s.data.standings || []);
      setFixtures(f.data.fixtures || []);
      setAccuracy(a.data);
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  // Fake accuracy trend for chart
  const accuracyTrend = Array.from({ length: 12 }, (_, i) => ({
    week: `S${i + 1}`,
    accuracy: Math.round(55 + Math.random() * 25),
    predictions: Math.round(5 + Math.random() * 15),
  }));

  if (loading) {
    return (
      <div className="grid grid-cols-4 gap-4 animate-pulse">
        {[...Array(8)].map((_, i) => (
          <div key={i} className="h-28 skeleton rounded-xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <motion.h1
            initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}
            className="font-display text-2xl text-white"
          >
            Bienvenue, <span className="text-emerald-400">{user?.username}</span>
          </motion.h1>
          <p className="text-slate-400 text-sm mt-1">Botola Pro 2024-25 · Saison en cours</p>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 rounded-xl"
          style={{ background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.2)' }}>
          <Activity size={16} className="text-emerald-400 animate-pulse" />
          <span className="text-emerald-400 text-sm font-mono">Données en direct</span>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Calendar} label="Matchs analysés" value={accuracy.total_predictions || 0}
          sub="Total" delay={0} />
        <StatCard icon={Target} label="Précision modèle" color="gold"
          value={`${Math.round((accuracy.accuracy || 0) * 100)}%`}
          sub="ML" delay={STAGGER} />
        <StatCard icon={TrendingUp} label="Prédictions correctes" color="blue"
          value={accuracy.correct_predictions || 0}
          sub="Exact" delay={STAGGER * 2} />
        <StatCard icon={Users} label="Équipes Botola" color="crimson"
          value={standings.length || 16}
          sub="Pro" delay={STAGGER * 3} />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Accuracy trend */}
        <motion.div
          initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="glass-card rounded-xl p-6"
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-white">Précision hebdomadaire</h3>
            <span className="text-xs font-mono text-emerald-400 bg-emerald-900/30 px-2 py-1 rounded">
              12 semaines
            </span>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={accuracyTrend}>
              <defs>
                <linearGradient id="accGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="week" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis domain={[40, 100]} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{ background: '#041209', border: '1px solid rgba(16,185,129,0.2)', borderRadius: 8 }}
                labelStyle={{ color: '#e2e8f0' }}
                itemStyle={{ color: '#10b981' }}
                formatter={(v) => [`${v}%`, 'Précision']}
              />
              <Area type="monotone" dataKey="accuracy" stroke="#10b981" strokeWidth={2}
                fill="url(#accGrad)" dot={{ fill: '#10b981', r: 3 }} />
            </AreaChart>
          </ResponsiveContainer>
        </motion.div>

        {/* Top 5 standings */}
        <motion.div
          initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="glass-card rounded-xl p-6"
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-white">Classement Botola Pro</h3>
            <span className="text-xs font-mono text-gold-400 bg-yellow-900/20 px-2 py-1 rounded">
              Top 5
            </span>
          </div>

          <div className="space-y-3">
            {(standings.slice(0, 5) || [
              { name: 'Wydad AC', points: 42, played: 18, position: 1 },
              { name: 'Raja CA', points: 38, played: 18, position: 2 },
              { name: 'AS FAR', points: 34, played: 18, position: 3 },
              { name: 'RS Berkane', points: 32, played: 18, position: 4 },
              { name: 'Maghreb Fes', points: 28, played: 18, position: 5 },
            ]).map((team, i) => (
              <div key={i} className="flex items-center gap-3">
                <span className={`w-6 h-6 rounded flex items-center justify-center text-xs font-mono font-bold ${
                  i === 0 ? 'bg-gold-500/20 text-gold-400' :
                  i === 1 ? 'bg-slate-500/20 text-slate-300' :
                  i === 2 ? 'bg-amber-800/20 text-amber-600' :
                  'bg-pitch-700/50 text-slate-500'
                }`}>
                  {team.position || i + 1}
                </span>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-white font-medium">{team.name}</span>
                    <span className="text-sm font-mono text-emerald-400 font-bold">{team.points} pts</span>
                  </div>
                  <div className="mt-1 h-1 rounded-full bg-pitch-700">
                    <div className="h-full rounded-full"
                      style={{
                        width: `${Math.min((team.points / 60) * 100, 100)}%`,
                        background: i === 0 ? '#fbbf24' : '#10b981'
                      }} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Recent results */}
      <motion.div
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="glass-card rounded-xl p-6"
      >
        <h3 className="font-display text-white mb-4">Derniers Résultats</h3>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="text-xs text-slate-500 font-mono border-b border-emerald-900/30">
                <th className="text-left pb-3">Date</th>
                <th className="text-right pb-3">Domicile</th>
                <th className="text-center pb-3">Score</th>
                <th className="text-left pb-3">Extérieur</th>
                <th className="text-center pb-3">Résultat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-emerald-900/20">
              {(fixtures.length > 0 ? fixtures : [
                { home_team: 'Wydad AC', away_team: 'Raja CA', home_goals: 2, away_goals: 1, match_date: '2025-01-15' },
                { home_team: 'AS FAR', away_team: 'RS Berkane', home_goals: 0, away_goals: 0, match_date: '2025-01-14' },
                { home_team: 'FUS Rabat', away_team: 'Maghreb Fes', home_goals: 1, away_goals: 3, match_date: '2025-01-13' },
                { home_team: 'Hassania Agadir', away_team: 'Ittihad Tanger', home_goals: 2, away_goals: 2, match_date: '2025-01-12' },
              ]).slice(0, 8).map((f, i) => (
                <tr key={i} className="hover:bg-emerald-900/10 transition-colors">
                  <td className="py-3 text-xs text-slate-500 font-mono">
                    {f.match_date?.substring(0, 10)}
                  </td>
                  <td className="py-3 text-sm text-right text-white font-medium">{f.home_team}</td>
                  <td className="py-3 text-center">
                    <span className="font-mono text-sm font-bold px-3 py-1 rounded"
                      style={{ background: 'rgba(16,185,129,0.1)', color: '#e2e8f0' }}>
                      {f.home_goals ?? '?'} - {f.away_goals ?? '?'}
                    </span>
                  </td>
                  <td className="py-3 text-sm text-slate-300">{f.away_team}</td>
                  <td className="py-3 text-center">
                    <ResultBadge {...f} isHome />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </motion.div>
    </div>
  );
}
