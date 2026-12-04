import React, { useState } from 'react';
import { Eye, EyeOff, Lock, Mail, ShieldCheck, User } from 'lucide-react';
import { t } from '../i18n/translations.ts';
import { api, setAuthToken } from '../services/api.ts';
import type { LanguageCode, UserProfile } from '../shared/types.ts';

interface AuthScreenProps {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  onAuthenticated: (user: UserProfile) => void;
}

type AuthMode = 'login' | 'register' | 'forgot';

export const AuthScreen: React.FC<AuthScreenProps> = ({
  language,
  onLanguageChange,
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [startingBalance, setStartingBalance] = useState('10000');
  const [showPassword, setShowPassword] = useState(false);

  const [resetStep, setResetStep] = useState<'request' | 'confirm'>('request');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [previewCodeHint, setPreviewCodeHint] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);

    try {
      if (mode === 'login') {
        const res = await api.login({ email, password });
        setAuthToken(res.token);
        onAuthenticated(res.user);
      } else if (mode === 'register') {
        const balanceNum = Number(startingBalance);
        const res = await api.register({
          name,
          email,
          password,
          startingBalance: Number.isFinite(balanceNum) ? balanceNum : 10000,
          language,
        });
        setAuthToken(res.token);
        onAuthenticated(res.user);
      } else if (mode === 'forgot') {
        if (resetStep === 'request') {
          const res = await api.forgotPassword(email);
          setNotice(res.message);
          if (res.previewRecoveryCode) {
            setPreviewCodeHint(res.previewRecoveryCode);
          }
          setResetStep('confirm');
        } else {
          const res = await api.resetPassword({
            email,
            code: recoveryCode,
            newPassword,
          });
          setNotice(res.message);
          setMode('login');
          setResetStep('request');
          setPreviewCodeHint(null);
          setRecoveryCode('');
          setNewPassword('');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#070709] text-[#F5F2EA] flex flex-col justify-between px-4 py-6 sm:px-6">
      <div className="max-w-md w-full mx-auto flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#F3D882] to-[#A67C1E] flex items-center justify-center text-[#070709] font-bold text-sm tracking-tight">
            AS
          </div>
          <div>
            <div className="font-display font-semibold text-base tracking-tight text-[#F5F2EA] whitespace-nowrap">
              {t(language, 'appName')}
            </div>
            <div className="text-xs text-[#9CA3AF]">
              XAUUSD · BTCUSD · {t(language, 'demoMode')}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#111216] border border-[#D4AF37]/20">
          <button
            type="button"
            onClick={() => onLanguageChange('en')}
            className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              language === 'en' ? 'bg-[#D4AF37] text-[#070709]' : 'text-[#9CA3AF] hover:text-[#F5F2EA]'
            }`}
          >
            EN
          </button>
          <button
            type="button"
            onClick={() => onLanguageChange('om')}
            className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              language === 'om' ? 'bg-[#D4AF37] text-[#070709]' : 'text-[#9CA3AF] hover:text-[#F5F2EA]'
            }`}
          >
            OM
          </button>
        </div>
      </div>

      <div className="max-w-md w-full mx-auto my-8">
        <div className="bg-[#111216] border border-[#D4AF37]/25 rounded-2xl p-6 sm:p-8">
          <h1 className="font-display text-2xl font-semibold text-[#F5F2EA] tracking-tight text-balance">
            {mode === 'login'
              ? t(language, 'signIn')
              : mode === 'register'
                ? t(language, 'createAccount')
                : t(language, 'resetPassword')}
          </h1>
          <p className="mt-1.5 text-sm text-[#9CA3AF]">
            {language === 'om'
              ? 'Gabaa XAUUSD fi BTCUSD sirrii irratti shaakala daldala AI gaggeessi.'
              : 'Access live XAUUSD and BTCUSD market feeds with simulated demo execution and strict risk guards.'}
          </p>

          <div className="mt-5 grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#090A0D] border border-[#D4AF37]/15">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
                setNotice(null);
              }}
              className={`min-h-[44px] text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                mode === 'login' ? 'bg-[#D4AF37] text-[#070709]' : 'text-[#9CA3AF] hover:text-[#F5F2EA]'
              }`}
            >
              {t(language, 'signIn')}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
                setNotice(null);
              }}
              className={`min-h-[44px] text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                mode === 'register' ? 'bg-[#D4AF37] text-[#070709]' : 'text-[#9CA3AF] hover:text-[#F5F2EA]'
              }`}
            >
              {t(language, 'createAccount')}
            </button>
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-red-500/35 bg-red-950/35 px-3.5 py-2.5 text-sm text-red-300">
              {error}
            </div>
          )}

          {notice && (
            <div className="mt-4 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3.5 py-2.5 text-sm text-[#F3D882]">
              {notice}
              {previewCodeHint && (
                <div className="mt-1 font-mono text-xs text-[#F5F2EA]">
                  Code: <span className="font-semibold text-[#F3D882]">{previewCodeHint}</span>
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-[#D4AF37] mb-1.5">
                  {t(language, 'fullName')}
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Anwar Jira"
                    className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl bg-[#090A0D] border border-[#D4AF37]/20 text-sm text-[#F5F2EA] placeholder:text-[#6B7280] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#D4AF37] mb-1.5">
                {t(language, 'email')}
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="trader@example.com"
                  className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl bg-[#090A0D] border border-[#D4AF37]/20 text-sm text-[#F5F2EA] placeholder:text-[#6B7280] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            </div>

            {mode !== 'forgot' && (
              <div>
                <label className="block text-xs font-medium text-[#D4AF37] mb-1.5">
                  {t(language, 'password')}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full min-h-[46px] pl-10 pr-11 rounded-xl bg-[#090A0D] border border-[#D4AF37]/20 text-sm text-[#F5F2EA] placeholder:text-[#6B7280] focus:outline-none focus:border-[#D4AF37]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label="Toggle password visibility"
                    className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-[#9CA3AF] hover:text-[#F3D882]"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-[#D4AF37] mb-1.5">
                  {t(language, 'startingDemoBalance')}
                </label>
                <input
                  type="number"
                  min={500}
                  max={100000}
                  step={100}
                  value={startingBalance}
                  onChange={(e) => setStartingBalance(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#090A0D] border border-[#D4AF37]/20 font-mono text-sm text-[#F5F2EA] focus:outline-none focus:border-[#D4AF37]"
                />
                <p className="mt-1 text-xs text-[#9CA3AF]">
                  {language === 'om'
                    ? 'Maallaqni kun shaakala demo qofaaf oola ($500 – $100,000).'
                    : 'Virtual demo capital only ($500 – $100,000). Real funds require verified broker API.'}
                </p>
              </div>
            )}

            {mode === 'forgot' && resetStep === 'confirm' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-[#D4AF37] mb-1.5">
                    {t(language, 'recoveryCode')}
                  </label>
                  <input
                    type="text"
                    required
                    value={recoveryCode}
                    onChange={(e) => setRecoveryCode(e.target.value)}
                    placeholder="123456"
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#090A0D] border border-[#D4AF37]/20 font-mono text-sm text-[#F5F2EA] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#D4AF37] mb-1.5">
                    {t(language, 'newPassword')}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#090A0D] border border-[#D4AF37]/20 text-sm text-[#F5F2EA] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] rounded-xl bg-gradient-to-r from-[#E5C158] to-[#B8891E] text-[#070709] font-semibold text-sm hover:brightness-105 active:scale-[0.99] transition-all disabled:opacity-60"
            >
              {loading
                ? 'Please wait...'
                : mode === 'login'
                  ? t(language, 'signIn')
                  : mode === 'register'
                    ? t(language, 'createAccount')
                    : resetStep === 'request'
                      ? t(language, 'sendRecoveryCode')
                      : t(language, 'resetPassword')}
            </button>
          </form>

          <div className="mt-4 flex items-center justify-between text-xs">
            {mode === 'login' ? (
              <button
                type="button"
                onClick={() => {
                  setMode('forgot');
                  setResetStep('request');
                  setError(null);
                  setNotice(null);
                }}
                className="text-[#D4AF37] hover:underline py-2"
              >
                {t(language, 'forgotPassword')}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                  setNotice(null);
                }}
                className="text-[#D4AF37] hover:underline py-2"
              >
                {t(language, 'backToLogin')}
              </button>
            )}
            <span className="text-[#9CA3AF] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#D4AF37]" />
              Server-side scrypt auth
            </span>
          </div>
        </div>
      </div>

      <div className="max-w-md w-full mx-auto text-center text-xs text-[#6B7280]">
        Demo trading simulator uses live public market prices. Real trading stays disabled without verified server-side broker API credentials.
      </div>
    </div>
  );
};
