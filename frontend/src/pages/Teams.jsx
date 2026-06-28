import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Users, ArrowUp, ArrowDown, Minus, ChevronRight, Search } from 'lucide-react';
import { teamsAPI } from '../services/api';

const DEMO_TEAMS = [
  { id:1, name:'Wydad AC', short_name:'WAC', city:'Casablanca', position:1, played:18, won:13, drawn:3, lost:2, goals_for:38, goals_against:14, goal_diff:24, points:42 },
  { id:2, name:'Raja CA', short_name:'RCA', city:'Casablanca', position:2, played:18, won:11, drawn:5, lost:2, goals_for:31, goals_against:16, goal_diff:15, points:38 },
  { id:3, name:'AS FAR', short_name:'FAR', city:'Rabat', position:3, played:18, won:10, drawn:4, lost:4, goals_for:27, goals_against:18, goal_diff:9, points:34 },
  { id:4, name:'RS Berkane', short_name:'RSB', city:'Berkane', position:4, played:18, won:9, drawn:5, lost:4, goals_for:25, goals_against:17, goal_diff:8, points:32 },
  { id:5, name:'Maghreb Fes', short_name:'MAS', city:'Fès', position:5, played:18, won:8, drawn:4, lost:6, goals_for:22, goals_against:20, goal_diff:2, points:28 },
  { id:6, name:'FUS Rabat', short_name:'FUS', city:'Rabat', position:6, played:18, won:7, drawn:5, lost:6, goals_for:20, goals_against:19, goal_diff:1, points:26 },
  { id:7, name:'Ittihad Tanger', short_name:'IRT', city:'Tanger', position:7, played:18, won:7, drawn:4, lost:7, goals_for:18, goals_against:21, goal_diff:-3, points:25 },
  { id:8, name:'Mouloudia Oujda', short_name:'MCO', city:'Oujda', position:8, played:18, won:6, drawn:6, lost:6, goals_for:19, goals_against:22, goal_diff:-3, points:24 },
  { id:9, name:'Hassania Agadir', short_name:'HUSA', city:'Agadir', position:9, played:18, won:6, drawn:5, lost:7, goals_for:17, goals_against:22, goal_diff:-5, points:23 },
  { id:10, name:'Difaâ El Jadidi', short_name:'DHJ', city:'El Jadida', position:10, played:18, won:5, drawn:6, lost:7, goals_for:16, goals_against:21, goal_diff:-5, points:21 },
  { id:11, name:'Chabab Mohammedia', short_name:'CRC', city:'Mohammedia', position:11, played:18, won:5, drawn:5, lost:8, goals_for:15, goals_against:24, goal_diff:-9, points:20 },
  { id:12, name:'Olympic Safi', short_name:'OCS', city:'Safi', position:12, played:18, won:4, drawn:6, lost:8, goals_for:14, goals_against:25, goal_diff:-11, points:18 },
  { id:13, name:'Kawkab Marrakech', short_name:'KACM', city:'Marrakech', position:13, played:18, won:4, drawn:5, lost:9, goals_for:13, goals_against:27, goal_diff:-14, points:17 },
  { id:14, name:'Youssoufia Berrechid', short_name:'YB', city:'Berrechid', position:14, played:18, won:3, drawn:5, lost:10, goals_for:12, goals_against:29, goal_diff:-17, points:14 },
  { id:15, name:'Rapide Oued Zem', short_name:'ROZ', city:'Oued Zem', position:15, played:18, won:2, drawn:6, lost:10, goals_for:11, goals_against:30, goal_diff:-19, points:12 },
  { id:16, name:'Moghreb Tetouan', short_name:'MAT', city:'Tétouan', position:16, played:18, won:2, drawn:4, lost:12, goals_for:10, goals_against:33, goal_diff:-23, points:10 },
];

function PositionBadge({ pos }) {
  if (pos <= 2) return (
    <span className="w-7 h-7 rounded flex items-center justify-center text-xs font-bold"
      style={{ background: 'rgba(251,191,36,0.2)', color: '#fbbf24' }}>{pos}</span>
  );
  if (pos <= 4) return (
    <span className="w-7 h-7 rounded flex items-center justify-center text-xs font-bold"
      style={{ background: 'rgba(59,130,246,0.2)', color: '#60a5fa' }}>{pos}</span>
  );
  if (pos >= 14) return (
    <span className="w-7 h-7 rounded flex items-center justify-center text-xs font-bold"
      style={{ background: 'rgba(239,68,68,0.2)', color: '#f87171' }}>{pos}</span>
  );
  return (
    <span className="w-7 h-7 rounded flex items-center justify-center text-xs font-mono text-slate-400"
      style={{ background: 'rgba(7,31,16,0.6)' }}>{pos}</span>
  );
}

export default function Teams() {
  const [teams, setTeams] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    teamsAPI.getStandings()
      .then(r => setTeams(r.data.standings?.length ? r.data.standings : DEMO_TEAMS))
      .catch(() => setTeams(DEMO_TEAMS))
      .finally(() => setLoading(false));
  }, []);

  const filtered = teams.filter(t =>
    t.name?.toLowerCase().includes(search.toLowerCase()) ||
    t.city?.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) return (
    <div className="space-y-3">
      {[...Array(8)].map((_, i) => (
        <div key={i} className="h-12 skeleton rounded-xl" />
      ))}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-white flex items-center gap-3">
            <Users className="text-emerald-400" size={24} />
            Équipes Botola Pro
          </h1>
          <p className="text-slate-400 text-sm mt-1">Classement saison 2024-25</p>
        </div>

        {/* Legend */}
        <div className="hidden lg:flex items-center gap-4 text-xs font-mono">
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded" style={{ background: 'rgba(251,191,36,0.3)' }} />
            <span className="text-slate-400">CAF Champions League</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded" style={{ background: 'rgba(59,130,246,0.3)' }} />
            <span className="text-slate-400">CAF Confed. Cup</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded" style={{ background: 'rgba(239,68,68,0.3)' }} />
            <span className="text-slate-400">Relégation</span>
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-xs">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
        <input
          type="text"
          placeholder="Rechercher une équipe..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full pl-9 pr-4 py-2.5 text-sm rounded-xl"
        />
      </div>

      {/* Table */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
        className="glass-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="text-xs text-slate-500 font-mono border-b border-emerald-900/30"
                style={{ background: 'rgba(4,18,9,0.6)' }}>
                <th className="px-4 py-4 text-left w-10">#</th>
                <th className="px-4 py-4 text-left">Équipe</th>
                <th className="px-4 py-4 text-center">J</th>
                <th className="px-4 py-4 text-center">V</th>
                <th className="px-4 py-4 text-center">N</th>
                <th className="px-4 py-4 text-center">D</th>
                <th className="px-4 py-4 text-center">BP</th>
                <th className="px-4 py-4 text-center">BC</th>
                <th className="px-4 py-4 text-center">Diff</th>
                <th className="px-4 py-4 text-center font-bold text-emerald-400">Pts</th>
                <th className="px-4 py-4 text-center">Form</th>
                <th className="px-4 py-4 text-center"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-emerald-900/15">
              {filtered.map((team, i) => {
                const pos = team.position || i + 1;
                const rowBg = pos <= 2
                  ? 'rgba(251,191,36,0.03)'
                  : pos <= 4
                  ? 'rgba(59,130,246,0.03)'
                  : pos >= 14
                  ? 'rgba(239,68,68,0.03)'
                  : 'transparent';

                // Fake form for demo
                const formLetters = ['V','V','N','D','V'].slice(0, 5);

                return (
                  <motion.tr
                    key={team.id || i}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.03 }}
                    className="hover:bg-emerald-900/10 transition-colors group"
                    style={{ background: rowBg }}
                  >
                    <td className="px-4 py-3">
                      <PositionBadge pos={pos} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {/* Avatar */}
                        <div className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0"
                          style={{ background: 'rgba(16,185,129,0.15)', color: '#10b981' }}>
                          {team.short_name?.slice(0, 2) || team.name?.slice(0, 2)}
                        </div>
                        <div>
                          <p className="text-sm text-white font-medium">{team.name}</p>
                          <p className="text-xs text-slate-500">{team.city}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center text-sm text-slate-300 font-mono">{team.played}</td>
                    <td className="px-4 py-3 text-center text-sm text-emerald-400 font-mono font-semibold">{team.won}</td>
                    <td className="px-4 py-3 text-center text-sm text-gold-400 font-mono">{team.drawn}</td>
                    <td className="px-4 py-3 text-center text-sm text-crimson-400 font-mono">{team.lost}</td>
                    <td className="px-4 py-3 text-center text-sm text-slate-300 font-mono">{team.goals_for}</td>
                    <td className="px-4 py-3 text-center text-sm text-slate-300 font-mono">{team.goals_against}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`text-sm font-mono font-semibold ${
                        team.goal_diff > 0 ? 'text-emerald-400' : team.goal_diff < 0 ? 'text-crimson-400' : 'text-slate-400'
                      }`}>
                        {team.goal_diff > 0 ? '+' : ''}{team.goal_diff}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="font-display text-lg font-black text-white">{team.points}</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1 justify-center">
                        {formLetters.map((r, j) => (
                          <span key={j} className={`w-5 h-5 rounded text-xs flex items-center justify-center font-bold ${
                            r === 'V' ? 'badge-win' : r === 'N' ? 'badge-draw' : 'badge-loss'
                          }`}>{r}</span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <Link to={`/teams/${team.id || i + 1}`}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-400 hover:bg-emerald-900/20 transition-colors inline-flex opacity-0 group-hover:opacity-100">
                        <ChevronRight size={16} />
                      </Link>
                    </td>
                  </motion.tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </motion.div>
    </div>
  );
}
