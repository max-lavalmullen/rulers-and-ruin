// ============================================================================
// Mandatory Storybook Authentication Gate Screen
// Blocks gameplay & nation selection over the live 3D map until signed in
// ============================================================================

import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Compass,
  Globe2,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Shield,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import {
  getAppEnv,
  getDevRestrictionMessage,
  isUserAllowedInCurrentEnv,
} from '../cloud';
import { useGameStore } from '../store/gameStore';

const GoogleLogo: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      fill="#EA4335"
      d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.8-5.4 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.3 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"
    />
    <path
      fill="#34A853"
      d="M3.5 7.4l3.2 2.3C7.6 7.9 9.6 6.6 12 6.6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.3 14.6 2.4 12 2.4 8.2 2.4 4.9 4.5 3.5 7.4z"
    />
    <path
      fill="#FBBC05"
      d="M12 21.6c2.5 0 4.7-.8 6.2-2.3l-2.9-2.4c-.8.5-1.9.9-3.3.9-2.5 0-4.6-1.7-5.4-4l-3.2 2.5c1.5 3.1 4.8 5.3 8.6 5.3z"
    />
    <path
      fill="#4285F4"
      d="M21.2 12.2c0-.6-.1-1.1-.2-1.6H12v3.9h5.4c-.3 1.2-1 2.2-2.1 2.9l2.9 2.4c1.7-1.6 3-4.1 3-7.6z"
    />
  </svg>
);

const AppleLogo: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M16.365 12.695c-.022-2.208 1.805-3.274 1.888-3.326-1.033-1.509-2.636-1.714-3.204-1.737-1.351-.138-2.658.807-3.347.807-.701 0-1.763-.79-2.905-.768-1.484.022-2.863.872-3.623 2.202-1.558 2.7-.396 6.688 1.1 8.875.736 1.072 1.608 2.27 2.753 2.226 1.111-.044 1.53-.711 2.874-.711 1.333 0 1.717.711 2.885.689 1.198-.022 1.954-1.084 2.677-2.161.855-1.24 1.202-2.456 1.221-2.519-.027-.012-2.297-.882-2.319-3.577zM14.17 6.135c.604-.744 1.015-1.765.902-2.795-.874.036-1.95.59-2.573 1.32-.552.641-1.044 1.694-.916 2.695.978.075 1.981-.486 2.587-1.22z" />
  </svg>
);

export const AuthGateScreen: React.FC = () => {
  const cloudUser = useGameStore((s) => s.cloudUser);
  const cloudSecurity = useGameStore((s) => s.cloudSecurity);
  const cloudBusy = useGameStore((s) => s.cloudBusy);
  const cloudError = useGameStore((s) => s.cloudError);
  const cloudNotice = useGameStore((s) => s.cloudNotice);
  const clearCloudMessages = useGameStore((s) => s.clearCloudMessages);
  const signUpWithEmail = useGameStore((s) => s.signUpWithEmail);
  const signInWithEmail = useGameStore((s) => s.signInWithEmail);
  const signInWithGoogle = useGameStore((s) => s.signInWithGoogle);
  const signInWithApple = useGameStore((s) => s.signInWithApple);
  const sendPasswordReset = useGameStore((s) => s.sendPasswordReset);
  const signOutCloud = useGameStore((s) => s.signOutCloud);

  const isDevEnv = getAppEnv() === 'dev';
  const isBlockedInDev = Boolean(cloudUser) && !isUserAllowedInCurrentEnv(cloudUser);

  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !password) return;
    if (mode === 'signup') {
      await signUpWithEmail(trimmed, password, displayName.trim() || undefined);
    } else {
      await signInWithEmail(trimmed, password);
    }
  };

  return (
    <div
      data-testid="auth-gate-screen"
      className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#23180f]/35 p-4 backdrop-blur-[2px]"
    >
      <div className="parchment-panel animate-cozy-pop flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden">
        {/* Gold Storybook Crest Header */}
        <div className="ribbon-header flex items-center justify-between gap-3 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="animate-cozy-float flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 border-[#4a3525] bg-[#fff8e7] shadow-sm">
              <Compass className="h-6 w-6 text-[#b57b1d]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-2xl font-bold leading-none text-[#3d2410]">
                  Rulers &amp; Ruin
                </h1>
                <span className="rounded-full border border-[#4a3525] bg-[#fff8e7] px-2 py-0.5 font-display text-[10px] font-bold text-[#4a3525]">
                  1337–2500+
                </span>
                {isDevEnv && (
                  <span className="rounded-full border border-[#9c3228] bg-[#d95d52] px-2 py-0.5 font-display text-[10px] font-extrabold uppercase text-white">
                    DEV
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[11px] font-bold text-[#5a391a]">
                Global Earth · 7 Eras · Solaris Space · Multiplayer
              </p>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-3 overflow-y-auto p-5 text-xs">
          {isBlockedInDev && cloudUser ? (
            <div className="parchment-card space-y-3 border-2 border-[#cc4b41] bg-[#fdebe8] p-4 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#9c3228] bg-white text-[#cc4b41]">
                <Lock className="h-6 w-6" />
              </div>
              <div className="font-display text-base font-bold text-[#9c3228]">
                Private Dev Environment
              </div>
              <p className="text-xs leading-relaxed font-semibold text-[#5e4430]">
                {getDevRestrictionMessage()}
              </p>
              <div className="rounded-xl border border-[#e3cfa6] bg-white px-3 py-2 text-[11px] font-bold text-[#4a3525]">
                Signed in as: {cloudUser.email || cloudUser.displayName || cloudUser.uid}
              </div>
              <button
                type="button"
                disabled={cloudBusy}
                onClick={() => void signOutCloud()}
                className="storybook-btn storybook-btn-coral mx-auto px-5 py-2 text-xs"
              >
                <LogOut className="h-4 w-4" />
                Sign Out &amp; Switch Account
              </button>
            </div>
          ) : (
            <>
              {/* Welcome Banner & Feature Pills */}
              <div className="parchment-card space-y-2 bg-[#fffdf5] p-3">
                <div className="font-display text-sm font-bold text-[#4a3525]">
                  {isDevEnv
                    ? 'Private Dev Environment — Authorized Sign In'
                    : 'Sign In to Enter the Storybook World'}
                </div>
            <p className="text-[11px] leading-relaxed font-semibold text-[#5e4430]">
              Your Sovereign Account syncs 6-continent campaigns, Achievements, and live
              Multiplayer rooms securely via Firebase Auth &amp; Google Cloud.
            </p>
            <div className="flex flex-wrap gap-1.5 pt-0.5 text-[10px] font-extrabold text-[#4a3525]">
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#f4e4c1] px-2 py-0.5">
                <Globe2 className="h-3 w-3 text-[#3c8753]" /> 6 Continents &amp; 7 Start Dates
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#f4e4c1] px-2 py-0.5">
                <Sparkles className="h-3 w-3 text-[#7c5be8]" /> Space &amp; Singularity
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#f4e4c1] px-2 py-0.5">
                <Trophy className="h-3 w-3 text-[#d98a38]" /> 24 Achievements
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#f4e4c1] px-2 py-0.5">
                <Users className="h-3 w-3 text-[#2c668a]" /> Online Rooms
              </span>
            </div>
          </div>

          {/* Errors & Notices */}
          {cloudError && (
            <div className="flex items-start justify-between gap-2 rounded-xl border-2 border-[#cc4b41] bg-[#fdebe8] px-3 py-2 font-bold text-[#9c3228]">
              <span className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{cloudError}</span>
              </span>
              <button
                type="button"
                onClick={clearCloudMessages}
                className="rounded border border-[#cc4b41] bg-white p-0.5"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}
          {cloudNotice && (
            <div className="flex items-start justify-between gap-2 rounded-xl border-2 border-[#4f9e66] bg-[#eaf8ee] px-3 py-2 font-bold text-[#28633a]">
              <span className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{cloudNotice}</span>
              </span>
              <button
                type="button"
                onClick={clearCloudMessages}
                className="rounded border border-[#4f9e66] bg-white p-0.5"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}

          {/* One-Click OAuth: Google (Gmail) & Apple */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              disabled={cloudBusy}
              onClick={() => void signInWithGoogle()}
              className="storybook-btn w-full py-2.5 text-xs"
            >
              <GoogleLogo className="h-4 w-4" />
              Continue with Google
            </button>
            <button
              type="button"
              disabled={cloudBusy}
              onClick={() => void signInWithApple()}
              className="storybook-btn w-full py-2.5 text-xs"
              style={{
                background: 'linear-gradient(180deg, #42342b 0%, #261d17 100%)',
                color: '#fffdf5',
              }}
            >
              <AppleLogo className="h-4 w-4" />
              Continue with Apple
            </button>
          </div>

          <div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-wider text-[#8c6747]">
            <div className="h-[1.5px] flex-1 bg-[#e3cfa6]" />
            <span>Or with Email &amp; Password</span>
            <div className="h-[1.5px] flex-1 bg-[#e3cfa6]" />
          </div>

          {/* Email / Password Form */}
          <form onSubmit={handleSubmit} className="parchment-card space-y-2.5 p-3.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-display text-sm font-bold text-[#4a3525]">
                <Mail className="h-4 w-4 text-[#d98a38]" />
                {mode === 'login' ? 'Sign In' : 'Create Account'}
              </span>
              <div className="flex rounded-xl border-2 border-[#cbb28b] bg-[#fdf3dc] p-0.5 text-[11px] font-extrabold">
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className={`rounded-lg px-2.5 py-0.5 transition ${
                    mode === 'login' ? 'bg-[#fce3a4] text-[#3d2410]' : 'text-[#755841]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => setMode('signup')}
                  className={`rounded-lg px-2.5 py-0.5 transition ${
                    mode === 'signup' ? 'bg-[#fce3a4] text-[#3d2410]' : 'text-[#755841]'
                  }`}
                >
                  Sign Up
                </button>
              </div>
            </div>

            {mode === 'signup' && (
              <div>
                <label className="mb-1 block text-[11px] font-bold text-[#5e4430]">
                  Sovereign Name (optional)
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Empress Aurelia"
                  className="w-full rounded-xl border-2 border-[#cbb28b] bg-[#fffdf7] px-3 py-1.5 text-xs font-semibold text-[#4a3525] outline-none focus:border-[#4a3525]"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#5e4430]">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="sovereign@example.com"
                className="w-full rounded-xl border-2 border-[#cbb28b] bg-[#fffdf7] px-3 py-1.5 text-xs font-semibold text-[#4a3525] outline-none focus:border-[#4a3525]"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#5e4430]">
                Password
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full rounded-xl border-2 border-[#cbb28b] bg-[#fffdf7] px-3 py-1.5 text-xs font-semibold text-[#4a3525] outline-none focus:border-[#4a3525]"
              />
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              {mode === 'login' ? (
                <button
                  type="button"
                  disabled={cloudBusy || !email.trim()}
                  onClick={() => void sendPasswordReset(email.trim())}
                  className="text-[11px] font-extrabold text-[#2c668a] hover:underline disabled:opacity-50"
                >
                  Forgot password?
                </button>
              ) : (
                <span className="text-[10px] font-semibold text-[#755841]">
                  You can link Google or Apple anytime later.
                </span>
              )}
              <button
                type="submit"
                disabled={cloudBusy}
                className="storybook-btn storybook-btn-gold px-5 py-2 text-xs"
              >
                {cloudBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <KeyRound className="h-3.5 w-3.5" />
                )}
                {mode === 'login' ? 'Sign In & Play' : 'Create Account'}
              </button>
            </div>
          </form>

          {/* Security Footer */}
          <div className="flex items-center justify-between rounded-xl border border-[#cbb28b] bg-[#fdf3dc] px-3 py-2 text-[10px] font-bold text-[#5e4430]">
            <span className="flex items-center gap-1.5">
              {cloudSecurity.appCheckActive ? (
                <ShieldCheck className="h-4 w-4 text-[#3c8753]" />
              ) : (
                <Shield className="h-4 w-4 text-[#2c668a]" />
              )}
              {cloudSecurity.appCheckActive
                ? 'Protected by Google Cybersecurity & reCAPTCHA Enterprise'
                : cloudSecurity.configured
                  ? 'Protected by Firebase Identity Platform & Owner Rules'
                  : 'Waiting for Firebase Auth configuration'}
            </span>
            <span className="uppercase text-[#8c6747]">
              {cloudSecurity.projectId ?? 'Auth Required'}
            </span>
          </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
