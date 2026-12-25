import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  ArrowLeft,
  ShieldCheck,
  KeyRound,
  AlertCircle,
  CheckCircle2,
  Lock,
  Building2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  HOD_ROLE_META,
  HodRoleType,
  isHodRole,
} from '../../types/sjnex';
import { getRoleLoginRoute } from '../../utils/router';
import { CollegeLogo } from '../common/BrandAssets';
import { VerifyEmailGate } from './VerifyEmailGate';

export type StaffPortalRole = HodRoleType | 'principal';

interface RolePortalLoginPageProps {
  portal: StaffPortalRole;
  guardMessage?: string | null;
  onBackToHome: () => void;
}

export const RolePortalLoginPage: React.FC<RolePortalLoginPageProps> = ({
  portal,
  guardMessage,
  onBackToHome,
}) => {
  const {
    user,
    needsEmailVerification,
    authError,
    clearAuthError,
    loginWithEmail,
    registerPrivilegedInitialAccount,
    loginWithGoogle,
    sendResetEmail,
  } = useAuth();

  const isHod = isHodRole(portal);
  const hodMeta = isHod ? HOD_ROLE_META[portal] : null;
  const roleTitle = hodMeta ? hodMeta.label : 'Principal';
  const portalEyebrow = hodMeta
    ? `${hodMeta.department} · Single-Authority Portal`
    : 'Office of the Principal · Institutional Review';
  const portalScopeText = hodMeta
    ? `Assigned Category: ${hodMeta.category} only`
    : 'Escalated & HOD-Forwarded Matters Only';
  const loginRouteSlug = getRoleLoginRoute(portal);

  const [mode, setMode] = useState<'login' | 'initial-setup' | 'reset'>('login');
  const [setupMethod, setSetupMethod] = useState<'new-email' | 'existing-email'>('new-email');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [confirmAuthority, setConfirmAuthority] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const displayError = localError || authError || guardMessage;

  if (user && needsEmailVerification) {
    return <VerifyEmailGate portal={portal} />;
  }

  const theme = isHod
    ? {
        pageBg: 'bg-[#EBF1F9]',
        headerBg: 'bg-[linear-gradient(135deg,#167DA8,#087A45)]',
        headerBorder: 'border-white/20',
        cardBorder: 'border-[#167DA8]/35',
        bannerBg: 'bg-[linear-gradient(135deg,#167DA8_0%,#2196C4_48%,#087A45_100%)]',
        eyebrowText: 'text-[#F2C94C]',
        ringFocus: 'focus:ring-[#167DA8]/40 focus:border-[#167DA8]',
        primaryBtn: 'bg-[linear-gradient(135deg,#167DA8,#087A45)] hover:opacity-90 text-white shadow-sm',
        linkText: 'text-[#0F5F82]',
        tabContainer: 'bg-[#167DA8]/12 border-[#167DA8]/30',
        tabActive: 'bg-[#167DA8] text-white',
        tabInactive: 'text-[#0F5F82] hover:bg-[#167DA8]/20',
        infoBox: 'bg-[#167DA8]/12 border-[#167DA8]/35 text-[#0F5F82]',
        iconTint: 'text-[#167DA8]',
        googleBtn: 'border-[#167DA8]/50 text-[#0F5F82] hover:bg-[#167DA8]/10',
      }
    : {
        pageBg: 'bg-[#EBF1F9]',
        headerBg: 'bg-[linear-gradient(135deg,#087A45,#2048B5)]',
        headerBorder: 'border-white/20',
        cardBorder: 'border-[#087A45]/35',
        bannerBg: 'bg-[linear-gradient(135deg,#087A45_0%,#0E9657_45%,#2048B5_100%)]',
        eyebrowText: 'text-[#F2C94C]',
        ringFocus: 'focus:ring-[#087A45]/35 focus:border-[#087A45]',
        primaryBtn: 'bg-[linear-gradient(135deg,#087A45,#2048B5)] hover:opacity-90 text-white shadow-sm',
        linkText: 'text-[#065E35]',
        tabContainer: 'bg-[#087A45]/10 border-[#087A45]/25',
        tabActive: 'bg-[#087A45] text-white',
        tabInactive: 'text-[#065E35] hover:bg-[#087A45]/15',
        infoBox: 'bg-[#087A45]/10 border-[#087A45]/30 text-[#065E35]',
        iconTint: 'text-[#087A45]',
        googleBtn: 'border-[#087A45]/40 text-[#065E35] hover:bg-[#087A45]/8',
      };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setInfoMsg(null);
    clearAuthError();
    if (!email.trim() || !password) {
      setLocalError(`Please enter your ${roleTitle} email address and password.`);
      return;
    }
    setBusy(true);
    try {
      await loginWithEmail(email, password, portal);
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : `This email is not registered as ${roleTitle}.`
      );
    } finally {
      setBusy(false);
    }
  };

  const handleInitialSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setInfoMsg(null);
    clearAuthError();

    if (!confirmAuthority) {
      setLocalError(
        `Please confirm that you are the single authorized SJCET ${roleTitle}.`
      );
      return;
    }
    if (!email.trim() || !password) {
      setLocalError('Please enter your email address and password.');
      return;
    }

    setBusy(true);
    try {
      if (setupMethod === 'new-email') {
        if (fullName.trim().length < 2) {
          setLocalError(`Please enter the ${roleTitle} full name.`);
          setBusy(false);
          return;
        }
        if (password.length < 6) {
          setLocalError('Password must be at least 6 characters.');
          setBusy(false);
          return;
        }
        if (password !== confirmPassword) {
          setLocalError('Passwords do not match.');
          setBusy(false);
          return;
        }
        const { verificationSent } = await registerPrivilegedInitialAccount(
          portal,
          email,
          password,
          fullName
        );
        if (verificationSent) {
          setInfoMsg(
            `Verification email sent! Verify your email to activate this account as the authorized ${roleTitle}.`
          );
        }
      } else {
        await loginWithEmail(email, password, portal, {
          allowInitialSetup: true,
          fullName: fullName.trim() || undefined,
        });
      }
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : `Unable to complete ${roleTitle} account setup.`
      );
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async (allowInitialSetup = false) => {
    setLocalError(null);
    setInfoMsg(null);
    clearAuthError();
    if (allowInitialSetup && !confirmAuthority) {
      setLocalError(
        `Please check the institutional authorization confirmation box before claiming the ${roleTitle} slot.`
      );
      return;
    }
    setBusy(true);
    try {
      await loginWithGoogle(portal, { allowInitialSetup });
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : `This email is not registered as ${roleTitle}.`
      );
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setInfoMsg(null);
    if (!email.trim()) {
      setLocalError(`Enter your registered ${roleTitle} email address first.`);
      return;
    }
    setBusy(true);
    try {
      await sendResetEmail(email);
      setInfoMsg('Password reset link sent! Check your email inbox and spam folder.');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not send reset email.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`min-h-screen ${theme.pageBg} flex flex-col`}>
      <div className="h-1 bg-[linear-gradient(to_right,#2048B5,#167DA8,#087A45,#C49A00,#C85C16,#C9233A)]" />
      <header
        className={`px-4 sm:px-8 py-3.5 ${theme.headerBg} text-white border-b ${theme.headerBorder} flex items-center justify-between shadow-sm`}
      >
        <button
          type="button"
          onClick={onBackToHome}
          className="inline-flex items-center gap-2 text-sm font-semibold text-white/90 hover:text-[#F2C94C] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to BrightMove Home
        </button>
        <div className="flex items-center gap-2.5">
          <CollegeLogo size="sm" />
          <span className="text-xs sm:text-sm font-extrabold tracking-tight text-white">
            BrightMove · {roleTitle} Login
          </span>
        </div>
      </header>

      <div className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div
          className={`max-w-lg w-full bg-white border ${theme.cardBorder} rounded-2xl shadow-xl overflow-hidden`}
        >
          <div className={`${theme.bannerBg} px-6 py-5 text-white flex items-center justify-between gap-3`}>
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                <Building2 className="w-6 h-6 text-white" />
              </div>
              <div className="min-w-0">
                <p className={`text-[11px] font-bold uppercase tracking-widest truncate ${theme.eyebrowText}`}>
                  {portalEyebrow}
                </p>
                <h1 className="text-xl font-extrabold tracking-tight truncate">
                  {mode === 'reset'
                    ? `Reset ${roleTitle} Password`
                    : mode === 'initial-setup'
                      ? `${roleTitle} Initial Setup`
                      : `${roleTitle} Sign In`}
                </h1>
              </div>
            </div>
            <span className="hidden sm:inline-block text-[11px] font-mono bg-black/20 border border-white/20 px-2.5 py-1 rounded-lg shrink-0">
              {loginRouteSlug}
            </span>
          </div>

          <div className="p-6 sm:p-8">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#2048B5]/8 border border-[#2048B5]/20 text-[#2048B5] font-semibold">
                <ShieldCheck className={`w-3.5 h-3.5 ${theme.iconTint}`} />
                {portalScopeText}
              </span>
              <span className="text-[#475569] font-medium">Zero Student PII Exposure</span>
            </div>

            <p className="text-xs text-[#334155] mb-5 leading-relaxed">
              {mode === 'reset'
                ? `Enter the registered ${roleTitle} email address to receive a Firebase password reset link.`
                : mode === 'initial-setup'
                  ? `One-time registration for the single authorized ${roleTitle} account. Once bound in Firestore /roleSlots/${portal}, no second account can claim this portal.`
                  : hodMeta
                    ? `Sign in strictly with the single authorized ${hodMeta.label} account. You will access only ${hodMeta.category} complaints.`
                    : 'Sign in strictly with the single authorized Principal account. You will review only complaints forwarded by branch HODs/Coordinators.'}
            </p>

            {displayError && (
              <div className="mb-4 p-3 rounded-xl bg-[#C9233A]/10 border border-[#C9233A]/30 text-xs font-medium text-[#9B182B] flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#C9233A]" />
                <span>{displayError}</span>
              </div>
            )}

            {infoMsg && (
              <div className="mb-4 p-3 rounded-xl bg-[#087A45]/12 border border-[#087A45]/35 text-xs font-medium text-[#065E35] flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#087A45]" />
                <span>{infoMsg}</span>
              </div>
            )}

            {mode === 'reset' ? (
              <form onSubmit={handleReset} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#1E293B] mb-1.5">
                    Registered {roleTitle} Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="authority@gmail.com"
                    className={`w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#D4E0F0] focus:outline-none focus:ring-2 ${theme.ringFocus}`}
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className={`w-full py-2.5 px-4 rounded-xl text-sm font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 ${theme.primaryBtn}`}
                >
                  <KeyRound className="w-4 h-4" />
                  {busy ? 'Sending Link...' : 'Send Password Reset Link'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setLocalError(null);
                    setInfoMsg(null);
                  }}
                  className={`w-full py-2 text-xs font-semibold hover:underline cursor-pointer ${theme.linkText}`}
                >
                  Return to {roleTitle} Sign In
                </button>
              </form>
            ) : mode === 'initial-setup' ? (
              <form onSubmit={handleInitialSetupSubmit} className="space-y-4">
                <div className={`grid grid-cols-2 gap-2 p-1 rounded-xl border ${theme.tabContainer}`}>
                  <button
                    type="button"
                    onClick={() => setSetupMethod('new-email')}
                    className={`py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      setupMethod === 'new-email' ? theme.tabActive : theme.tabInactive
                    }`}
                  >
                    Create New Account
                  </button>
                  <button
                    type="button"
                    onClick={() => setSetupMethod('existing-email')}
                    className={`py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      setupMethod === 'existing-email' ? theme.tabActive : theme.tabInactive
                    }`}
                  >
                    Use Existing Email
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1E293B] mb-1.5">
                    {roleTitle} Full Name
                  </label>
                  <input
                    type="text"
                    required={setupMethod === 'new-email'}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={hodMeta ? `e.g., Dr. ${hodMeta.shortLabel} HOD` : 'e.g., Dr. Principal'}
                    className={`w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#D4E0F0] focus:outline-none focus:ring-2 ${theme.ringFocus}`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1E293B] mb-1.5">
                    Authorized {roleTitle} Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="authority@gmail.com"
                    className={`w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#D4E0F0] focus:outline-none focus:ring-2 ${theme.ringFocus}`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1E293B] mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className={`w-full px-3.5 py-2.5 pr-10 text-sm rounded-lg border border-[#D4E0F0] focus:outline-none focus:ring-2 ${theme.ringFocus}`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#475569] hover:text-[#1E293B] cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                {setupMethod === 'new-email' && (
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1.5">
                      Confirm Password
                    </label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className={`w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#D4E0F0] focus:outline-none focus:ring-2 ${theme.ringFocus}`}
                    />
                  </div>
                )}

                <label
                  className={`flex items-start gap-2.5 p-3 rounded-xl border text-xs leading-relaxed cursor-pointer ${theme.infoBox}`}
                >
                  <input
                    type="checkbox"
                    checked={confirmAuthority}
                    onChange={(e) => setConfirmAuthority(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-[#167DA8] shrink-0 cursor-pointer"
                  />
                  <span>
                    I confirm I am the authorized officer of St. Johns College of Engineering &amp; Technology (Autonomous) for <strong>{roleTitle}</strong>. Only one active account is allowed for this role slot.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={busy || !confirmAuthority}
                  className={`w-full py-2.5 px-4 rounded-xl text-sm font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 ${theme.primaryBtn}`}
                >
                  <Lock className="w-4 h-4" />
                  {busy ? 'Activating Account...' : `Activate ${roleTitle} Account`}
                </button>

                <button
                  type="button"
                  disabled={busy || !confirmAuthority}
                  onClick={() => void handleGoogle(true)}
                  className={`w-full py-2.5 px-4 rounded-xl border bg-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 ${theme.googleBtn}`}
                >
                  Activate {roleTitle} with Google Account
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setLocalError(null);
                    setInfoMsg(null);
                  }}
                  className={`w-full py-2 text-xs font-semibold hover:underline cursor-pointer ${theme.linkText}`}
                >
                  Return to {roleTitle} Sign In
                </button>
              </form>
            ) : (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#1E293B] mb-1.5">
                    Authorized {roleTitle} Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="authority@gmail.com"
                    className={`w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#D4E0F0] focus:outline-none focus:ring-2 ${theme.ringFocus}`}
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-[#1E293B]">Password</label>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('reset');
                        setLocalError(null);
                      }}
                      className={`text-xs font-semibold hover:underline cursor-pointer ${theme.linkText}`}
                    >
                      Forgot Password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={`Enter your ${roleTitle} password`}
                      className={`w-full px-3.5 py-2.5 pr-10 text-sm rounded-lg border border-[#D4E0F0] focus:outline-none focus:ring-2 ${theme.ringFocus}`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#475569] hover:text-[#1E293B] cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className={`w-full py-2.5 px-4 rounded-xl text-sm font-bold transition-colors cursor-pointer disabled:opacity-60 ${theme.primaryBtn}`}
                >
                  {busy ? `Verifying ${roleTitle} Access...` : `Sign In to ${roleTitle} Dashboard`}
                </button>

                <div className="relative py-2">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-[#D4E0F0]" />
                  </div>
                  <div className="relative flex justify-center text-xs">
                    <span className="bg-white px-3 text-[#475569]">or continue with</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleGoogle(false)}
                  className="w-full py-2.5 px-4 rounded-xl border border-[#B8CCE6] bg-white text-[#1E293B] text-sm font-semibold hover:bg-[#E6F4FA] transition-colors flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                  Sign In with Google ({roleTitle})
                </button>

                <p className="text-center text-xs text-[#334155] pt-1">
                  First-time {roleTitle} slot setup?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('initial-setup');
                      setLocalError(null);
                      setInfoMsg(null);
                    }}
                    className={`font-bold hover:underline cursor-pointer ${theme.linkText}`}
                  >
                    Activate Vacant Slot
                  </button>
                </p>

                <div
                  className={`p-3.5 rounded-xl border text-[11px] flex items-start gap-2 leading-relaxed ${theme.infoBox}`}
                >
                  <ShieldCheck className={`w-4 h-4 shrink-0 mt-0.5 ${theme.iconTint}`} />
                  <span>
                    <strong>Single-Authority Privacy Isolation:</strong> Only one verified account may occupy the{' '}
                    <strong>{roleTitle}</strong> slot. Student identity records are blocked at the database layer and other branches cannot be viewed here.
                  </span>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
