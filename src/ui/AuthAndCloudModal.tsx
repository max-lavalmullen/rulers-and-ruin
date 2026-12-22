// ============================================================================
// Cozy Storybook Auth, Linked Accounts & Google Cloud Saves Modal
// Email/Password, Attach Email, Google (Gmail), Apple & Firestore/GCS Saves
// ============================================================================

import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  CloudDownload,
  CloudUpload,
  KeyRound,
  Link2,
  Loader2,
  LogOut,
  Mail,
  RefreshCw,
  Shield,
  ShieldCheck,
  Trash2,
  Unlink,
  User,
  X,
} from 'lucide-react';
import { formatGameDate } from '../shared/constants';
import type { LinkedProviderId } from '../shared/types';
import { useGameStore, type AuthModalTab } from '../store/gameStore';
import { PortraitAvatar } from './PortraitAvatar';

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function hashUid(uid: string): number {
  let h = 1337;
  for (let i = 0; i < uid.length; i++) {
    h = (Math.imul(h, 31) + uid.charCodeAt(i)) | 0;
  }
  return Math.abs(h) || 1337;
}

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

export const AuthAndCloudModal: React.FC = () => {
  const authModalOpen = useGameStore((s) => s.authModalOpen);
  const authModalTab = useGameStore((s) => s.authModalTab);
  const openAuthModal = useGameStore((s) => s.openAuthModal);
  const closeAuthModal = useGameStore((s) => s.closeAuthModal);
  const cloudUser = useGameStore((s) => s.cloudUser);
  const cloudSecurity = useGameStore((s) => s.cloudSecurity);
  const cloudSaves = useGameStore((s) => s.cloudSaves);
  const cloudBusy = useGameStore((s) => s.cloudBusy);
  const cloudError = useGameStore((s) => s.cloudError);
  const cloudNotice = useGameStore((s) => s.cloudNotice);
  const clearCloudMessages = useGameStore((s) => s.clearCloudMessages);
  const snapshot = useGameStore((s) => s.snapshot);
  const phase = useGameStore((s) => s.phase);

  const signUpWithEmail = useGameStore((s) => s.signUpWithEmail);
  const signInWithEmail = useGameStore((s) => s.signInWithEmail);
  const signInWithGoogle = useGameStore((s) => s.signInWithGoogle);
  const signInWithApple = useGameStore((s) => s.signInWithApple);
  const attachEmailToAccount = useGameStore((s) => s.attachEmailToAccount);
  const linkAuthProvider = useGameStore((s) => s.linkAuthProvider);
  const unlinkAuthProvider = useGameStore((s) => s.unlinkAuthProvider);
  const sendPasswordReset = useGameStore((s) => s.sendPasswordReset);
  const sendVerificationEmail = useGameStore((s) => s.sendVerificationEmail);
  const signOutCloud = useGameStore((s) => s.signOutCloud);
  const refreshCloudSaves = useGameStore((s) => s.refreshCloudSaves);
  const saveCampaignToCloud = useGameStore((s) => s.saveCampaignToCloud);
  const loadCampaignFromCloud = useGameStore((s) => s.loadCampaignFromCloud);
  const deleteCloudSave = useGameStore((s) => s.deleteCloudSave);

  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');

  const [attachEmail, setAttachEmail] = useState('');
  const [attachPassword, setAttachPassword] = useState('');
  const [saveLabel, setSaveLabel] = useState('');

  const defaultSaveLabel = useMemo(() => {
    if (!snapshot) return '1337 Campaign';
    const player = snapshot.countries[snapshot.playerCountryId];
    const name = player?.name ?? 'Realm';
    return `${name} · ${snapshot.date.year}`;
  }, [snapshot]);

  if (!authModalOpen) return null;

  const activeTab: AuthModalTab =
    cloudUser && authModalTab === 'signin'
      ? 'account'
      : !cloudUser && authModalTab === 'account'
        ? 'signin'
        : authModalTab;

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !password) return;
    if (authMode === 'signup') {
      await signUpWithEmail(trimmed, password, displayName.trim() || undefined);
    } else {
      await signInWithEmail(trimmed, password);
    }
  };

  const handleAttachSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = attachEmail.trim();
    if (!trimmed) return;
    const ok = await attachEmailToAccount(trimmed, attachPassword || undefined);
    if (ok) {
      setAttachEmail('');
      setAttachPassword('');
    }
  };

  const handleCloudSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await saveCampaignToCloud(saveLabel.trim() || defaultSaveLabel);
    if (ok) {
      setSaveLabel('');
    }
  };

  const securityBadgeTone =
    cloudSecurity.securityLevel === 'hardened'
      ? 'border-[#3c8753] bg-[#eaf8ee] text-[#28633a]'
      : cloudSecurity.securityLevel === 'standard'
        ? 'border-[#2c668a] bg-[#e1f1fa] text-[#1f4d6b]'
        : 'border-[#b57b1d] bg-[#fff5db] text-[#7a4d11]';

  const securityBadgeText =
    cloudSecurity.securityLevel === 'hardened'
      ? 'Google Cybersecurity · App Check Active'
      : cloudSecurity.securityLevel === 'standard'
        ? 'Firebase Auth · TLS & Owner Rules'
        : 'Local Mode · Cloud Env Pending';

  const hasProvider = (id: LinkedProviderId) =>
    Boolean(cloudUser?.providers.includes(id));

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#2e1e12]/50 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeAuthModal();
      }}
    >
      <div className="parchment-panel animate-cozy-pop flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden">
        {/* Gold Ribbon Header */}
        <div className="ribbon-header flex items-center justify-between gap-2 px-5 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-2 border-[#4a3525] bg-[#fff8e7]">
              <Cloud className="h-4 w-4 text-[#2c668a]" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate font-display text-lg font-bold leading-tight text-[#3d2410]">
                Royal Account &amp; Cloud Saves
              </h2>
              <div className="text-[10px] font-bold text-[#5a391a]">
                Rulers &amp; Ruin · Firebase Auth · Firestore · Google Cloud Storage
              </div>
            </div>
          </div>

          <button
            onClick={closeAuthModal}
            className="rounded-lg border-2 border-[#4a3525] bg-[#fff8e7] p-1 hover:bg-[#f7cf6d]"
            title="Close (Esc)"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Tabs + Google Cybersecurity Shield Pill */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#e3cfa6] bg-[#fdf3dc] px-4 py-2">
          <div className="flex items-center gap-1.5">
            {!cloudUser ? (
              <button
                onClick={() => openAuthModal('signin')}
                className={`flex items-center gap-1.5 rounded-xl border-2 px-3 py-1 font-display text-xs font-bold transition ${
                  activeTab === 'signin'
                    ? 'border-[#4a3525] bg-[#fce3a4] text-[#3d2410] shadow-[0_2px_0_#4a3525]'
                    : 'border-[#cbb28b] bg-[#fffcf3] text-[#755841] hover:border-[#4a3525]'
                }`}
              >
                <User className="h-3.5 w-3.5" />
                Sign In / Sign Up
              </button>
            ) : (
              <button
                onClick={() => openAuthModal('account')}
                className={`flex items-center gap-1.5 rounded-xl border-2 px-3 py-1 font-display text-xs font-bold transition ${
                  activeTab === 'account'
                    ? 'border-[#4a3525] bg-[#fce3a4] text-[#3d2410] shadow-[0_2px_0_#4a3525]'
                    : 'border-[#cbb28b] bg-[#fffcf3] text-[#755841] hover:border-[#4a3525]'
                }`}
              >
                <Link2 className="h-3.5 w-3.5" />
                Account &amp; Logins
              </button>
            )}
            <button
              onClick={() => openAuthModal('saves')}
              className={`flex items-center gap-1.5 rounded-xl border-2 px-3 py-1 font-display text-xs font-bold transition ${
                activeTab === 'saves'
                  ? 'border-[#4a3525] bg-[#fce3a4] text-[#3d2410] shadow-[0_2px_0_#4a3525]'
                  : 'border-[#cbb28b] bg-[#fffcf3] text-[#755841] hover:border-[#4a3525]'
              }`}
            >
              <Cloud className="h-3.5 w-3.5" />
              Cloud Saves ({cloudSaves.length})
            </button>
          </div>

          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${securityBadgeTone}`}
            title={cloudSecurity.notes.join(' · ')}
          >
            {cloudSecurity.appCheckActive ? (
              <ShieldCheck className="h-3.5 w-3.5" />
            ) : (
              <Shield className="h-3.5 w-3.5" />
            )}
            {securityBadgeText}
          </span>
        </div>

        {/* Scrollable Modal Body */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
          {/* Status / Error Banners */}
          {cloudError && (
            <div className="flex items-start justify-between gap-2 rounded-xl border-2 border-[#cc4b41] bg-[#fdebe8] px-3 py-2 font-bold text-[#9c3228]">
              <span className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{cloudError}</span>
              </span>
              <button
                onClick={clearCloudMessages}
                className="rounded border border-[#cc4b41] bg-white px-1 py-0.5 text-[10px]"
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
                onClick={clearCloudMessages}
                className="rounded border border-[#4f9e66] bg-white px-1 py-0.5 text-[10px]"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 1: SIGN IN / SIGN UP                                       */}
          {/* ============================================================== */}
          {activeTab === 'signin' && (
            <div className="space-y-3">
              {/* OAuth Quick Sign-In Cards (Google Gmail + Apple) */}
              <div className="parchment-card space-y-2 p-3">
                <div className="font-display text-xs font-bold text-[#4a3525]">
                  One-Click Sovereign Sign In
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={cloudBusy}
                    onClick={() => void signInWithGoogle()}
                    className="storybook-btn w-full py-2.5 text-xs"
                  >
                    <GoogleLogo className="h-4 w-4" />
                    Continue with Google (Gmail)
                  </button>
                  <button
                    type="button"
                    disabled={cloudBusy}
                    onClick={() => void signInWithApple()}
                    className="storybook-btn w-full bg-gradient-to-b from-[#3d3028] to-[#261c16] text-[#fffdf5] py-2.5 text-xs"
                    style={{
                      background: 'linear-gradient(180deg, #42342b 0%, #261d17 100%)',
                      color: '#fffdf5',
                    }}
                  >
                    <AppleLogo className="h-4 w-4" />
                    Continue with Apple
                  </button>
                </div>
              </div>

              {/* Email + Password Form */}
              <form onSubmit={handleEmailSubmit} className="parchment-card space-y-2.5 p-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-display text-sm font-bold text-[#4a3525]">
                    <Mail className="h-4 w-4 text-[#d98a38]" />
                    {authMode === 'login' ? 'Sign In with Email' : 'Create Email Account'}
                  </div>
                  <div className="flex rounded-xl border-2 border-[#cbb28b] bg-[#fdf3dc] p-0.5 text-[11px] font-extrabold">
                    <button
                      type="button"
                      onClick={() => setAuthMode('login')}
                      className={`rounded-lg px-2.5 py-0.5 transition ${
                        authMode === 'login'
                          ? 'bg-[#fce3a4] text-[#3d2410]'
                          : 'text-[#755841]'
                      }`}
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuthMode('signup')}
                      className={`rounded-lg px-2.5 py-0.5 transition ${
                        authMode === 'signup'
                          ? 'bg-[#fce3a4] text-[#3d2410]'
                          : 'text-[#755841]'
                      }`}
                    >
                      Sign Up
                    </button>
                  </div>
                </div>

                {authMode === 'signup' && (
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-[#5e4430]">
                      Ruler Display Name (optional)
                    </label>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="e.g. King Philip VI"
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
                  {authMode === 'login' ? (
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
                      Links Google &amp; Apple later in Account tab
                    </span>
                  )}

                  <button
                    type="submit"
                    disabled={cloudBusy}
                    className="storybook-btn storybook-btn-gold px-4 py-2 text-xs"
                  >
                    {cloudBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <KeyRound className="h-3.5 w-3.5" />
                    )}
                    {authMode === 'login' ? 'Sign In' : 'Create Account'}
                  </button>
                </div>
              </form>

              {/* Google Cybersecurity Stack Telemetry Card */}
              <SecurityStatusCard />
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 2: ACCOUNT & LINKED LOGINS                                 */}
          {/* ============================================================== */}
          {activeTab === 'account' && cloudUser && (
            <div className="space-y-3">
              {/* Profile Header Card */}
              <div className="parchment-card flex items-center justify-between gap-3 p-3">
                <div className="flex items-center gap-3 min-w-0">
                  {cloudUser.photoURL ? (
                    <img
                      src={cloudUser.photoURL}
                      alt={cloudUser.displayName ?? 'Profile'}
                      className="h-12 w-12 shrink-0 rounded-full border-2 border-[#4a3525] object-cover"
                    />
                  ) : (
                    <PortraitAvatar
                      seed={hashUid(cloudUser.uid)}
                      size={48}
                      rank="kingdom"
                      mood="happy"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="truncate font-display text-sm font-bold text-[#4a3525]">
                      {cloudUser.displayName || cloudUser.email || 'Royal Sovereign'}
                    </div>
                    <div className="truncate text-[11px] font-semibold text-[#5e4430]">
                      Primary: {cloudUser.email || 'No primary email'}
                    </div>
                    {cloudUser.attachedEmail && (
                      <div className="truncate text-[11px] font-bold text-[#2c668a]">
                        Attached Email: {cloudUser.attachedEmail}
                      </div>
                    )}
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {cloudUser.emailVerified ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#eaf8ee] px-1.5 py-0.5 text-[10px] font-extrabold text-[#28633a]">
                          <CheckCircle2 className="h-3 w-3" />
                          Verified
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={cloudBusy}
                          onClick={() => void sendVerificationEmail()}
                          className="rounded-md border border-[#b57b1d] bg-[#fff5db] px-2 py-0.5 text-[10px] font-extrabold text-[#7a4d11] hover:bg-[#fce3a4]"
                        >
                          Verify Email
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={cloudBusy}
                  onClick={() => void signOutCloud()}
                  className="storybook-btn storybook-btn-coral shrink-0 px-3 py-1.5 text-[11px]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </div>

              {/* Attach / Link Email Card */}
              <form onSubmit={handleAttachSubmit} className="parchment-card space-y-2 p-3">
                <div className="flex items-center gap-1.5 font-display text-xs font-bold text-[#4a3525]">
                  <Mail className="h-4 w-4 text-[#d98a38]" />
                  Attach or Link Email Address
                </div>
                <p className="text-[11px] font-semibold text-[#755841]">
                  Attach a backup/contact email to your Firestore profile, or include a
                  password to link Email &amp; Password sign-in to your Google/Apple account.
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="email"
                    required
                    value={attachEmail}
                    onChange={(e) => setAttachEmail(e.target.value)}
                    placeholder="email@domain.com"
                    className="rounded-xl border-2 border-[#cbb28b] bg-[#fffdf7] px-2.5 py-1.5 text-xs font-semibold text-[#4a3525] outline-none focus:border-[#4a3525]"
                  />
                  <input
                    type="password"
                    minLength={8}
                    value={attachPassword}
                    onChange={(e) => setAttachPassword(e.target.value)}
                    placeholder="Optional 8+ char password (link login)"
                    className="rounded-xl border-2 border-[#cbb28b] bg-[#fffdf7] px-2.5 py-1.5 text-xs font-semibold text-[#4a3525] outline-none focus:border-[#4a3525]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={cloudBusy || !attachEmail.trim()}
                  className="storybook-btn storybook-btn-gold w-full py-1.5 text-xs"
                >
                  {cloudBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Link2 className="h-3.5 w-3.5" />
                  )}
                  {attachPassword ? 'Link Email + Password Login' : 'Attach Email to Account'}
                </button>
              </form>

              {/* Linked Sign-In Providers */}
              <div className="parchment-card space-y-2 p-3">
                <div className="font-display text-xs font-bold text-[#4a3525]">
                  Linked Sign-In Methods ({cloudUser.providers.length})
                </div>

                {/* Email/Password Provider */}
                <ProviderRow
                  icon={<Mail className="h-4 w-4 text-[#d98a38]" />}
                  label="Email & Password"
                  linked={hasProvider('password')}
                  canUnlink={cloudUser.providers.length > 1}
                  busy={cloudBusy}
                  onUnlink={() => void unlinkAuthProvider('password')}
                />

                {/* Google Provider */}
                <ProviderRow
                  icon={<GoogleLogo className="h-4 w-4" />}
                  label="Google (Gmail)"
                  linked={hasProvider('google.com')}
                  canUnlink={cloudUser.providers.length > 1}
                  busy={cloudBusy}
                  onLink={() => void linkAuthProvider('google.com')}
                  onUnlink={() => void unlinkAuthProvider('google.com')}
                />

                {/* Apple Provider */}
                <ProviderRow
                  icon={<AppleLogo className="h-4 w-4 text-[#3d3028]" />}
                  label="Apple Sign-In"
                  linked={hasProvider('apple.com')}
                  canUnlink={cloudUser.providers.length > 1}
                  busy={cloudBusy}
                  onLink={() => void linkAuthProvider('apple.com')}
                  onUnlink={() => void unlinkAuthProvider('apple.com')}
                />
              </div>

              <SecurityStatusCard />
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 3: CLOUD SAVES (FIRESTORE + GOOGLE CLOUD STORAGE)          */}
          {/* ============================================================== */}
          {activeTab === 'saves' && (
            <div className="space-y-3">
              {!cloudUser ? (
                <div className="parchment-card space-y-2.5 p-5 text-center">
                  <Cloud className="mx-auto h-10 w-10 text-[#4c9cc4]" />
                  <div className="font-display text-base font-bold text-[#4a3525]">
                    Sync Campaigns with Google Cloud
                  </div>
                  <p className="text-xs font-semibold text-[#755841]">
                    Sign in with Email, Google (Gmail), or Apple to save your 1337–1837
                    campaigns in Firestore &amp; Google Cloud Storage and resume from any browser.
                  </p>
                  <button
                    onClick={() => openAuthModal('signin')}
                    className="storybook-btn storybook-btn-gold mx-auto px-5 py-2 text-xs"
                  >
                    Sign In to Unlock Cloud Saves
                  </button>
                </div>
              ) : (
                <>
                  {/* Save Current Campaign Form */}
                  <form onSubmit={handleCloudSave} className="parchment-card space-y-2 p-3">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 font-display text-xs font-bold text-[#4a3525]">
                        <CloudUpload className="h-4 w-4 text-[#4f9e66]" />
                        Save Current Campaign to Google Cloud
                      </span>
                      <button
                        type="button"
                        disabled={cloudBusy}
                        onClick={() => void refreshCloudSaves()}
                        className="rounded-lg border border-[#cbb28b] bg-[#fffdf5] p-1 hover:border-[#4a3525]"
                        title="Refresh Cloud Saves"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${cloudBusy ? 'animate-spin' : ''}`} />
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={saveLabel}
                        onChange={(e) => setSaveLabel(e.target.value)}
                        placeholder={defaultSaveLabel}
                        className="flex-1 rounded-xl border-2 border-[#cbb28b] bg-[#fffdf7] px-2.5 py-1.5 text-xs font-semibold text-[#4a3525] outline-none focus:border-[#4a3525]"
                      />
                      <button
                        type="submit"
                        disabled={cloudBusy || !snapshot}
                        className="storybook-btn storybook-btn-emerald shrink-0 px-3.5 py-1.5 text-xs"
                      >
                        {cloudBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CloudUpload className="h-3.5 w-3.5" />
                        )}
                        Save Cloud
                      </button>
                    </div>
                    {phase === 'lobby' && (
                      <div className="text-[10px] font-semibold text-[#755841]">
                        In 1337 Lobby — you can load any cloud campaign below immediately!
                      </div>
                    )}
                  </form>

                  {/* Saved Campaigns List */}
                  <div className="parchment-card space-y-2 p-3">
                    <div className="font-display text-xs font-bold text-[#4a3525]">
                      Your Cloud Chronicles ({cloudSaves.length})
                    </div>
                    {cloudSaves.length === 0 ? (
                      <div className="py-5 text-center text-xs font-semibold text-[#755841]">
                        No cloud campaigns saved yet. Click &ldquo;Save Cloud&rdquo; above!
                      </div>
                    ) : (
                      <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
                        {cloudSaves.map((save) => (
                          <div
                            key={save.id}
                            className="flex items-center justify-between gap-2 rounded-xl border-2 border-[#e3cfa6] bg-[#fffdf5] px-3 py-2"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate font-display text-xs font-bold text-[#4a3525]">
                                  {save.label}
                                </span>
                                <span className="rounded bg-[#f4e4c1] px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-[#755841]">
                                  {save.storageBackend}
                                </span>
                              </div>
                              <div className="text-[10px] font-semibold text-[#755841]">
                                {save.countryName} · {formatGameDate(save.gameDate)} ·{' '}
                                {formatBytes(save.sizeBytes)}
                              </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-1.5">
                              <button
                                type="button"
                                disabled={cloudBusy}
                                onClick={() => void loadCampaignFromCloud(save.id)}
                                className="storybook-btn storybook-btn-gold px-2.5 py-1 text-[11px]"
                              >
                                <CloudDownload className="h-3.5 w-3.5" />
                                Load
                              </button>
                              <button
                                type="button"
                                disabled={cloudBusy}
                                onClick={() => void deleteCloudSave(save.id)}
                                className="rounded-lg border-2 border-[#cc4b41] bg-[#fdebe8] p-1.5 text-[#9c3228] hover:bg-[#fad2cc]"
                                title="Delete Cloud Save"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const ProviderRow: React.FC<{
  icon: React.ReactNode;
  label: string;
  linked: boolean;
  canUnlink: boolean;
  busy: boolean;
  onLink?: () => void;
  onUnlink: () => void;
}> = ({ icon, label, linked, canUnlink, busy, onLink, onUnlink }) => (
  <div className="flex items-center justify-between gap-2 rounded-xl border border-[#e3cfa6] bg-[#fffdf5] px-2.5 py-2">
    <div className="flex items-center gap-2">
      {icon}
      <div>
        <div className="font-bold text-[#4a3525]">{label}</div>
        <div className="text-[10px] font-semibold text-[#755841]">
          {linked ? 'Connected to this account' : 'Not linked'}
        </div>
      </div>
    </div>
    {linked ? (
      <button
        type="button"
        disabled={busy || !canUnlink}
        onClick={onUnlink}
        title={canUnlink ? 'Unlink sign-in method' : 'Keep at least one sign-in method'}
        className="storybook-btn px-2.5 py-1 text-[10px]"
      >
        <Unlink className="h-3 w-3" />
        Unlink
      </button>
    ) : onLink ? (
      <button
        type="button"
        disabled={busy}
        onClick={onLink}
        className="storybook-btn storybook-btn-emerald px-2.5 py-1 text-[10px]"
      >
        <Link2 className="h-3 w-3" />
        Link
      </button>
    ) : (
      <span className="rounded-lg bg-[#f4e4c1] px-2 py-0.5 text-[10px] font-bold text-[#755841]">
        Use Attach Form
      </span>
    )}
  </div>
);

const SecurityStatusCard: React.FC = () => {
  const cloudSecurity = useGameStore((s) => s.cloudSecurity);

  return (
    <div className="parchment-card space-y-1.5 bg-[#fdf8ea] p-3 text-[11px]">
      <div className="flex items-center justify-between font-display text-xs font-bold text-[#4a3525]">
        <span className="flex items-center gap-1.5">
          <ShieldCheck className="h-4 w-4 text-[#3c8753]" />
          Google Cybersecurity &amp; Privacy Guard
        </span>
        <span className="text-[10px] uppercase text-[#755841]">
          {cloudSecurity.projectId ?? 'Offline Sandbox'}
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5 text-[10px] font-extrabold">
        <span
          className={`rounded-md px-1.5 py-0.5 ${
            cloudSecurity.authReady
              ? 'bg-[#eaf8ee] text-[#28633a]'
              : 'bg-[#f4e4c1] text-[#755841]'
          }`}
        >
          Firebase Auth {cloudSecurity.authReady ? '✓' : '·'}
        </span>
        <span
          className={`rounded-md px-1.5 py-0.5 ${
            cloudSecurity.firestoreReady
              ? 'bg-[#eaf8ee] text-[#28633a]'
              : 'bg-[#f4e4c1] text-[#755841]'
          }`}
        >
          Firestore Rules {cloudSecurity.firestoreReady ? '✓' : '·'}
        </span>
        <span
          className={`rounded-md px-1.5 py-0.5 ${
            cloudSecurity.storageReady
              ? 'bg-[#eaf8ee] text-[#28633a]'
              : 'bg-[#f4e4c1] text-[#755841]'
          }`}
        >
          Cloud Storage {cloudSecurity.storageReady ? '✓' : '·'}
        </span>
        <span
          className={`rounded-md px-1.5 py-0.5 ${
            cloudSecurity.appCheckActive
              ? 'bg-[#eaf8ee] text-[#28633a]'
              : 'bg-[#fff5db] text-[#7a4d11]'
          }`}
        >
          App Check {cloudSecurity.appCheckActive ? '(reCAPTCHA Enterprise ✓)' : '(Optional)'}
        </span>
      </div>
      {cloudSecurity.notes.length > 0 && (
        <ul className="space-y-0.5 pt-0.5 text-[10px] font-semibold text-[#5e4430]">
          {cloudSecurity.notes.slice(0, 3).map((note, idx) => (
            <li key={idx}>• {note}</li>
          ))}
        </ul>
      )}
    </div>
  );
};
