import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { User, Shield, Key, QrCode, CheckCircle, AlertTriangle } from 'lucide-react';
import QRCode from 'qrcode.react';
import toast from 'react-hot-toast';
import { authAPI } from '../services/api';
import useAuthStore from '../services/authStore';

export default function Profile() {
  const { user, updateUser } = useAuthStore();
  const [qrUri, setQrUri] = useState('');
  const [totpInput, setTotpInput] = useState('');
  const [step, setStep] = useState('idle'); // idle | qr | confirm | done
  const [disablePass, setDisablePass] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSetup2FA = async () => {
    setLoading(true);
    try {
      const { data } = await authAPI.setup2FA();
      setQrUri(data.qr_uri);
      setStep('qr');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erreur setup 2FA');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm2FA = async () => {
    if (totpInput.length !== 6) return toast.error('Code à 6 chiffres requis');
    setLoading(true);
    try {
      await authAPI.confirm2FA(totpInput);
      toast.success('2FA activé avec succès! 🔐');
      setStep('done');
      updateUser({ two_fa_enabled: true });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Code incorrect');
    } finally {
      setLoading(false);
    }
  };

  const handleDisable2FA = async () => {
    if (!disablePass) return toast.error('Mot de passe requis');
    setLoading(true);
    try {
      await authAPI.disable2FA(disablePass);
      toast.success('2FA désactivé');
      setStep('idle');
      setDisablePass('');
      updateUser({ two_fa_enabled: false });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Mot de passe incorrect');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div>
        <h1 className="font-display text-2xl text-white flex items-center gap-3">
          <User className="text-emerald-400" size={24} /> Mon Profil
        </h1>
        <p className="text-slate-400 text-sm mt-1">Paramètres du compte et sécurité</p>
      </div>

      {/* User info */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
        className="glass-card rounded-2xl p-6">
        <div className="flex items-center gap-4 mb-6">
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-2xl font-bold"
            style={{ background: 'linear-gradient(135deg, #10b981, #059669)', color: '#020c06' }}>
            {user?.username?.[0]?.toUpperCase()}
          </div>
          <div>
            <h2 className="font-display text-xl text-white">{user?.username}</h2>
            <p className="text-slate-400 text-sm">{user?.email}</p>
            <span className="inline-block mt-1 px-2 py-0.5 rounded text-xs font-mono"
              style={{
                background: user?.role === 'admin' ? 'rgba(251,191,36,0.15)' : 'rgba(16,185,129,0.1)',
                color: user?.role === 'admin' ? '#fbbf24' : '#34d399'
              }}>
              {user?.role}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          {[
            { label: 'Nom d\'utilisateur', value: user?.username },
            { label: 'Email', value: user?.email },
            { label: 'Rôle', value: user?.role },
            { label: 'Dernière connexion', value: user?.last_login?.substring(0, 10) || 'Première fois' },
          ].map(({ label, value }) => (
            <div key={label} className="p-3 rounded-xl"
              style={{ background: 'rgba(7,31,16,0.4)', border: '1px solid rgba(16,185,129,0.08)' }}>
              <p className="text-xs text-slate-500 font-mono mb-1">{label}</p>
              <p className="text-sm text-white font-medium">{value}</p>
            </div>
          ))}
        </div>
      </motion.div>

      {/* 2FA Section */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}
        className="glass-card rounded-2xl p-6">
        <div className="flex items-center gap-3 mb-5">
          <div className="p-2 rounded-lg" style={{ background: 'rgba(16,185,129,0.15)' }}>
            <Shield size={18} className="text-emerald-400" />
          </div>
          <div>
            <h3 className="font-display text-white">Double Authentification (2FA)</h3>
            <p className="text-xs text-slate-400">TOTP via Google Authenticator / Authy</p>
          </div>
          {user?.two_fa_enabled
            ? <span className="ml-auto px-3 py-1 rounded-full text-xs font-mono font-bold"
                style={{ background: 'rgba(16,185,129,0.15)', color: '#34d399', border: '1px solid rgba(16,185,129,0.3)' }}>
                ✓ Activé
              </span>
            : <span className="ml-auto px-3 py-1 rounded-full text-xs font-mono font-bold"
                style={{ background: 'rgba(239,68,68,0.15)', color: '#f87171', border: '1px solid rgba(239,68,68,0.3)' }}>
                ✗ Désactivé
              </span>
          }
        </div>

        {/* Enable flow */}
        {!user?.two_fa_enabled && step === 'idle' && (
          <div>
            <p className="text-sm text-slate-400 mb-4">
              Protégez votre compte avec une couche de sécurité supplémentaire. Chaque connexion nécessitera un code unique généré par votre application d'authentification.
            </p>
            <button onClick={handleSetup2FA} disabled={loading}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all"
              style={{ background: 'linear-gradient(135deg, #10b981, #059669)', color: '#020c06' }}>
              <QrCode size={16} />
              {loading ? 'Génération...' : 'Configurer le 2FA'}
            </button>
          </div>
        )}

        {step === 'qr' && qrUri && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
            <p className="text-sm text-slate-300">
              <strong className="text-white">Étape 1:</strong> Scannez ce QR code avec Google Authenticator, Authy ou une application TOTP compatible.
            </p>
            <div className="flex justify-center">
              <div className="p-4 rounded-2xl bg-white inline-block">
                <QRCode value={qrUri} size={180} />
              </div>
            </div>
            <div>
              <p className="text-sm text-slate-300 mb-3">
                <strong className="text-white">Étape 2:</strong> Entrez le code à 6 chiffres affiché dans votre application:
              </p>
              <div className="flex gap-3">
                <input
                  type="text"
                  value={totpInput}
                  onChange={e => setTotpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="flex-1 py-3 px-4 text-center font-mono text-xl tracking-[0.4em]"
                  maxLength={6}
                  autoFocus
                />
                <button onClick={handleConfirm2FA} disabled={loading || totpInput.length !== 6}
                  className="px-5 py-3 rounded-xl font-semibold text-sm transition-all"
                  style={{
                    background: totpInput.length === 6 ? 'linear-gradient(135deg, #10b981, #059669)' : 'rgba(16,185,129,0.2)',
                    color: totpInput.length === 6 ? '#020c06' : '#6b7280'
                  }}>
                  {loading ? '...' : 'Confirmer'}
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {(step === 'done' || user?.two_fa_enabled) && (
          <div className="space-y-4">
            {step === 'done' && (
              <div className="flex items-center gap-3 p-4 rounded-xl"
                style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)' }}>
                <CheckCircle size={20} className="text-emerald-400" />
                <p className="text-sm text-emerald-300">2FA activé avec succès! Votre compte est maintenant protégé.</p>
              </div>
            )}

            <div className="pt-2 border-t border-emerald-900/20">
              <p className="text-xs text-slate-500 mb-3">Zone de danger — Désactiver le 2FA</p>
              <div className="flex gap-3">
                <input
                  type="password"
                  value={disablePass}
                  onChange={e => setDisablePass(e.target.value)}
                  placeholder="Confirmer votre mot de passe"
                  className="flex-1 py-2.5 px-4 text-sm"
                />
                <button onClick={handleDisable2FA} disabled={loading}
                  className="px-4 py-2.5 rounded-xl text-sm font-medium transition-all"
                  style={{ background: 'rgba(239,68,68,0.12)', color: '#f87171', border: '1px solid rgba(239,68,68,0.2)' }}>
                  Désactiver
                </button>
              </div>
            </div>
          </div>
        )}
      </motion.div>

      {/* Security info */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}
        className="glass-card rounded-2xl p-6">
        <div className="flex items-center gap-3 mb-4">
          <Key size={18} className="text-gold-400" />
          <h3 className="font-display text-white">Informations de sécurité</h3>
        </div>
        <div className="space-y-2 text-sm text-slate-400">
          {[
            { icon: '🔐', text: 'Mot de passe haché avec bcrypt (12 rounds)' },
            { icon: '🔒', text: 'Secrets 2FA chiffrés avec AES-256-GCM' },
            { icon: '🛡️', text: 'Sessions sécurisées par JWT (expiration 1h)' },
            { icon: '🚫', text: 'Blocage automatique après 5 tentatives échouées' },
            { icon: '📊', text: 'Toutes les connexions sont journalisées' },
          ].map(({ icon, text }) => (
            <div key={text} className="flex items-center gap-2">
              <span>{icon}</span>
              <span>{text}</span>
            </div>
          ))}
        </div>
      </motion.div>
    </div>
  );
}
