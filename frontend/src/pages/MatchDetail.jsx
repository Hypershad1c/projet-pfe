import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Zap, BarChart2 } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { fixturesAPI, predictionsAPI, teamsAPI } from '../services/api';
import toast from 'react-hot-toast';

const DEMO = {
  fixture: { id: 1, home_team: 'Wydad AC', away_team: 'Raja CA', home_goals: 2, away_goals: 1, match_date: '2025-01-15', status: 'finished', matchweek: 18, home_id: 1, away_id: 2 },
  predictions: []
};

function H2HBar({ homeWins, draws, awayWins, homeName, awayName }) {
  const total = homeWins + draws + awayWins || 1;
  return (
    <div>
      <div className="flex justify-between text-xs text-slate-400 font-mono mb-2">
        <span>{homeName?.split(' ')[0]}</span>
        <span className="text-slate-500">Head to Head</span>
        <span>{awayName?.split(' ')[0]}</span>
      </div>
      <div className="flex h-3 rounded-full overflow-hidden">
        <div className="transition-all" style={{ width: `${(homeWins / total) * 100}%`, background: '#10b981' }} />
        <div className="transition-all" style={{ width: `${(draws / total) * 100}%`, background: '#fbbf24' }} />
        <div className="transition-all" style={{ width: `${(awayWins / total) * 100}%`, background: '#ef4444' }} />
      </div>
      <div className="flex justify-between text-sm font-mono mt-2">
        <span className="text-emerald-400 font-bold">{homeWins}V</span>
        <span className="text-gold-400">{draws}N</span>
        <span className="text-crimson-400 font-bold">{awayWins}V</span>
      </div>
    </div>
  );
}

export default function MatchDetail() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [prediction, setPrediction] = useState(null);
  const [predicting, setPredicting] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fixturesAPI.getOne(id)
      .then(r => setData(r.data))
      .catch(() => setData(DEMO))
      .finally(() => setLoading(false));
  }, [id]);

  const handlePredict = async () => {
    if (!data?.fixture) return;
    setPredicting(true);
    try {
      const { data: pred } = await predictionsAPI.predict({
        home_team_id: data.fixture.home_id,
        away_team_id: data.fixture.away_id,
        fixture_id: parseInt(id),
      });
      setPrediction(pred);
      toast.success('Prédiction générée!');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erreur de prédiction');
    } finally {
      setPredicting(false);
    }
  };

  if (loading) return <div className="h-96 skeleton rounded-2xl animate-pulse" />;

  const { fixture } = data || DEMO;
  const pred = prediction?.ensemble;

  const h2hData = [
    { name: fixture.home_team?.split(' ')[0], value: 5, fill: '#10b981' },
    { name: 'Nuls', value: 3, fill: '#fbbf24' },
    { name: fixture.away_team?.split(' ')[0], value: 4, fill: '#ef4444' },
  ];

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <Link to="/matches" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-emerald-400 transition-colors">
        <ArrowLeft size={16} /> Retour aux matchs
      </Link>

      {/* Match header */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
        className="glass-card rounded-2xl p-8 text-center relative overflow-hidden">
        <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at center, rgba(16,185,129,0.05) 0%, transparent 70%)' }} />

        <p className="text-xs text-slate-500 font-mono uppercase tracking-widest mb-6">
          Journée {fixture.matchweek} · {fixture.match_date?.substring(0, 10)}
          {fixture.status === 'finished' && <span className="ml-2 text-emerald-500">● Terminé</span>}
          {fixture.status === 'scheduled' && <span className="ml-2 text-gold-400">● À venir</span>}
        </p>

        <div className="flex items-center justify-center gap-8">
          <div className="flex-1 text-right">
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-xl font-bold ml-auto mb-3"
              style={{ background: 'linear-gradient(135deg,#10b981,#059669)', color: '#020c06' }}>
              {fixture.home_short || fixture.home_team?.slice(0, 3)}
            </div>
            <p className="font-display text-xl text-white">{fixture.home_team}</p>
            <p className="text-xs text-slate-500 mt-1">Domicile</p>
          </div>

          <div className="px-6">
            {fixture.status === 'finished' ? (
              <div>
                <div className="flex items-center gap-3">
                  <span className="font-display text-5xl font-black text-white">{fixture.home_goals}</span>
                  <span className="text-slate-500 text-2xl font-mono">-</span>
                  <span className="font-display text-5xl font-black text-white">{fixture.away_goals}</span>
                </div>
                <p className="text-xs text-slate-500 font-mono mt-2 text-center">Score final</p>
              </div>
            ) : (
              <div className="text-center">
                <p className="font-display text-3xl text-slate-500">VS</p>
                <p className="text-xs text-gold-400 font-mono mt-1">À venir</p>
              </div>
            )}
          </div>

          <div className="flex-1 text-left">
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-xl font-bold mr-auto mb-3"
              style={{ background: 'rgba(16,185,129,0.1)', color: '#94a3b8', border: '1px solid rgba(16,185,129,0.2)' }}>
              {fixture.away_short || fixture.away_team?.slice(0, 3)}
            </div>
            <p className="font-display text-xl text-white">{fixture.away_team}</p>
            <p className="text-xs text-slate-500 mt-1">Extérieur</p>
          </div>
        </div>

        {/* Predict button */}
        <button onClick={handlePredict} disabled={predicting}
          className="mt-8 inline-flex items-center gap-2 px-8 py-3 rounded-xl font-semibold transition-all"
          style={{ background: 'linear-gradient(135deg, #10b981, #059669)', color: '#020c06' }}>
          {predicting ? (
            <><div className="w-4 h-4 border-2 border-pitch-950 border-t-transparent rounded-full animate-spin" />Analyse...</>
          ) : (
            <><Zap size={18} />Générer une prédiction IA</>
          )}
        </button>
      </motion.div>

      {/* Prediction result */}
      {pred && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
          className="glass-card rounded-2xl p-6">
          <h3 className="font-display text-white mb-5 flex items-center gap-2">
            <BarChart2 size={18} className="text-emerald-400" /> Analyse Prédictive
          </h3>
          <div className="grid grid-cols-3 gap-4">
            {[
              { label: fixture.home_team, prob: pred.home_win_prob, color: '#10b981', winner: pred.predicted_winner === 'home' },
              { label: 'Match Nul', prob: pred.draw_prob, color: '#fbbf24', winner: pred.predicted_winner === 'draw' },
              { label: fixture.away_team, prob: pred.away_win_prob, color: '#ef4444', winner: pred.predicted_winner === 'away' },
            ].map(({ label, prob, color, winner }) => (
              <div key={label} className={`p-4 rounded-xl text-center transition-all ${winner ? 'ring-1' : ''}`}
                style={{
                  background: `${color}0d`,
                  border: `1px solid ${color}${winner ? '40' : '20'}`,
                  ...(winner && { ringColor: color })
                }}>
                {winner && <p className="text-xs font-mono mb-2" style={{ color }}>👑 Prédit</p>}
                <p className="font-display text-3xl font-black" style={{ color }}>
                  {Math.round((prob || 0) * 100)}%
                </p>
                <p className="text-xs text-slate-400 mt-1 truncate">{label}</p>
                <div className="mt-2 h-1.5 rounded-full bg-pitch-700">
                  <motion.div initial={{ width: 0 }} animate={{ width: `${(prob || 0) * 100}%` }}
                    transition={{ delay: 0.3, duration: 0.8 }}
                    className="h-full rounded-full" style={{ background: color }} />
                </div>
              </div>
            ))}
          </div>
          {prediction?.most_likely_score && (
            <div className="mt-4 p-4 rounded-xl text-center"
              style={{ background: 'rgba(16,185,129,0.05)', border: '1px solid rgba(16,185,129,0.1)' }}>
              <p className="text-xs text-slate-500 font-mono mb-1">Score le plus probable</p>
              <p className="font-display text-2xl font-black text-white">
                {prediction.most_likely_score.home} - {prediction.most_likely_score.away}
              </p>
              <p className="text-xs text-slate-400 mt-1">
                xG: {prediction.predicted_home_goals?.toFixed(2)} — {prediction.predicted_away_goals?.toFixed(2)}
              </p>
            </div>
          )}
        </motion.div>
      )}

      {/* H2H */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
        className="glass-card rounded-2xl p-6">
        <h3 className="font-display text-white mb-5">Historique des confrontations</h3>
        <H2HBar homeWins={5} draws={3} awayWins={4} homeName={fixture.home_team} awayName={fixture.away_team} />
        <div className="mt-6">
          <ResponsiveContainer width="100%" height={120}>
            <BarChart data={h2hData} layout="vertical">
              <XAxis type="number" hide />
              <YAxis dataKey="name" type="category" tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={false} tickLine={false} width={60} />
              <Tooltip contentStyle={{ background: '#041209', border: '1px solid rgba(16,185,129,0.2)', borderRadius: 8 }} cursor={false} />
              <Bar dataKey="value" radius={[0, 6, 6, 0]}>
                {h2hData.map((entry, index) => <Cell key={index} fill={entry.fill} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </motion.div>
    </div>
  );
}
