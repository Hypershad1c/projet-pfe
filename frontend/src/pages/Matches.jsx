import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Calendar, Filter, ChevronRight, Clock, CheckCircle } from 'lucide-react';
import { fixturesAPI } from '../services/api';

const DEMO_FIXTURES = [
  { id:1, home_team:'Wydad AC', away_team:'Raja CA', home_goals:2, away_goals:1, match_date:'2025-01-15', status:'finished', matchweek:18 },
  { id:2, home_team:'AS FAR', away_team:'RS Berkane', home_goals:0, away_goals:0, match_date:'2025-01-14', status:'finished', matchweek:18 },
  { id:3, home_team:'FUS Rabat', away_team:'Maghreb Fes', home_goals:1, away_goals:3, match_date:'2025-01-13', status:'finished', matchweek:18 },
  { id:4, home_team:'Hassania Agadir', away_team:'Ittihad Tanger', home_goals:2, away_goals:2, match_date:'2025-01-12', status:'finished', matchweek:18 },
  { id:5, home_team:'Wydad AC', away_team:'AS FAR', home_goals:null, away_goals:null, match_date:'2025-01-22', status:'scheduled', matchweek:19 },
  { id:6, home_team:'Raja CA', away_team:'RS Berkane', home_goals:null, away_goals:null, match_date:'2025-01-22', status:'scheduled', matchweek:19 },
  { id:7, home_team:'Maghreb Fes', away_team:'FUS Rabat', home_goals:null, away_goals:null, match_date:'2025-01-23', status:'scheduled', matchweek:19 },
];

function FixtureCard({ f, i }) {
  const isFinished = f.status === 'finished';
  const isScheduled = f.status === 'scheduled';
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
      <Link to={`/matches/${f.id}`}
        className="flex items-center gap-4 p-4 rounded-xl hover:bg-emerald-900/10 transition-all group"
        style={{ border: '1px solid rgba(16,185,129,0.08)' }}>
        {/* Status */}
        <div className="w-2 h-2 rounded-full flex-shrink-0"
          style={{ background: isFinished ? '#10b981' : isScheduled ? '#fbbf24' : '#ef4444' }} />

        {/* Date */}
        <div className="w-24 flex-shrink-0">
          <p className="text-xs text-slate-400 font-mono">{f.match_date?.substring(0, 10)}</p>
          <p className="text-xs text-slate-600 font-mono">J{f.matchweek}</p>
        </div>

        {/* Match */}
        <div className="flex-1 flex items-center gap-3">
          <span className="text-sm text-white font-medium text-right flex-1">{f.home_team}</span>

          {isFinished ? (
            <span className="px-3 py-1.5 rounded-lg font-mono text-sm font-bold w-16 text-center"
              style={{ background: 'rgba(16,185,129,0.1)', color: '#e2e8f0', border: '1px solid rgba(16,185,129,0.15)' }}>
              {f.home_goals} - {f.away_goals}
            </span>
          ) : (
            <span className="px-3 py-1.5 rounded-lg font-mono text-xs w-16 text-center text-slate-500"
              style={{ background: 'rgba(7,31,16,0.6)', border: '1px solid rgba(16,185,129,0.08)' }}>
              vs
            </span>
          )}

          <span className="text-sm text-slate-300 flex-1">{f.away_team}</span>
        </div>

        {/* Status badge */}
        <div className="flex items-center gap-2">
          {isFinished
            ? <span className="text-xs font-mono text-emerald-500 flex items-center gap-1"><CheckCircle size={12} />Terminé</span>
            : <span className="text-xs font-mono text-gold-400 flex items-center gap-1"><Clock size={12} />Prévu</span>
          }
          <ChevronRight size={16} className="text-slate-600 group-hover:text-emerald-400 transition-colors" />
        </div>
      </Link>
    </motion.div>
  );
}

export default function Matches() {
  const [fixtures, setFixtures] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fixturesAPI.getAll({ status: filter === 'all' ? undefined : filter, limit: 40 })
      .then(r => setFixtures(r.data.fixtures?.length ? r.data.fixtures : DEMO_FIXTURES))
      .catch(() => setFixtures(DEMO_FIXTURES))
      .finally(() => setLoading(false));
  }, [filter]);

  const grouped = fixtures.reduce((acc, f) => {
    const week = `Journée ${f.matchweek || '?'}`;
    if (!acc[week]) acc[week] = [];
    acc[week].push(f);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-white flex items-center gap-3">
            <Calendar className="text-emerald-400" size={24} /> Matchs Botola Pro
          </h1>
          <p className="text-slate-400 text-sm mt-1">Saison 2025-26 · {fixtures.length} matchs</p>
        </div>

        {/* Filter tabs */}
        <div className="flex gap-2">
          {[
            { key: 'all', label: 'Tous' },
            { key: 'finished', label: 'Terminés' },
            { key: 'scheduled', label: 'À venir' },
          ].map(({ key, label }) => (
            <button key={key} onClick={() => setFilter(key)}
              className="px-4 py-2 rounded-xl text-sm font-medium transition-all"
              style={{
                background: filter === key ? 'rgba(16,185,129,0.2)' : 'rgba(7,31,16,0.5)',
                border: `1px solid ${filter === key ? 'rgba(16,185,129,0.4)' : 'rgba(16,185,129,0.08)'}`,
                color: filter === key ? '#10b981' : '#94a3b8',
              }}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="space-y-2">{[...Array(8)].map((_, i) => <div key={i} className="h-14 skeleton rounded-xl" />)}</div>
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).map(([week, wFixtures]) => (
            <div key={week}>
              <div className="flex items-center gap-3 mb-3">
                <span className="text-xs font-mono text-slate-500 uppercase tracking-widest">{week}</span>
                <div className="flex-1 h-px bg-emerald-900/30" />
              </div>
              <div className="glass-card rounded-2xl overflow-hidden divide-y divide-emerald-900/10">
                {wFixtures.map((f, i) => <FixtureCard key={f.id || i} f={f} i={i} />)}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
