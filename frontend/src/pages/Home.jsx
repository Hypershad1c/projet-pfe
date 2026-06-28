import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Shield, TrendingUp, BarChart2, Zap, Lock, Globe, ChevronRight, Star } from 'lucide-react';

// ═══════════════════════════════════════════════════════════
// HOME LANDING PAGE
// ═══════════════════════════════════════════════════════════

const FEATURES = [
  { icon: TrendingUp, title: 'Prédictions IA', desc: 'Modèle hybride Poisson + Random Forest avec scoring de confiance', color: '#10b981' },
  { icon: BarChart2, title: 'Analyses avancées', desc: 'xG, H2H, forme, statistiques domicile/extérieur pour chaque équipe', color: '#fbbf24' },
  { icon: Shield, title: 'Sécurité maximale', desc: 'bcrypt · AES-256 · JWT · 2FA · Protection brute-force', color: '#3b82f6' },
  { icon: Globe, title: 'Botola Pro Live', desc: 'Données temps réel des 16 équipes de la ligue marocaine', color: '#8b5cf6' },
  { icon: Zap, title: 'Moteur hybride', desc: 'Combinaison de modèles Poisson et ML pour une précision optimale', color: '#ef4444' },
  { icon: Lock, title: 'Données protégées', desc: 'Chiffrement bout en bout · Audit logs · Rate limiting API', color: '#f97316' },
];

const TEAMS = ['Wydad AC', 'Raja CA', 'AS FAR', 'RS Berkane', 'Maghreb Fes', 'FUS Rabat', 'Ittihad Tanger', 'Hassania Agadir'];

export function Home() {
  return (
    <div className="min-h-screen pitch-bg">
      {/* Navbar */}
      <nav className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-8 py-4"
        style={{ background: 'rgba(2,12,6,0.8)', backdropFilter: 'blur(12px)', borderBottom: '1px solid rgba(16,185,129,0.1)' }}>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg, #10b981, #059669)' }}>
            <span className="font-display text-xs font-black text-pitch-950">BSA</span>
          </div>
          <span className="font-display text-white">Botola Secure Analytics</span>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/login" className="px-4 py-2 rounded-xl text-sm text-slate-300 hover:text-emerald-400 transition-colors">
            Connexion
          </Link>
          <Link to="/register"
            className="px-4 py-2 rounded-xl text-sm font-semibold transition-all"
            style={{ background: 'linear-gradient(135deg, #10b981, #059669)', color: '#020c06' }}>
            Commencer
          </Link>
        </div>
      </nav>

      {/* Hero */}
      <section className="pt-32 pb-20 px-8 text-center relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-20 left-1/4 w-96 h-96 rounded-full opacity-10"
            style={{ background: 'radial-gradient(circle, #10b981, transparent)', filter: 'blur(60px)' }} />
          <div className="absolute top-40 right-1/4 w-64 h-64 rounded-full opacity-8"
            style={{ background: 'radial-gradient(circle, #fbbf24, transparent)', filter: 'blur(40px)' }} />
        </div>

        <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} className="relative max-w-4xl mx-auto">
          <span className="inline-block px-4 py-2 rounded-full text-xs font-mono mb-6"
            style={{ background: 'rgba(16,185,129,0.1)', color: '#10b981', border: '1px solid rgba(16,185,129,0.25)' }}>
            ⚽ Botola Pro 2025-26 · Intelligence Artificielle
          </span>

          <h1 className="font-display text-5xl lg:text-7xl text-white leading-tight mb-6">
            Prédisez le football<br />
            <span style={{ background: 'linear-gradient(135deg, #10b981, #34d399)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              avec l'IA
            </span>
          </h1>

          <p className="text-xl text-slate-400 max-w-2xl mx-auto mb-10 leading-relaxed">
            Plateforme d'analyse football sécurisée dédiée à la Botola Pro marocaine.
            Prédictions ML, statistiques avancées et cybersécurité enterprise.
          </p>

          <div className="flex items-center justify-center gap-4">
            <Link to="/register"
              className="flex items-center gap-2 px-8 py-4 rounded-2xl font-display text-lg font-bold transition-all hover:scale-105"
              style={{ background: 'linear-gradient(135deg, #10b981, #059669)', color: '#020c06' }}>
              <Zap size={20} /> Accès gratuit
            </Link>
            <Link to="/login"
              className="flex items-center gap-2 px-8 py-4 rounded-2xl font-semibold text-sm transition-all"
              style={{ background: 'rgba(16,185,129,0.1)', color: '#e2e8f0', border: '1px solid rgba(16,185,129,0.2)' }}>
              Se connecter <ChevronRight size={16} />
            </Link>
          </div>
        </motion.div>

        {/* Stats row */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
          className="flex flex-wrap justify-center gap-8 mt-16">
          {[
            { value: '16', label: 'Équipes' },
            { value: '~65%', label: 'Précision' },
            { value: '5+', label: 'Modèles ML' },
            { value: 'AES-256', label: 'Chiffrement' },
          ].map(({ value, label }) => (
            <div key={label} className="text-center">
              <p className="font-display text-3xl text-emerald-400 font-black">{value}</p>
              <p className="text-sm text-slate-500 mt-1">{label}</p>
            </div>
          ))}
        </motion.div>
      </section>

      {/* Teams ribbon */}
      <div className="py-4 overflow-hidden"
        style={{ background: 'rgba(7,31,16,0.6)', borderTop: '1px solid rgba(16,185,129,0.1)', borderBottom: '1px solid rgba(16,185,129,0.1)' }}>
        <div className="flex gap-8 animate-[slideLeft_20s_linear_infinite]">
          {[...TEAMS, ...TEAMS].map((t, i) => (
            <span key={i} className="text-sm font-mono text-slate-500 flex-shrink-0 flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />{t}
            </span>
          ))}
        </div>
      </div>

      {/* Features */}
      <section className="py-20 px-8 max-w-6xl mx-auto">
        <motion.div initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }}
          className="text-center mb-12">
          <h2 className="font-display text-4xl text-white mb-4">Tout ce dont vous avez besoin</h2>
          <p className="text-slate-400 text-lg">Analytics professionnels + Sécurité enterprise</p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map(({ icon: Icon, title, desc, color }, i) => (
            <motion.div key={title}
              initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }} transition={{ delay: i * 0.08 }}
              className="glass-card rounded-2xl p-6 hover:scale-[1.02] transition-all"
              style={{ border: `1px solid ${color}20` }}>
              <div className="p-3 rounded-xl w-fit mb-4" style={{ background: `${color}15` }}>
                <Icon size={22} style={{ color }} />
              </div>
              <h3 className="font-display text-white text-lg mb-2">{title}</h3>
              <p className="text-slate-400 text-sm leading-relaxed">{desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 px-8 text-center">
        <motion.div initial={{ opacity: 0, scale: 0.95 }} whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          className="max-w-2xl mx-auto p-12 rounded-3xl relative overflow-hidden"
          style={{ background: 'linear-gradient(135deg, rgba(16,185,129,0.15), rgba(5,150,105,0.1))', border: '1px solid rgba(16,185,129,0.25)' }}>
          <div className="absolute inset-0 opacity-30"
            style={{ background: 'radial-gradient(circle at center, #10b981, transparent)' }} />
          <div className="relative">
            <Star className="w-10 h-10 text-gold-400 mx-auto mb-4" />
            <h2 className="font-display text-3xl text-white mb-4">Commencez maintenant</h2>
            <p className="text-slate-400 mb-8">Accès complet · Inscription gratuite · Aucune carte requise</p>
            <Link to="/register"
              className="inline-flex items-center gap-2 px-8 py-4 rounded-2xl font-display text-lg font-bold transition-all hover:scale-105"
              style={{ background: 'linear-gradient(135deg, #10b981, #059669)', color: '#020c06' }}>
              Créer un compte <ChevronRight size={20} />
            </Link>
          </div>
        </motion.div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-8 border-t border-emerald-900/20 text-center">
        <p className="text-slate-600 text-sm font-mono">
          Botola Secure Analytics · 2025-26 · Built by hypershad1c
        </p>
      </footer>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// NOT FOUND PAGE
// ═══════════════════════════════════════════════════════════

export function NotFound() {
  return (
    <div className="min-h-screen pitch-bg flex items-center justify-center">
      <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}
        className="text-center max-w-md px-8">
        <div className="font-display text-[120px] text-emerald-900 font-black leading-none mb-4">
          404
        </div>
        <h1 className="font-display text-2xl text-white mb-4">Page introuvable</h1>
        <p className="text-slate-400 mb-8">Cette page n'existe pas ou a été déplacée.</p>
        <Link to="/"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-semibold text-sm transition-all"
          style={{ background: 'linear-gradient(135deg, #10b981, #059669)', color: '#020c06' }}>
          <ChevronRight size={16} className="rotate-180" /> Retour à l'accueil
        </Link>
      </motion.div>
    </div>
  );
}

export default Home;
