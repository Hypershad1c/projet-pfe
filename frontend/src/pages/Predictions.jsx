import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { TrendingUp, ChevronRight, Zap, Target, BarChart2, RefreshCw, AlertCircle } from 'lucide-react';
import { RadialBarChart, RadialBar, ResponsiveContainer, Tooltip } from 'recharts';
import { teamsAPI, predictionsAPI } from '../services/api';
import toast from 'react-hot-toast';

// ─── Confidence Meter ─────────────────────────────────────
function ConfidenceMeter({ value = 0 }) {
  const pct = Math.round(value * 100);
  const color = pct >= 70 ? '#10b981' : pct >= 45 ? '#fbbf24' : '#ef4444';
  const circumference = 2 * Math.PI * 52;
  const offset = circumference - (pct / 100) * circumference;

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative w-32 h-32">
        <svg width="128" height="128" viewBox="0 0 128 128">
          {/* Track */}
          <circle cx="64" cy="64" r="52" fill="none"
            stroke="rgba(16,185,129,0.1)" strokeWidth="10" />
          {/* Progress */}
          <circle cx="64" cy="64" r="52" fill="none"
            stroke={color} strokeWidth="10"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            style={{ transform: 'rotate(-90deg)', transformOrigin: '64px 64px', transition: 'stroke-dashoffset 1s ease' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-2xl font-bold" style={{ color }}>{pct}%</span>
          <span className="text-xs text-slate-500 font-mono">confiance</span>
        </div>
      </div>
      <span className="text-xs font-mono px-3 py-1 rounded-full"
        style={{
          background: `${color}18`,
          color,
          border: `1px solid ${color}40`
        }}>
        {pct >= 70 ? '🟢 Haute' : pct >= 45 ? '🟡 Moyenne' : '🔴 Faible'}
      </span>
    </div>
  );
}

// ─── Probability Bar ──────────────────────────────────────
function ProbBar({ label, value, color, isWinner }) {
  const pct = Math.round((value || 0) * 100);
  return (
    <div className={`p-4 rounded-xl transition-all ${isWinner ? 'ring-1' : ''}`}
      style={{
        background: isWinner ? `${color}12` : 'rgba(7,31,16,0.4)',
        ringColor: color,
        border: isWinner ? `1px solid ${color}40` : '1px solid rgba(16,185,129,0.08)'
      }}>
      <div className="flex justify-between items-center mb-2">
        <span className="text-sm font-medium" style={{ color: isWinner ? color : '#94a3b8' }}>
          {isWinner && '👑 '}{label}
        </span>
        <span className="font-display text-xl font-bold" style={{ color: isWinner ? color : '#e2e8f0' }}>
          {pct}%
        </span>
      </div>
      <div className="h-2 rounded-full bg-pitch-700 overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.8, ease: 'easeOut', delay: 0.3 }}
          className="h-full rounded-full"
          style={{ background: `linear-gradient(90deg, ${color}, ${color}cc)` }}
        />
      </div>
    </div>
  );
}

// ─── Score Matrix Preview ─────────────────────────────────
function ScoreMatrix({ matrix, homeTeam, awayTeam }) {
  if (!matrix) return null;
  const max = Math.max(...matrix.flat());

  return (
    <div>
      <p className="text-xs text-slate-500 font-mono mb-3 text-center">
        Matrice de probabilité de score (%)
      </p>
      <div className="overflow-x-auto">
        <table className="mx-auto text-xs font-mono">
          <thead>
            <tr>
              <th className="w-8 h-8 text-slate-600">H\A</th>
              {matrix[0]?.map((_, j) => (
                <th key={j} className="w-8 h-8 text-slate-400 text-center">{j}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix.map((row, i) => (
              <tr key={i}>
                <td className="text-slate-400 text-center pr-1">{i}</td>
                {row.map((val, j) => {
                  const intensity = max > 0 ? val / max : 0;
                  const pct = Math.round(val * 100);
                  return (
                    <td key={j} className="w-8 h-8 text-center rounded transition-all"
                      title={`${i}-${j}: ${(val * 100).toFixed(1)}%`}
                      style={{
                        background: `rgba(16,185,129,${intensity * 0.8})`,
                        color: intensity > 0.5 ? '#020c06' : '#94a3b8',
                        fontWeight: intensity > 0.6 ? 'bold' : 'normal'
                      }}>
                      {pct > 0 ? pct : '·'}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-slate-600 text-center mt-2">
        Lignes = buts {homeTeam?.split(' ')[0]} · Colonnes = buts {awayTeam?.split(' ')[0]}
      </p>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────
export default function Predictions() {
  const [teams, setTeams] = useState([]);
  const [homeId, setHomeId] = useState('');
  const [awayId, setAwayId] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [training, setTraining] = useState(false);
  const [accuracy, setAccuracy] = useState(null);
  const [tab, setTab] = useState('ensemble'); // ensemble | poisson | ml

  useEffect(() => {
    teamsAPI.getAll().then(r => setTeams(r.data.teams || [])).catch(() => {});
    predictionsAPI.accuracy().then(r => setAccuracy(r.data)).catch(() => {});
  }, []);

  const homeTeam = teams.find(t => t.id === parseInt(homeId));
  const awayTeam = teams.find(t => t.id === parseInt(awayId));

  const handlePredict = async () => {
    if (!homeId || !awayId) return toast.error('Sélectionnez les deux équipes');
    if (homeId === awayId) return toast.error('Équipes différentes requises');

    setLoading(true);
    setResult(null);
    try {
      const { data } = await predictionsAPI.predict({
        home_team_id: parseInt(homeId),
        away_team_id: parseInt(awayId),
      });
      setResult(data);
      toast.success('Prédiction générée!');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erreur de prédiction');
    } finally {
      setLoading(false);
    }
  };

  const handleTrain = async () => {
    setTraining(true);
    try {
      const { data } = await predictionsAPI.train();
      toast.success(`Modèles entraînés! Précision: ${Math.round((data.training_result?.ml_accuracy || 0) * 100)}%`);
      const acc = await predictionsAPI.accuracy();
      setAccuracy(acc.data);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Entraînement échoué (Admin requis)');
    } finally {
      setTraining(false);
    }
  };

  const pred = result?.[tab] || result?.ensemble;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-white flex items-center gap-3">
            <TrendingUp className="text-emerald-400" size={24} />
            Moteur de Prédiction
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Modèle hybride Poisson + Random Forest · XGBoost
          </p>
        </div>

        {accuracy && (
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-xs text-slate-500 font-mono">Précision globale</p>
              <p className="font-display text-xl text-emerald-400 font-bold">
                {Math.round((accuracy.accuracy || 0) * 100)}%
              </p>
            </div>
            <button onClick={handleTrain} disabled={training}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all"
              style={{ background: 'rgba(251,191,36,0.1)', border: '1px solid rgba(251,191,36,0.2)', color: '#fbbf24' }}>
              <RefreshCw size={14} className={training ? 'animate-spin' : ''} />
              {training ? 'Entraînement...' : 'Ré-entraîner'}
            </button>
          </div>
        )}
      </div>

      {/* Team selector */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
        className="glass-card rounded-2xl p-6">
        <h2 className="font-display text-white mb-5">Sélectionner le match</h2>

        <div className="grid grid-cols-1 md:grid-cols-[1fr,auto,1fr] gap-4 items-center">
          {/* Home */}
          <div>
            <label className="text-xs text-slate-400 font-mono uppercase tracking-wide mb-2 block">
              Équipe Domicile
            </label>
            <select value={homeId} onChange={e => setHomeId(e.target.value)}
              className="w-full py-3 px-4 text-sm rounded-xl">
              <option value="">-- Choisir --</option>
              {teams.map(t => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>

          {/* VS */}
          <div className="flex flex-col items-center gap-1 pt-5">
            <div className="w-10 h-10 rounded-full flex items-center justify-center"
              style={{ background: 'rgba(16,185,129,0.15)', border: '1px solid rgba(16,185,129,0.3)' }}>
              <span className="font-display text-xs text-emerald-400">VS</span>
            </div>
          </div>

          {/* Away */}
          <div>
            <label className="text-xs text-slate-400 font-mono uppercase tracking-wide mb-2 block">
              Équipe Extérieur
            </label>
            <select value={awayId} onChange={e => setAwayId(e.target.value)}
              className="w-full py-3 px-4 text-sm rounded-xl">
              <option value="">-- Choisir --</option>
              {teams.map(t => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Preview */}
        {homeTeam && awayTeam && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            className="mt-4 p-4 rounded-xl text-center"
            style={{ background: 'rgba(16,185,129,0.05)', border: '1px solid rgba(16,185,129,0.1)' }}>
            <p className="text-white font-semibold">
              <span className="text-emerald-400">{homeTeam.name}</span>
              <span className="text-slate-500 mx-3 font-mono">vs</span>
              <span className="text-slate-300">{awayTeam.name}</span>
            </p>
          </motion.div>
        )}

        <button
          onClick={handlePredict}
          disabled={loading || !homeId || !awayId}
          className="mt-5 w-full py-4 rounded-xl font-display text-lg font-bold transition-all flex items-center justify-center gap-3"
          style={{
            background: (loading || !homeId || !awayId)
              ? 'rgba(16,185,129,0.2)'
              : 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
            color: (loading || !homeId || !awayId) ? '#6b7280' : '#020c06',
          }}>
          {loading ? (
            <>
              <div className="w-5 h-5 border-2 border-pitch-950 border-t-transparent rounded-full animate-spin" />
              Calcul en cours...
            </>
          ) : (
            <>
              <Zap size={20} />
              Analyser & Prédire
            </>
          )}
        </button>
      </motion.div>

      {/* Results */}
      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-4"
          >
            {/* Model tabs */}
            <div className="flex gap-2">
              {['ensemble', 'poisson', 'ml'].map(t => (
                result[t] && (
                  <button key={t} onClick={() => setTab(t)}
                    className="px-4 py-2 rounded-lg text-sm font-mono transition-all"
                    style={{
                      background: tab === t ? 'rgba(16,185,129,0.2)' : 'rgba(7,31,16,0.5)',
                      border: `1px solid ${tab === t ? 'rgba(16,185,129,0.4)' : 'rgba(16,185,129,0.1)'}`,
                      color: tab === t ? '#10b981' : '#94a3b8'
                    }}>
                    {t === 'ensemble' ? '⚡ Ensemble' : t === 'poisson' ? '📊 Poisson' : '🤖 ML'}
                  </button>
                )
              ))}
            </div>

            {/* Main result card */}
            <div className="glass-card rounded-2xl p-6">
              <div className="grid grid-cols-1 lg:grid-cols-[1fr,auto,1fr] gap-6">
                {/* Probabilities */}
                <div className="space-y-3">
                  <h3 className="font-display text-white mb-4">Probabilités</h3>
                  <ProbBar
                    label={`Victoire ${homeTeam?.name}`}
                    value={pred?.home_win_prob}
                    color="#10b981"
                    isWinner={pred?.predicted_winner === 'home'}
                  />
                  <ProbBar
                    label="Match Nul"
                    value={pred?.draw_prob}
                    color="#fbbf24"
                    isWinner={pred?.predicted_winner === 'draw'}
                  />
                  <ProbBar
                    label={`Victoire ${awayTeam?.name}`}
                    value={pred?.away_win_prob}
                    color="#ef4444"
                    isWinner={pred?.predicted_winner === 'away'}
                  />
                </div>

                {/* Confidence + Score */}
                <div className="flex flex-col items-center gap-6 px-4">
                  <ConfidenceMeter value={pred?.confidence_score || 0} />

                  {result.most_likely_score && (
                    <div className="text-center">
                      <p className="text-xs text-slate-500 font-mono mb-2">Score le plus probable</p>
                      <div className="flex items-center gap-3">
                        <span className="font-display text-4xl text-emerald-400 font-black">
                          {result.most_likely_score.home}
                        </span>
                        <span className="text-slate-500 font-mono text-xl">-</span>
                        <span className="font-display text-4xl text-slate-300 font-black">
                          {result.most_likely_score.away}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        xG: {result.predicted_home_goals?.toFixed(2)} — {result.predicted_away_goals?.toFixed(2)}
                      </p>
                    </div>
                  )}
                </div>

                {/* Winner + details */}
                <div>
                  <h3 className="font-display text-white mb-4">Résultat prédit</h3>
                  <div className="p-4 rounded-xl mb-4"
                    style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)' }}>
                    <p className="text-xs text-slate-400 font-mono mb-1">Vainqueur prédit</p>
                    <p className="font-display text-lg text-white font-bold">
                      {pred?.predicted_winner === 'home'
                        ? homeTeam?.name
                        : pred?.predicted_winner === 'away'
                        ? awayTeam?.name
                        : '⚖️ Match Nul'}
                    </p>
                  </div>

                  {/* Expected goals */}
                  {result.predicted_home_goals !== undefined && (
                    <div className="space-y-3">
                      <p className="text-xs text-slate-400 font-mono uppercase tracking-wide">
                        Expected Goals (xG)
                      </p>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-slate-400 truncate">{homeTeam?.short_name || 'DOM'}</span>
                        <div className="flex-1 h-2 rounded-full bg-pitch-700 mx-2">
                          <div className="h-full rounded-full bg-emerald-500"
                            style={{ width: `${Math.min((result.predicted_home_goals / 4) * 100, 100)}%` }} />
                        </div>
                        <span className="text-sm font-mono text-emerald-400 font-bold w-8 text-right">
                          {result.predicted_home_goals?.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-slate-400 truncate">{awayTeam?.short_name || 'EXT'}</span>
                        <div className="flex-1 h-2 rounded-full bg-pitch-700 mx-2">
                          <div className="h-full rounded-full bg-crimson-500"
                            style={{ width: `${Math.min((result.predicted_away_goals / 4) * 100, 100)}%` }} />
                        </div>
                        <span className="text-sm font-mono text-crimson-400 font-bold w-8 text-right">
                          {result.predicted_away_goals?.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Score matrix */}
              {result.poisson?.score_matrix && tab !== 'ml' && (
                <div className="mt-6 pt-6 border-t border-emerald-900/20">
                  <ScoreMatrix
                    matrix={result.poisson.score_matrix}
                    homeTeam={homeTeam?.name}
                    awayTeam={awayTeam?.name}
                  />
                </div>
              )}

              {/* ML Feature importance */}
              {tab === 'ml' && result.ml?.feature_importance && (
                <div className="mt-6 pt-6 border-t border-emerald-900/20">
                  <p className="text-xs text-slate-500 font-mono uppercase tracking-wide mb-4">
                    Importance des variables (Top 6)
                  </p>
                  <div className="space-y-2">
                    {Object.entries(result.ml.feature_importance)
                      .sort(([, a], [, b]) => b - a)
                      .slice(0, 6)
                      .map(([feat, imp]) => (
                        <div key={feat} className="flex items-center gap-3">
                          <span className="text-xs text-slate-400 w-40 truncate font-mono">{feat}</span>
                          <div className="flex-1 h-1.5 rounded-full bg-pitch-700">
                            <div className="h-full rounded-full bg-emerald-500"
                              style={{ width: `${Math.min(imp * 5 * 100, 100)}%` }} />
                          </div>
                          <span className="text-xs text-slate-500 font-mono w-10 text-right">
                            {(imp * 100).toFixed(1)}%
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </div>

            {/* Disclaimer */}
            <div className="flex items-start gap-3 p-4 rounded-xl"
              style={{ background: 'rgba(251,191,36,0.06)', border: '1px solid rgba(251,191,36,0.15)' }}>
              <AlertCircle size={16} className="text-gold-400 mt-0.5 flex-shrink-0" />
              <p className="text-xs text-slate-400">
                Les prédictions sont basées sur des données historiques et des modèles statistiques.
                Elles ne constituent pas des conseils de paris. Jouez responsablement.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
