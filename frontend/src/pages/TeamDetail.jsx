import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, Tooltip, Cell
} from 'recharts';
import { ArrowLeft, MapPin, Calendar, Trophy, TrendingUp } from 'lucide-react';
import { teamsAPI } from '../services/api';

const DEMO = {
  team: { id: 1, name: 'Wydad AC', short_name: 'WAC', city: 'Casablanca', stadium: 'Stade Mohammed V', founded: 1937 },
  standing: { position: 1, played: 18, won: 13, drawn: 3, lost: 2, goals_for: 38, goals_against: 14, points: 42 },
  recent_results: [
    { home_name: 'Wydad AC', away_name: 'Raja CA', home_goals: 2, away_goals: 1, match_date: '2025-01-15', home_team_id: 1 },
    { home_name: 'AS FAR', away_name: 'Wydad AC', home_goals: 0, away_goals: 2, match_date: '2025-01-08', home_team_id: 3 },
    { home_name: 'Wydad AC', away_name: 'FUS Rabat', home_goals: 3, away_goals: 0, match_date: '2025-01-01', home_team_id: 1 },
    { home_name: 'RS Berkane', away_name: 'Wydad AC', home_goals: 1, away_goals: 1, match_date: '2024-12-22', home_team_id: 4 },
    { home_name: 'Wydad AC', away_name: 'Maghreb Fes', home_goals: 2, away_goals: 0, match_date: '2024-12-15', home_team_id: 1 },
  ],
  home_stats: { played: 9, won: 8, gf: 22, ga: 5 },
  away_stats: { played: 9, won: 5, gf: 16, ga: 9 },
};

const radarData = [
  { subject: 'Attaque', A: 92 },
  { subject: 'Défense', A: 85 },
  { subject: 'Forme', A: 88 },
  { subject: 'Domicile', A: 95 },
  { subject: 'Extérieur', A: 72 },
  { subject: 'H2H', A: 78 },
];

export default function TeamDetail() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    teamsAPI.getOne(id)
      .then(r => setData(r.data))
      .catch(() => setData(DEMO))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return (
    <div className="space-y-4 animate-pulse">
      <div className="h-40 skeleton rounded-2xl" />
      <div className="grid grid-cols-4 gap-4">{[...Array(4)].map((_, i) => <div key={i} className="h-24 skeleton rounded-xl" />)}</div>
    </div>
  );

  const { team, standing, recent_results, home_stats, away_stats } = data || DEMO;
  const winRate = standing ? Math.round((standing.won / Math.max(standing.played, 1)) * 100) : 0;
  const homeWinRate = home_stats ? Math.round((home_stats.won / Math.max(home_stats.played, 1)) * 100) : 0;
  const awayWinRate = away_stats ? Math.round((away_stats.won / Math.max(away_stats.played, 1)) * 100) : 0;

  const goalsChart = [
    { name: 'Domicile', scored: home_stats?.gf || 0, conceded: home_stats?.ga || 0 },
    { name: 'Extérieur', scored: away_stats?.gf || 0, conceded: away_stats?.ga || 0 },
  ];

  return (
    <div className="space-y-6">
      {/* Back */}
      <Link to="/teams" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-emerald-400 transition-colors">
        <ArrowLeft size={16} /> Retour aux équipes
      </Link>

      {/* Hero */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
        className="glass-card rounded-2xl p-8 relative overflow-hidden">
        <div className="absolute inset-0 opacity-5"
          style={{ background: 'radial-gradient(circle at 80% 50%, #10b981, transparent)' }} />
        <div className="relative flex items-start gap-6">
          <div className="w-20 h-20 rounded-2xl flex items-center justify-center text-2xl font-bold flex-shrink-0"
            style={{ background: 'linear-gradient(135deg,#10b981,#059669)', color: '#020c06' }}>
            {team.short_name?.slice(0, 3)}
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2">
              <h1 className="font-display text-3xl text-white">{team.name}</h1>
              {standing?.position && (
                <span className="px-3 py-1 rounded-full text-sm font-mono font-bold"
                  style={{ background: 'rgba(251,191,36,0.2)', color: '#fbbf24' }}>
                  #{standing.position}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-4 text-sm text-slate-400">
              <span className="flex items-center gap-1.5"><MapPin size={14} className="text-emerald-500" />{team.city}</span>
              <span className="flex items-center gap-1.5"><Trophy size={14} className="text-gold-400" />{team.stadium}</span>
              <span className="flex items-center gap-1.5"><Calendar size={14} className="text-blue-400" />Fondé en {team.founded}</span>
            </div>
          </div>
          <div className="text-right">
            <p className="text-5xl font-display font-black text-white">{standing?.points || 0}</p>
            <p className="text-slate-400 text-sm font-mono">points</p>
          </div>
        </div>
      </motion.div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Victoires', value: standing?.won || 0, color: '#10b981', sub: `${winRate}% win rate` },
          { label: 'Buts marqués', value: standing?.goals_for || 0, color: '#fbbf24', sub: `${((standing?.goals_for || 0) / Math.max(standing?.played || 1, 1)).toFixed(1)} /match` },
          { label: 'Buts encaissés', value: standing?.goals_against || 0, color: '#ef4444', sub: `${((standing?.goals_against || 0) / Math.max(standing?.played || 1, 1)).toFixed(1)} /match` },
          { label: 'Diff. buts', value: `${(standing?.goals_for || 0) - (standing?.goals_against || 0) >= 0 ? '+' : ''}${(standing?.goals_for || 0) - (standing?.goals_against || 0)}`, color: '#3b82f6', sub: `${standing?.played || 0} matchs joués` },
        ].map((s, i) => (
          <motion.div key={i} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}
            className="glass-card rounded-xl p-5"
            style={{ border: `1px solid ${s.color}25` }}>
            <p className="text-3xl font-display font-black" style={{ color: s.color }}>{s.value}</p>
            <p className="text-white text-sm font-medium mt-1">{s.label}</p>
            <p className="text-xs text-slate-500 mt-0.5 font-mono">{s.sub}</p>
          </motion.div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Radar */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
          className="glass-card rounded-2xl p-6">
          <h3 className="font-display text-white mb-4 flex items-center gap-2">
            <TrendingUp size={18} className="text-emerald-400" /> Profil de performance
          </h3>
          <ResponsiveContainer width="100%" height={240}>
            <RadarChart data={radarData}>
              <PolarGrid stroke="rgba(16,185,129,0.15)" />
              <PolarAngleAxis dataKey="subject" tick={{ fill: '#94a3b8', fontSize: 11 }} />
              <Radar name={team.name} dataKey="A" stroke="#10b981" fill="#10b981" fillOpacity={0.2} strokeWidth={2} />
            </RadarChart>
          </ResponsiveContainer>
        </motion.div>

        {/* Home vs Away */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}
          className="glass-card rounded-2xl p-6">
          <h3 className="font-display text-white mb-4">Domicile vs Extérieur</h3>
          <div className="grid grid-cols-2 gap-4 mb-4">
            {[
              { label: 'Domicile', winRate: homeWinRate, color: '#10b981' },
              { label: 'Extérieur', winRate: awayWinRate, color: '#fbbf24' },
            ].map(({ label, winRate: wr, color }) => (
              <div key={label} className="p-4 rounded-xl text-center"
                style={{ background: `${color}0d`, border: `1px solid ${color}25` }}>
                <p className="text-2xl font-display font-black" style={{ color }}>{wr}%</p>
                <p className="text-xs text-slate-400 font-mono mt-1">{label}</p>
              </div>
            ))}
          </div>
          <ResponsiveContainer width="100%" height={150}>
            <BarChart data={goalsChart} barGap={4}>
              <XAxis dataKey="name" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ background: '#041209', border: '1px solid rgba(16,185,129,0.2)', borderRadius: 8 }} />
              <Bar dataKey="scored" name="Buts marqués" fill="#10b981" radius={[4, 4, 0, 0]} />
              <Bar dataKey="conceded" name="Buts encaissés" fill="#ef4444" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </motion.div>
      </div>

      {/* Recent results */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}
        className="glass-card rounded-2xl p-6">
        <h3 className="font-display text-white mb-4">Derniers matchs</h3>
        <div className="space-y-2">
          {(recent_results || []).map((r, i) => {
            const isHome = r.home_team_id === parseInt(id) || r.home_name === team.name;
            const teamGoals = isHome ? r.home_goals : r.away_goals;
            const oppGoals = isHome ? r.away_goals : r.home_goals;
            const opponent = isHome ? r.away_name : r.home_name;
            const won = teamGoals > oppGoals;
            const draw = teamGoals === oppGoals;
            return (
              <div key={i} className="flex items-center gap-4 p-3 rounded-xl hover:bg-emerald-900/10 transition-colors">
                <span className={`w-6 h-6 rounded text-xs font-bold flex items-center justify-center flex-shrink-0 ${won ? 'badge-win' : draw ? 'badge-draw' : 'badge-loss'}`}>
                  {won ? 'V' : draw ? 'N' : 'D'}
                </span>
                <span className="text-xs text-slate-500 font-mono w-24 flex-shrink-0">{r.match_date?.substring(0, 10)}</span>
                <span className="text-xs text-slate-400 flex-shrink-0">{isHome ? 'DOM' : 'EXT'}</span>
                <span className="text-sm text-slate-300 flex-1">vs {opponent}</span>
                <span className="font-mono text-sm font-bold"
                  style={{ color: won ? '#10b981' : draw ? '#fbbf24' : '#ef4444' }}>
                  {teamGoals} - {oppGoals}
                </span>
              </div>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
}
