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
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { CollegeLogo } from '../common/BrandAssets';
import { VerifyEmailGate } from './VerifyEmailGate';

interface ManagementLoginPageProps {
  guardMessage?: string | null;
  onBackToHome: () => void;
}

export const ManagementLoginPage: React.FC<ManagementLoginPageProps> = ({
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
    return <VerifyEmailGate portal="management" />;
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setInfoMsg(null);
    clearAuthError();
    if (!email.trim() || !password) {
      setLocalError('Please enter your Management email address and password.');
      return;
    }
    setBusy(true);
    try {
      await loginWithEmail(email, password, 'management');
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'This email is not registered as Management.'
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
        'Please confirm that you are the authorized SJCET Institutional Management officer.'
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
          setLocalError('Please enter the Management administrator full name.');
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
          'management',
          email,
          password,
          fullName
        );
        if (verificationSent) {
          setInfoMsg(
            'Verification email sent! Verify your email to lock this account as the permanent initial Management administrator.'
          );
        }
      } else {
        await loginWithEmail(email, password, 'management', {
          allowInitialSetup: true,
          fullName: fullName.trim() || undefined,
        });
      }
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'Unable to complete initial Management setup.'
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
        'Please check the institutional authorization confirmation box before claiming the initial Management slot.'
      );
      return;
    }
    setBusy(true);
    try {
      await loginWithGoogle('management', { allowInitialSetup });
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'This email is not registered as Management.'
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
      setLocalError('Enter your registered Management email address first.');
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
    <div className="min-h-screen bg-[#EBF1F9] flex flex-col">
      <div className="h-1 bg-[linear-gradient(to_right,#356AE6,#32A9D6,#16A765,#E6B800,#ED8533,#E53950,#E83E8C)]" />
      <header className="px-4 sm:px-8 py-3.5 bg-[linear-gradient(135deg,#ED8533,#E53950)] text-white border-b border-white/20 flex items-center justify-between shadow-sm">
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
            BrightMove · Management Login
          </span>
        </div>
      </header>

      <div className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="max-w-lg w-full bg-white border border-[#ED8533]/35 rounded-2xl shadow-xl overflow-hidden">
          <div className="bg-[linear-gradient(135deg,#ED8533_0%,#E53950_52%,#E83E8C_100%)] px-6 py-5 text-white flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-white/15 border border-white/30 flex items-center justify-center">
                <ShieldCheck className="w-6 h-6 text-[#F2C94C]" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-[#F2C94C]">
                  Executive Governance Portal
                </p>
                <h1 className="text-xl font-extrabold tracking-tight">
                  {mode === 'reset'
                    ? 'Reset Management Password'
                    : mode === 'initial-setup'
                      ? 'Secure Initial Management Setup'
                      : 'Management Sign In'}
                </h1>
              </div>
            </div>
            <span className="hidden sm:inline-block text-[11px] font-mono bg-black/20 border border-white/20 px-2.5 py-1 rounded-lg">
              /management-login
            </span>
          </div>

          <div className="p-6 sm:p-8">
            <p className="text-xs text-[#334155] mb-5 leading-relaxed">
              {mode === 'reset'
                ? 'Enter the registered Management email address to receive a Firebase password reset link.'
                : mode === 'initial-setup'
                  ? 'One-time secure initialization for the first authorized SJCET Management account. Once registered in Firestore /roleSlots/management, no other account can claim Management.'
                  : 'Sign in strictly with the single authorized SJCET Management account. Student, Branch HOD/Coordinator, and Principal accounts are strictly blocked.'}
            </p>

            {displayError && (
              <div className="mb-4 p-3 rounded-xl bg-[#E53950]/10 border border-[#E53950]/30 text-xs font-medium text-[#B32438] flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#E53950]" />
                <span>{displayError}</span>
              </div>
            )}

            {infoMsg && (
              <div className="mb-4 p-3 rounded-xl bg-[#16A765]/12 border border-[#16A765]/35 text-xs font-medium text-[#0E6F43] flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#16A765]" />
                <span>{infoMsg}</span>
              </div>
            )}

            {mode === 'reset' ? (
              <form onSubmit={handleReset} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#1E293B] mb-1.5">
                    Registered Management Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="management@gmail.com"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#D4E0F0] focus:outline-none focus:ring-2 focus:ring-[#ED8533]/40 focus:border-[#ED8533]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 px-4 rounded-xl bg-[linear-gradient(135deg,#ED8533,#E53950)] text-white text-sm font-bold hover:opacity-90 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-sm"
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
                  className="w-full py-2 text-xs font-semibold text-[#C22B72] hover:underline cursor-pointer"
                >
                  Return to Management Sign In
                </button>
              </form>
            ) : mode === 'initial-setup' ? (
              <form onSubmit={handleInitialSetupSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-2 bg-[#ED8533]/10 p-1 rounded-xl border border-[#ED8533]/30">
                  <button
                    type="button"
                    onClick={() => setSetupMethod('new-email')}
                    className={`py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      setupMethod === 'new-email'
                        ? 'bg-[#ED8533] text-white'
                        : 'text-[#B85914] hover:bg-[#ED8533]/18'
                    }`}
                  >
                    Create New Account
                  </button>
                  <button
                    type="button"
                    onClick={() => setSetupMethod('existing-email')}
                    className={`py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      setupMethod === 'existing-email'
                        ? 'bg-[#ED8533] text-white'
                        : 'text-[#B85914] hover:bg-[#ED8533]/18'
                    }`}
                  >
                    Use Existing Email
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1E293B] mb-1.5">
                    Management Officer Full Name
                  </label>
                  <input
                    type="text"
                    required={setupMethod === 'new-email'}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Principal / Management Director"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#D4E0F0] focus:outline-none focus:ring-2 focus:ring-[#ED8533]/40 focus:border-[#ED8533]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1E293B] mb-1.5">
                    Authorized Management Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="management@gmail.com"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#D4E0F0] focus:outline-none focus:ring-2 focus:ring-[#ED8533]/40 focus:border-[#ED8533]"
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
                      className="w-full px-3.5 py-2.5 pr-10 text-sm rounded-lg border border-[#D4E0F0] focus:outline-none focus:ring-2 focus:ring-[#ED8533]/40 focus:border-[#ED8533]"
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
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#D4E0F0] focus:outline-none focus:ring-2 focus:ring-[#ED8533]/40 focus:border-[#ED8533]"
                    />
                  </div>
                )}

                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#ED8533]/10 border border-[#ED8533]/30 text-xs text-[#B85914] leading-relaxed cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmAuthority}
                    onChange={(e) => setConfirmAuthority(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded accent-[#ED8533] shrink-0 cursor-pointer"
                  />
                  <span>
                    I confirm I am authorized by SJCET to initialize the single permanent Management account. This action is logged immutably in Firestore and cannot be claimed by any second account.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={busy || !confirmAuthority}
                  className="w-full py-2.5 px-4 rounded-xl bg-[linear-gradient(135deg,#ED8533,#E53950)] text-white text-sm font-bold hover:opacity-90 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-sm"
                >
                  <Lock className="w-4 h-4" />
                  {busy ? 'Initializing Management...' : 'Complete Initial Management Setup'}
                </button>

                <button
                  type="button"
                  disabled={busy || !confirmAuthority}
                  onClick={() => void handleGoogle(true)}
                  className="w-full py-2.5 px-4 rounded-xl border border-[#ED8533]/45 bg-white text-[#B85914] text-sm font-semibold hover:bg-[#ED8533]/10 transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  Initialize Management with Google Account
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setLocalError(null);
                    setInfoMsg(null);
                  }}
                  className="w-full py-2 text-xs font-semibold text-[#C22B72] hover:underline cursor-pointer"
                >
                  Return to Management Sign In
                </button>
              </form>
            ) : (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#1E293B] mb-1.5">
                    Authorized Management Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="management@gmail.com"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#D4E0F0] focus:outline-none focus:ring-2 focus:ring-[#ED8533]/40 focus:border-[#ED8533]"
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
                      className="text-xs font-semibold text-[#356AE6] hover:underline cursor-pointer"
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
                      placeholder="Enter your Management password"
                      className="w-full px-3.5 py-2.5 pr-10 text-sm rounded-lg border border-[#D4E0F0] focus:outline-none focus:ring-2 focus:ring-[#ED8533]/40 focus:border-[#ED8533]"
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
                  className="w-full py-2.5 px-4 rounded-xl bg-[linear-gradient(135deg,#ED8533,#E53950,#E83E8C)] text-white text-sm font-bold hover:opacity-90 transition-all cursor-pointer disabled:opacity-60 shadow-sm"
                >
                  {busy ? 'Verifying Management Authority...' : 'Sign In to Management Dashboard'}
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
                  className="w-full py-2.5 px-4 rounded-xl border border-[#B8CCE6] bg-white text-[#1E293B] text-sm font-semibold hover:bg-[#EBF1F9] transition-colors flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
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
                  Sign In with Google (Management)
                </button>

                <p className="text-center text-xs text-[#334155] pt-1">
                  First-time institutional setup?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('initial-setup');
                      setLocalError(null);
                      setInfoMsg(null);
                    }}
                    className="font-bold text-[#C22B72] hover:underline cursor-pointer"
                  >
                    Secure Initial Management Setup
                  </button>
                </p>

                <div className="p-3.5 rounded-xl bg-[#ED8533]/10 border border-[#ED8533]/30 text-[11px] text-[#B85914] flex items-start gap-2 leading-relaxed">
                  <ShieldCheck className="w-4 h-4 text-[#ED8533] shrink-0 mt-0.5" />
                  <span>
                    <strong>Single Executive Account:</strong> Management privileges are locked strictly to one verified Firebase UID in Firestore. Students, Branch HODs/Coordinators, and Principal can never access or claim Management.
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
