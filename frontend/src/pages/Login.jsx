import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Eye, EyeOff, Shield, Lock, Mail, KeyRound } from 'lucide-react';
import toast from 'react-hot-toast';
import useAuthStore from '../services/authStore';

export default function Login() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [totpToken, setTotpToken] = useState('');
  const [requires2FA, setRequires2FA] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const { login } = useAuthStore();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const result = await login(form.email, form.password, requires2FA ? totpToken : undefined);
      if (result.requires2FA) {
        setRequires2FA(true);
        toast('Entrez votre code 2FA', { icon: '🔐' });
      } else if (result.success) {
        toast.success('Connexion réussie!');
        navigate('/dashboard');
      }
    } catch (err) {
      const msg = err.response?.data?.error || 'Erreur de connexion';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen pitch-bg flex items-center justify-center p-4">
      {/* Background decoration */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full opacity-5"
          style={{ background: 'radial-gradient(circle, #10b981, transparent)' }} />
        <div className="absolute bottom-1/4 right-1/4 w-64 h-64 rounded-full opacity-5"
          style={{ background: 'radial-gradient(circle, #fbbf24, transparent)' }} />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md"
      >
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4"
            style={{ background: 'linear-gradient(135deg, #10b981, #059669)' }}>
            <Shield size={28} className="text-pitch-950" />
          </div>
          <h1 className="font-display text-3xl text-white">Botola Analytics</h1>
          <p className="text-slate-400 text-sm mt-1">Secure Football Intelligence Platform</p>
        </div>

        {/* Card */}
        <div className="glass-card rounded-2xl p-8">
          <h2 className="font-display text-xl text-white mb-6">
            {requires2FA ? 'Vérification 2FA' : 'Connexion'}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            {!requires2FA ? (
              <>
                <div>
                  <label className="text-xs text-slate-400 font-mono uppercase tracking-wide mb-1.5 block">
                    Email
                  </label>
                  <div className="relative">
                    <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                    <input
                      type="email"
                      value={form.email}
                      onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                      placeholder="admin@botola.ma"
                      className="w-full pl-9 pr-4 py-3 text-sm"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs text-slate-400 font-mono uppercase tracking-wide mb-1.5 block">
                    Mot de passe
                  </label>
                  <div className="relative">
                    <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                    <input
                      type={showPass ? 'text' : 'password'}
                      value={form.password}
                      onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                      placeholder="••••••••"
                      className="w-full pl-9 pr-10 py-3 text-sm"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass(!showPass)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                    >
                      {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div>
                <label className="text-xs text-slate-400 font-mono uppercase tracking-wide mb-1.5 block">
                  Code Authenticator
                </label>
                <div className="relative">
                  <KeyRound size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    value={totpToken}
                    onChange={e => setTotpToken(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="w-full pl-9 pr-4 py-3 text-sm font-mono tracking-[0.3em] text-center"
                    maxLength={6}
                    autoFocus
                  />
                </div>
                <p className="text-xs text-slate-500 mt-2 text-center">
                  Ouvrez votre application authenticator
                </p>
                <button
                  type="button"
                  onClick={() => setRequires2FA(false)}
                  className="text-xs text-emerald-400 hover:text-emerald-300 mt-2 block w-full text-center"
                >
                  ← Retour au login
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl font-semibold text-sm transition-all duration-200 relative overflow-hidden"
              style={{
                background: loading ? 'rgba(16,185,129,0.3)' : 'linear-gradient(135deg, #10b981, #059669)',
                color: '#020c06',
              }}
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <div className="w-4 h-4 border-2 border-pitch-950 border-t-transparent rounded-full animate-spin" />
                  Connexion...
                </span>
              ) : (
                requires2FA ? 'Vérifier le code' : 'Se connecter'
              )}
            </button>
          </form>

          <div className="mt-6 pt-6 border-t border-emerald-900/30 text-center">
            <p className="text-sm text-slate-400">
              Pas de compte?{' '}
              <Link to="/register" className="text-emerald-400 hover:text-emerald-300 font-medium">
                Créer un compte
              </Link>
            </p>
          </div>
        </div>

        {/* Security badge */}
        <div className="flex items-center justify-center gap-2 mt-4">
          <Shield size={12} className="text-emerald-500 opacity-60" />
          <p className="text-xs text-slate-500">
            Protégé par bcrypt · AES-256 · JWT · 2FA
          </p>
        </div>
      </motion.div>
    </div>
  );
}
