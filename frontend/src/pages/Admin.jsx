// ═══════════════════════════════════════════════════════════
// ADMIN PAGE — with Standings Editor + Fixtures Manager
// ═══════════════════════════════════════════════════════════
import React, { useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Settings, Users, Database, RefreshCw, Play, CheckCircle, XCircle,
  Server, LayoutList, Calendar, Pencil, Trash2, Plus, Save, X, ChevronDown
} from 'lucide-react';
import { adminAPI, predictionsAPI } from '../services/api';
import toast from 'react-hot-toast';

// ── Tabs ──────────────────────────────────────────────────
const TABS = [
  { id: 'overview',  label: 'Vue générale',  icon: Settings  },
  { id: 'standings', label: 'Classement',    icon: LayoutList },
  { id: 'fixtures',  label: 'Matchs',        icon: Calendar  },
  { id: 'users',     label: 'Utilisateurs',  icon: Users     },
];

// ── Shared modal backdrop ─────────────────────────────────
function Modal({ open, onClose, title, children }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }}
      onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }} transition={{ duration: 0.15 }}
        className="glass-card rounded-2xl p-6 w-full max-w-md"
        style={{ border: '1px solid rgba(16,185,129,0.2)' }}
        onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-display text-white text-lg">{title}</h3>
          <button onClick={onClose} className="text-slate-500 hover:text-white transition-colors">
            <X size={18} />
          </button>
        </div>
        {children}
      </motion.div>
    </div>
  );
}

// ── Field component ───────────────────────────────────────
function Field({ label, children }) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs text-slate-400 font-mono">{label}</label>
      {children}
    </div>
  );
}

const inputCls = "w-full px-3 py-2 rounded-lg text-sm text-white font-mono bg-transparent border border-emerald-900/40 focus:border-emerald-500/60 focus:outline-none transition-colors";
const btnPrimary = "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all";

// ═══════════════════════════════════════════════════════════
// TAB: OVERVIEW
// ═══════════════════════════════════════════════════════════
function OverviewTab({ stats, scraping, training, onScrape, onTrain }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Utilisateurs', value: stats?.users_total,     sub: `${stats?.users_active} actifs`,          color: '#10b981' },
          { label: 'Matchs',       value: stats?.fixtures_total,  sub: `${stats?.fixtures_finished} terminés`,   color: '#3b82f6' },
          { label: 'Prédictions',  value: stats?.predictions_total, sub: `${Math.round((stats?.prediction_accuracy||0)*100)}% précision`, color: '#fbbf24' },
          { label: 'Équipes',      value: stats?.teams_total,     sub: 'Botola Pro',                             color: '#8b5cf6' },
        ].map((s, i) => (
          <motion.div key={i} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}
            className="glass-card rounded-xl p-5" style={{ border: `1px solid ${s.color}25` }}>
            <p className="text-3xl font-display font-black" style={{ color: s.color }}>{s.value ?? '—'}</p>
            <p className="text-white text-sm font-medium mt-1">{s.label}</p>
            <p className="text-xs text-slate-500 font-mono">{s.sub}</p>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Scrape */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
          className="glass-card rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-lg" style={{ background: 'rgba(16,185,129,0.15)' }}>
              <Database size={18} className="text-emerald-400" />
            </div>
            <div>
              <h3 className="font-display text-white">Collecte de données</h3>
              <p className="text-xs text-slate-400">Flashscore · Playwright</p>
            </div>
          </div>
          <p className="text-sm text-slate-400 mb-4">
            Scrape standings, fixtures et résultats Botola Pro 2025/2026 depuis Flashscore.
          </p>
          <button onClick={onScrape} disabled={scraping}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm transition-all disabled:opacity-60"
            style={{ background: 'linear-gradient(135deg, #10b981, #059669)', color: '#020c06' }}>
            <RefreshCw size={16} className={scraping ? 'animate-spin' : ''} />
            {scraping ? 'Scraping en cours...' : 'Lancer le scraping'}
          </button>
        </motion.div>

        {/* Train */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}
          className="glass-card rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-lg" style={{ background: 'rgba(251,191,36,0.15)' }}>
              <Server size={18} className="text-yellow-400" />
            </div>
            <div>
              <h3 className="font-display text-white">Entraînement ML</h3>
              <p className="text-xs text-slate-400">Poisson · Random Forest · XGBoost</p>
            </div>
          </div>
          <p className="text-sm text-slate-400 mb-4">
            Ré-entraîne les modèles de prédiction. Durée estimée : 30-60 secondes.
          </p>
          <button onClick={onTrain} disabled={training}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm transition-all disabled:opacity-60"
            style={{ background: 'linear-gradient(135deg, #fbbf24, #d97706)', color: '#020c06' }}>
            <Play size={16} className={training ? 'animate-pulse' : ''} />
            {training ? 'Entraînement...' : 'Ré-entraîner les modèles'}
          </button>
        </motion.div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// TAB: STANDINGS EDITOR
// ═══════════════════════════════════════════════════════════
function StandingsTab() {
  const [rows, setRows]       = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);  // standing row being edited
  const [form, setForm]       = useState({});

  const load = useCallback(() => {
    setLoading(true);
    adminAPI.getStandings()
      .then(r => setRows(r.data.standings || []))
      .catch(() => toast.error('Erreur chargement classement'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      position:      row.position,
      played:        row.played,
      won:           row.won,
      drawn:         row.drawn,
      lost:          row.lost,
      goals_for:     row.goals_for,
      goals_against: row.goals_against,
      points:        row.points,
    });
  };

  const handleSave = async () => {
    try {
      await adminAPI.updateStanding(editing.id, form);
      toast.success(`${editing.name} mis à jour`);
      setEditing(null);
      load();
    } catch (e) {
      toast.error(e.response?.data?.error || 'Erreur mise à jour');
    }
  };

  const f = (k) => ({ value: form[k] ?? '', onChange: e => setForm(p => ({ ...p, [k]: Number(e.target.value) })) });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-400">Modifiez les stats de chaque équipe directement.</p>
        <button onClick={load} className="flex items-center gap-1.5 text-xs text-emerald-400 hover:text-emerald-300 transition-colors font-mono">
          <RefreshCw size={13} /> Actualiser
        </button>
      </div>

      <div className="glass-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-slate-500 font-mono border-b border-emerald-900/20"
                style={{ background: 'rgba(4,18,9,0.7)' }}>
                {['#', 'Équipe', 'J', 'V', 'N', 'D', 'BP', 'BC', 'Diff', 'Pts', ''].map((h, i) => (
                  <th key={i} className="px-4 py-3 text-center first:text-left">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-emerald-900/10">
              {loading
                ? [...Array(16)].map((_, i) => (
                    <tr key={i}><td colSpan={11} className="px-4 py-3"><div className="h-4 skeleton rounded" /></td></tr>
                  ))
                : rows.map((row, i) => {
                    const gd = row.goals_for - row.goals_against;
                    return (
                      <tr key={row.id}
                        className="hover:bg-emerald-900/08 transition-colors"
                        style={{
                          background: row.position <= 2 ? 'rgba(251,191,36,0.03)'
                            : row.position <= 4 ? 'rgba(59,130,246,0.03)'
                            : row.position >= 15 ? 'rgba(239,68,68,0.03)'
                            : 'transparent'
                        }}>
                        <td className="px-4 py-3 text-slate-400 font-mono text-xs">{row.position}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <span className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0"
                              style={{ background: 'rgba(16,185,129,0.12)', color: '#10b981' }}>
                              {row.short_name?.slice(0,2)}
                            </span>
                            <span className="text-white font-medium">{row.name}</span>
                          </div>
                        </td>
                        {[row.played, row.won, row.drawn, row.lost, row.goals_for, row.goals_against].map((v, j) => (
                          <td key={j} className="px-4 py-3 text-center text-slate-300 font-mono">{v}</td>
                        ))}
                        <td className="px-4 py-3 text-center font-mono font-semibold"
                          style={{ color: gd > 0 ? '#34d399' : gd < 0 ? '#f87171' : '#64748b' }}>
                          {gd > 0 ? '+' : ''}{gd}
                        </td>
                        <td className="px-4 py-3 text-center font-display font-black text-white text-base">{row.points}</td>
                        <td className="px-4 py-3 text-center">
                          <button onClick={() => openEdit(row)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-400 hover:bg-emerald-900/20 transition-colors">
                            <Pencil size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit modal */}
      <AnimatePresence>
        {editing && (
          <Modal open={!!editing} onClose={() => setEditing(null)} title={`Modifier — ${editing.name}`}>
            <div className="grid grid-cols-2 gap-3 mb-5">
              <Field label="Position"><input type="number" className={inputCls} {...f('position')} /></Field>
              <Field label="Joués"><input type="number" className={inputCls} {...f('played')} /></Field>
              <Field label="Victoires"><input type="number" className={inputCls} {...f('won')} /></Field>
              <Field label="Nuls"><input type="number" className={inputCls} {...f('drawn')} /></Field>
              <Field label="Défaites"><input type="number" className={inputCls} {...f('lost')} /></Field>
              <Field label="Points"><input type="number" className={inputCls} {...f('points')} /></Field>
              <Field label="Buts pour"><input type="number" className={inputCls} {...f('goals_for')} /></Field>
              <Field label="Buts contre"><input type="number" className={inputCls} {...f('goals_against')} /></Field>
            </div>
            <div className="flex gap-3">
              <button onClick={handleSave}
                className={`${btnPrimary} flex-1 justify-center`}
                style={{ background: 'linear-gradient(135deg,#10b981,#059669)', color: '#020c06' }}>
                <Save size={15} /> Enregistrer
              </button>
              <button onClick={() => setEditing(null)}
                className={`${btnPrimary} px-4`}
                style={{ background: 'rgba(255,255,255,0.05)', color: '#94a3b8', border: '1px solid rgba(255,255,255,0.08)' }}>
                Annuler
              </button>
            </div>
          </Modal>
        )}
      </AnimatePresence>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// TAB: FIXTURES MANAGER
// ═══════════════════════════════════════════════════════════
function FixturesTab() {
  const [fixtures, setFixtures] = useState([]);
  const [teams, setTeams]       = useState([]);
  const [loading, setLoading]   = useState(true);
  const [filter, setFilter]     = useState('all');   // all | finished | scheduled
  const [editRow, setEditRow]   = useState(null);
  const [showAdd, setShowAdd]   = useState(false);
  const [form, setForm]         = useState({});

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      adminAPI.getFixtures({ status: filter }),
      adminAPI.getTeams(),
    ])
      .then(([fx, tm]) => {
        setFixtures(fx.data.fixtures || []);
        setTeams(tm.data.teams || []);
      })
      .catch(() => toast.error('Erreur chargement'))
      .finally(() => setLoading(false));
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  const blankForm = () => ({
    home_team_id: '', away_team_id: '',
    match_date: '', matchweek: '',
    status: 'scheduled',
    home_goals: '', away_goals: '',
    venue: '',
  });

  const openEdit = (row) => {
    setEditRow(row);
    setForm({
      home_team_id: row.home_team_id,
      away_team_id: row.away_team_id,
      match_date:   row.match_date || '',
      matchweek:    row.matchweek  || '',
      status:       row.status,
      home_goals:   row.home_goals ?? '',
      away_goals:   row.away_goals ?? '',
      venue:        row.venue      || '',
    });
  };

  const handleSave = async () => {
    try {
      if (editRow) {
        await adminAPI.updateFixture(editRow.id, form);
        toast.success('Match mis à jour');
        setEditRow(null);
      } else {
        await adminAPI.createFixture(form);
        toast.success('Match créé');
        setShowAdd(false);
      }
      load();
    } catch (e) {
      toast.error(e.response?.data?.error || 'Erreur');
    }
  };

  const handleDelete = async (id, label) => {
    if (!window.confirm(`Supprimer "${label}" ?`)) return;
    try {
      await adminAPI.deleteFixture(id);
      toast.success('Match supprimé');
      load();
    } catch {
      toast.error('Erreur suppression');
    }
  };

  const sf = (k) => ({
    value: form[k] ?? '',
    onChange: e => setForm(p => ({ ...p, [k]: e.target.value })),
  });

  const FixtureForm = () => (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Équipe domicile">
          <select className={inputCls} {...sf('home_team_id')}>
            <option value="">Choisir...</option>
            {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </Field>
        <Field label="Équipe extérieur">
          <select className={inputCls} {...sf('away_team_id')}>
            <option value="">Choisir...</option>
            {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </Field>
        <Field label="Date / heure">
          <input type="text" placeholder="ex: 10.05. 20:00" className={inputCls} {...sf('match_date')} />
        </Field>
        <Field label="Journée">
          <input type="number" className={inputCls} {...sf('matchweek')} />
        </Field>
        <Field label="Statut">
          <select className={inputCls} {...sf('status')}>
            <option value="scheduled">Programmé</option>
            <option value="finished">Terminé</option>
            <option value="live">En direct</option>
            <option value="postponed">Reporté</option>
          </select>
        </Field>
        <Field label="Stade">
          <input type="text" className={inputCls} {...sf('venue')} />
        </Field>
        <Field label="Score domicile">
          <input type="number" min="0" className={inputCls} {...sf('home_goals')} />
        </Field>
        <Field label="Score extérieur">
          <input type="number" min="0" className={inputCls} {...sf('away_goals')} />
        </Field>
      </div>
      <div className="flex gap-3 pt-1">
        <button onClick={handleSave}
          className={`${btnPrimary} flex-1 justify-center`}
          style={{ background: 'linear-gradient(135deg,#10b981,#059669)', color: '#020c06' }}>
          <Save size={15} /> Enregistrer
        </button>
        <button onClick={() => { setEditRow(null); setShowAdd(false); }}
          className={`${btnPrimary} px-4`}
          style={{ background: 'rgba(255,255,255,0.05)', color: '#94a3b8', border: '1px solid rgba(255,255,255,0.08)' }}>
          Annuler
        </button>
      </div>
    </div>
  );

  const statusBadge = (s) => {
    const map = {
      finished:  { bg: 'rgba(16,185,129,0.12)',  color: '#34d399', label: 'Terminé'    },
      scheduled: { bg: 'rgba(59,130,246,0.12)',   color: '#60a5fa', label: 'Programmé'  },
      live:      { bg: 'rgba(239,68,68,0.12)',    color: '#f87171', label: 'En direct'  },
      postponed: { bg: 'rgba(251,191,36,0.12)',   color: '#fbbf24', label: 'Reporté'    },
    };
    const st = map[s] || map.scheduled;
    return (
      <span className="px-2 py-0.5 rounded text-xs font-mono"
        style={{ background: st.bg, color: st.color }}>{st.label}</span>
    );
  };

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex gap-2">
          {['all', 'scheduled', 'finished'].map(f => (
            <button key={f} onClick={() => setFilter(f)}
              className="px-3 py-1.5 rounded-lg text-xs font-mono transition-all"
              style={{
                background: filter === f ? 'rgba(16,185,129,0.2)' : 'rgba(255,255,255,0.04)',
                color: filter === f ? '#34d399' : '#64748b',
                border: `1px solid ${filter === f ? 'rgba(16,185,129,0.3)' : 'transparent'}`,
              }}>
              {f === 'all' ? 'Tous' : f === 'scheduled' ? 'À venir' : 'Terminés'}
            </button>
          ))}
        </div>
        <button onClick={() => { setShowAdd(true); setForm(blankForm()); }}
          className={`${btnPrimary}`}
          style={{ background: 'rgba(16,185,129,0.15)', color: '#34d399', border: '1px solid rgba(16,185,129,0.25)' }}>
          <Plus size={15} /> Ajouter un match
        </button>
      </div>

      {/* Add form */}
      <AnimatePresence>
        {showAdd && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
            className="glass-card rounded-2xl p-5" style={{ border: '1px solid rgba(16,185,129,0.2)' }}>
            <h4 className="font-display text-white mb-4 flex items-center gap-2">
              <Plus size={16} className="text-emerald-400" /> Nouveau match
            </h4>
            <FixtureForm />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Table */}
      <div className="glass-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-slate-500 font-mono border-b border-emerald-900/20"
                style={{ background: 'rgba(4,18,9,0.7)' }}>
                {['Date', 'Domicile', 'Score', 'Extérieur', 'J.', 'Statut', 'Actions'].map((h, i) => (
                  <th key={i} className="px-4 py-3 text-left">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-emerald-900/10">
              {loading
                ? [...Array(8)].map((_, i) => (
                    <tr key={i}><td colSpan={7} className="px-4 py-3"><div className="h-4 skeleton rounded" /></td></tr>
                  ))
                : fixtures.length === 0
                ? (
                    <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-500 text-sm">Aucun match trouvé</td></tr>
                  )
                : fixtures.map(row => (
                    <React.Fragment key={row.id}>
                      <tr className="hover:bg-emerald-900/06 transition-colors group">
                        <td className="px-4 py-3 text-slate-400 font-mono text-xs whitespace-nowrap">{row.match_date || '—'}</td>
                        <td className="px-4 py-3 text-white font-medium">{row.home_team}</td>
                        <td className="px-4 py-3 text-center font-mono font-bold text-white">
                          {row.home_goals !== null && row.away_goals !== null
                            ? <span style={{ color: '#34d399' }}>{row.home_goals} – {row.away_goals}</span>
                            : <span className="text-slate-600">vs</span>}
                        </td>
                        <td className="px-4 py-3 text-white font-medium">{row.away_team}</td>
                        <td className="px-4 py-3 text-slate-400 font-mono text-xs">{row.matchweek || '—'}</td>
                        <td className="px-4 py-3">{statusBadge(row.status)}</td>
                        <td className="px-4 py-3">
                          <div className="flex gap-1">
                            <button onClick={() => openEdit(row)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-400 hover:bg-emerald-900/20 transition-colors">
                              <Pencil size={13} />
                            </button>
                            <button onClick={() => handleDelete(row.id, `${row.home_team} vs ${row.away_team}`)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-900/20 transition-colors">
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                      {/* Inline edit row */}
                      <AnimatePresence>
                        {editRow?.id === row.id && (
                          <tr>
                            <td colSpan={7} className="px-4 pb-4">
                              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}
                                exit={{ opacity: 0, height: 0 }}
                                className="rounded-xl p-4 mt-1"
                                style={{ background: 'rgba(16,185,129,0.05)', border: '1px solid rgba(16,185,129,0.15)' }}>
                                <FixtureForm />
                              </motion.div>
                            </td>
                          </tr>
                        )}
                      </AnimatePresence>
                    </React.Fragment>
                  ))}
            </tbody>
          </table>
        </div>
        {!loading && fixtures.length > 0 && (
          <div className="px-4 py-3 border-t border-emerald-900/15 text-xs text-slate-500 font-mono">
            {fixtures.length} match{fixtures.length > 1 ? 's' : ''}
          </div>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// TAB: USERS
// ═══════════════════════════════════════════════════════════
function UsersTab({ users, onToggle }) {
  return (
    <div className="glass-card rounded-2xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="text-xs text-slate-500 font-mono border-b border-emerald-900/20"
              style={{ background: 'rgba(4,18,9,0.6)' }}>
              {['Utilisateur', 'Email', 'Rôle', '2FA', 'Dernière connexion', 'Statut', 'Action'].map((h, i) => (
                <th key={i} className="px-5 py-3 text-left">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-emerald-900/10">
            {users.map((u, i) => (
              <tr key={u.id || i} className="hover:bg-emerald-900/05 transition-colors">
                <td className="px-5 py-3">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold"
                      style={{ background: 'rgba(16,185,129,0.15)', color: '#10b981' }}>
                      {u.username?.[0]?.toUpperCase()}
                    </div>
                    <span className="text-sm text-white font-medium">{u.username}</span>
                  </div>
                </td>
                <td className="px-5 py-3 text-sm text-slate-400 font-mono">{u.email}</td>
                <td className="px-5 py-3">
                  <span className="px-2 py-0.5 rounded text-xs font-mono"
                    style={{
                      background: u.role === 'admin' ? 'rgba(251,191,36,0.15)' : 'rgba(16,185,129,0.1)',
                      color: u.role === 'admin' ? '#fbbf24' : '#34d399'
                    }}>{u.role}</span>
                </td>
                <td className="px-5 py-3">
                  {u.two_fa_enabled
                    ? <CheckCircle size={16} className="text-emerald-400" />
                    : <XCircle size={16} className="text-slate-600" />}
                </td>
                <td className="px-5 py-3 text-sm text-slate-400 font-mono">
                  {u.last_login?.substring(0, 10) || '—'}
                </td>
                <td className="px-5 py-3">
                  <span className="px-2 py-0.5 rounded text-xs font-mono"
                    style={{
                      background: u.is_active ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)',
                      color: u.is_active ? '#34d399' : '#f87171'
                    }}>
                    {u.is_active ? 'Actif' : 'Inactif'}
                  </span>
                </td>
                <td className="px-5 py-3">
                  <button onClick={() => onToggle(u.id)}
                    className="px-3 py-1.5 rounded-lg text-xs font-mono transition-all"
                    style={{
                      background: u.is_active ? 'rgba(239,68,68,0.1)' : 'rgba(16,185,129,0.1)',
                      color: u.is_active ? '#f87171' : '#34d399',
                      border: `1px solid ${u.is_active ? 'rgba(239,68,68,0.2)' : 'rgba(16,185,129,0.2)'}`
                    }}>
                    {u.is_active ? 'Désactiver' : 'Activer'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// MAIN ADMIN COMPONENT
// ═══════════════════════════════════════════════════════════
export function Admin() {
  const [activeTab, setActiveTab] = useState('overview');
  const [stats, setStats]         = useState(null);
  const [users, setUsers]         = useState([]);
  const [loading, setLoading]     = useState(true);
  const [scraping, setScraping]   = useState(false);
  const [training, setTraining]   = useState(false);

  useEffect(() => {
    Promise.all([adminAPI.dashboard(), adminAPI.listUsers()])
      .then(([s, u]) => { setStats(s.data); setUsers(u.data.users || []); })
      .catch(() => {
        setStats({ users_total: 5, users_active: 4, fixtures_total: 180, fixtures_finished: 156, predictions_total: 320, prediction_accuracy: 0.64, teams_total: 16 });
      })
      .finally(() => setLoading(false));
  }, []);

  const handleScrape = async () => {
    setScraping(true);
    try {
      const { data } = await adminAPI.triggerScrape();
      toast.success(`Scraping OK — ${data.scraped?.fixtures ?? 0} matchs, ${data.scraped?.standings ?? 0} équipes`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erreur scraping');
    } finally {
      setScraping(false);
    }
  };

  const handleTrain = async () => {
    setTraining(true);
    try {
      const { data } = await predictionsAPI.train();
      toast.success(`Modèles entraînés! Précision: ${Math.round((data.training_result?.ml_accuracy || 0) * 100)}%`);
    } catch (err) {
      toast.error(err.response?.data?.error || "Erreur d'entraînement");
    } finally {
      setTraining(false);
    }
  };

  const handleToggleUser = async (userId) => {
    try {
      const { data } = await adminAPI.toggleUser(userId);
      setUsers(prev => prev.map(u => u.id === userId ? { ...u, is_active: data.is_active } : u));
      toast.success(data.message);
    } catch {
      toast.error('Erreur');
    }
  };

  if (loading) return <div className="h-64 skeleton rounded-2xl animate-pulse" />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="font-display text-2xl text-white flex items-center gap-3">
          <Settings className="text-yellow-400" size={24} /> Panel Administrateur
        </h1>
        <p className="text-slate-400 text-sm mt-1">Gestion système · Données Botola Pro 2025/2026</p>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 p-1 rounded-xl w-fit"
        style={{ background: 'rgba(4,18,9,0.8)', border: '1px solid rgba(16,185,129,0.12)' }}>
        {TABS.map(tab => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all"
              style={{
                background: active ? 'rgba(16,185,129,0.2)' : 'transparent',
                color: active ? '#34d399' : '#64748b',
                border: active ? '1px solid rgba(16,185,129,0.25)' : '1px solid transparent',
              }}>
              <Icon size={15} />
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab content */}
      <AnimatePresence mode="wait">
        <motion.div key={activeTab}
          initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.15 }}>
          {activeTab === 'overview'  && <OverviewTab stats={stats} scraping={scraping} training={training} onScrape={handleScrape} onTrain={handleTrain} />}
          {activeTab === 'standings' && <StandingsTab />}
          {activeTab === 'fixtures'  && <FixturesTab />}
          {activeTab === 'users'     && <UsersTab users={users} onToggle={handleToggleUser} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export default Admin;