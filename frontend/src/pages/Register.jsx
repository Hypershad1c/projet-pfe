import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Eye, EyeOff, User, Mail, Lock, CheckCircle, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { authAPI } from '../services/api';

const PasswordRule = ({ met, text }) => (
  <div className="flex items-center gap-2 text-xs">
    {met
      ? <CheckCircle size={12} className="text-emerald-400" />
      : <XCircle size={12} className="text-slate-500" />}
    <span className={met ? 'text-emerald-400' : 'text-slate-500'}>{text}</span>
  </div>
);

export default function Register() {
  const [form, setForm] = useState({ username: '', email: '', password: '', confirm: '' });
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const p = form.password;
  const rules = {
    length: p.length >= 8,
    upper: /[A-Z]/.test(p),
    digit: /\d/.test(p),
    match: p === form.confirm && p.length > 0,
  };
  const passwordOk = Object.values(rules).every(Boolean);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!passwordOk) return toast.error('Vérifiez les règles du mot de passe');

    setLoading(true);
    try {
      await authAPI.register({ username: form.username, email: form.email, password: form.password });
      toast.success('Compte créé! Connectez-vous.');
      navigate('/login');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erreur lors de la création du compte');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen pitch-bg flex items-center justify-center p-4">
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/3 right-1/4 w-80 h-80 rounded-full opacity-5"
          style={{ background: 'radial-gradient(circle, #10b981, transparent)' }} />
      </div>

      <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="font-display text-3xl text-white">Créer un compte</h1>
          <p className="text-slate-400 text-sm mt-1">Rejoignez Botola Secure Analytics</p>
        </div>

        <div className="glass-card rounded-2xl p-8">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-xs text-slate-400 font-mono uppercase tracking-wide mb-1.5 block">Nom d'utilisateur</label>
              <div className="relative">
                <User size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input type="text" value={form.username}
                  onChange={e => setForm(f => ({ ...f, username: e.target.value }))}
                  placeholder="mon_pseudo" className="w-full pl-9 pr-4 py-3 text-sm" minLength={3} maxLength={30} required />
              </div>
            </div>

            <div>
              <label className="text-xs text-slate-400 font-mono uppercase tracking-wide mb-1.5 block">Email</label>
              <div className="relative">
                <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input type="email" value={form.email}
                  onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                  placeholder="moi@example.ma" className="w-full pl-9 pr-4 py-3 text-sm" required />
              </div>
            </div>

            <div>
              <label className="text-xs text-slate-400 font-mono uppercase tracking-wide mb-1.5 block">Mot de passe</label>
              <div className="relative">
                <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input type={showPass ? 'text' : 'password'} value={form.password}
                  onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                  placeholder="••••••••" className="w-full pl-9 pr-10 py-3 text-sm" required />
                <button type="button" onClick={() => setShowPass(!showPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500">
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>

              {form.password && (
                <div className="mt-2 p-3 rounded-lg space-y-1"
                  style={{ background: 'rgba(7,31,16,0.6)', border: '1px solid rgba(16,185,129,0.1)' }}>
                  <PasswordRule met={rules.length} text="Au moins 8 caractères" />
                  <PasswordRule met={rules.upper} text="Une lettre majuscule" />
                  <PasswordRule met={rules.digit} text="Un chiffre" />
                </div>
              )}
            </div>

            <div>
              <label className="text-xs text-slate-400 font-mono uppercase tracking-wide mb-1.5 block">Confirmer</label>
              <div className="relative">
                <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input type="password" value={form.confirm}
                  onChange={e => setForm(f => ({ ...f, confirm: e.target.value }))}
                  placeholder="••••••••" className="w-full pl-9 pr-4 py-3 text-sm" />
              </div>
              {form.confirm && (
                <div className="mt-1">
                  <PasswordRule met={rules.match} text="Les mots de passe correspondent" />
                </div>
              )}
            </div>

            <button type="submit" disabled={loading || !passwordOk}
              className="w-full py-3 rounded-xl font-semibold text-sm transition-all"
              style={{
                background: passwordOk ? 'linear-gradient(135deg, #10b981, #059669)' : 'rgba(16,185,129,0.2)',
                color: passwordOk ? '#020c06' : '#6b7280',
                cursor: passwordOk ? 'pointer' : 'not-allowed'
              }}>
              {loading ? 'Création...' : 'Créer le compte'}
            </button>
          </form>

          <div className="mt-6 pt-6 border-t border-emerald-900/30 text-center">
            <p className="text-sm text-slate-400">
              Déjà inscrit?{' '}
              <Link to="/login" className="text-emerald-400 hover:text-emerald-300 font-medium">Se connecter</Link>
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
