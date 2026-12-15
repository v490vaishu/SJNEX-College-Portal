import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  ArrowLeft,
  ClipboardCheck,
  KeyRound,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { CollegeLogo } from '../common/BrandAssets';
import { VerifyEmailGate } from './VerifyEmailGate';

interface Admin1LoginPageProps {
  guardMessage?: string | null;
  onBackToHome: () => void;
}

export const Admin1LoginPage: React.FC<Admin1LoginPageProps> = ({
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

  const [mode, setMode] = useState<'login' | 'first-register' | 'reset'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const displayError = localError || authError || guardMessage;

  if (user && needsEmailVerification) {
    return <VerifyEmailGate portal="admin1" />;
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setInfoMsg(null);
    clearAuthError();
    if (!email.trim() || !password) {
      setLocalError('Please enter your Admin 1 email address and password.');
      return;
    }
    setBusy(true);
    try {
      await loginWithEmail(email, password, 'admin1');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'This email is not registered as Admin 1.');
    } finally {
      setBusy(false);
    }
  };

  const handleFirstRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setInfoMsg(null);
    clearAuthError();

    if (fullName.trim().length < 2) {
      setLocalError('Please enter the Admin 1 officer full name.');
      return;
    }
    if (!email.trim()) {
      setLocalError('Please enter the Admin 1 email address.');
      return;
    }
    if (password.length < 6) {
      setLocalError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setLocalError('Passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      const { verificationSent } = await registerPrivilegedInitialAccount(
        'admin1',
        email,
        password,
        fullName
      );
      if (verificationSent) {
        setInfoMsg(
          'Verification email sent! Verify your email to lock this account as the permanent initial Admin 1.'
        );
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to register Admin 1 account.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setLocalError(null);
    setInfoMsg(null);
    clearAuthError();
    setBusy(true);
    try {
      await loginWithGoogle('admin1');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'This email is not registered as Admin 1.');
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setInfoMsg(null);
    if (!email.trim()) {
      setLocalError('Enter your registered Admin 1 email address first.');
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
    <div className="min-h-screen bg-[#ECFDF5] flex flex-col">
      <header className="px-4 sm:px-8 py-3.5 bg-[#064E3B] text-white border-b border-emerald-900/60 flex items-center justify-between shadow-sm">
        <button
          type="button"
          onClick={onBackToHome}
          className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-100 hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to SJNEX Home
        </button>
        <div className="flex items-center gap-2.5">
          <CollegeLogo size="sm" />
          <span className="text-xs sm:text-sm font-extrabold tracking-tight text-white">
            Admin 1 Login · /admin1-login
          </span>
        </div>
      </header>

      <div className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="max-w-lg w-full bg-white border border-emerald-200 rounded-2xl shadow-xl overflow-hidden">
          <div className="bg-gradient-to-r from-[#064E3B] via-[#047857] to-[#059669] px-6 py-5 text-white flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center">
                <ClipboardCheck className="w-6 h-6 text-white" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-200">
                  Independent Admin 1 Portal
                </p>
                <h1 className="text-xl font-extrabold tracking-tight">
                  {mode === 'reset'
                    ? 'Reset Admin 1 Password'
                    : mode === 'first-register'
                      ? 'First-Time Admin 1 Registration'
                      : 'Admin 1 Sign In'}
                </h1>
              </div>
            </div>
            <span className="hidden sm:inline-block text-[11px] font-mono bg-white/15 border border-white/20 px-2.5 py-1 rounded-lg">
              /admin1-login
            </span>
          </div>

          <div className="p-6 sm:p-8">
            <p className="text-xs text-slate-600 mb-5 leading-relaxed">
              {mode === 'reset'
                ? 'Enter the registered Admin 1 email address to receive a Firebase password reset link.'
                : mode === 'first-register'
                  ? 'The first verified email registered here becomes the permanent initial Admin 1 account (Intake & Campus Operations). Once registered, all other emails are strictly blocked.'
                  : 'Sign in strictly with the registered Admin 1 account. If Admin 1 has never been registered yet, the first verified email to sign in here becomes the permanent Admin 1 account.'}
            </p>

            {displayError && (
              <div className="mb-4 p-3 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/25 text-xs font-medium text-[#B91C1C] flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{displayError}</span>
              </div>
            )}

            {infoMsg && (
              <div className="mb-4 p-3 rounded-xl bg-[#16A34A]/10 border border-[#16A34A]/25 text-xs text-[#15803D] flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{infoMsg}</span>
              </div>
            )}

            {mode === 'reset' ? (
              <form onSubmit={handleReset} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#172B4D] mb-1.5">
                    Registered Admin 1 Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin1@gmail.com"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#047857]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#047857] text-white text-sm font-bold hover:bg-[#064E3B] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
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
                  className="w-full py-2 text-xs font-semibold text-[#047857] hover:underline cursor-pointer"
                >
                  Return to Admin 1 Sign In
                </button>
              </form>
            ) : mode === 'first-register' ? (
              <form onSubmit={handleFirstRegister} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#172B4D] mb-1.5">
                    Admin 1 Officer Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Campus Intake Officer"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#047857]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172B4D] mb-1.5">
                    Admin 1 Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin1@gmail.com"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#047857]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172B4D] mb-1.5">
                    Create Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full px-3.5 py-2.5 pr-10 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#047857]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172B4D] mb-1.5">
                    Confirm Password
                  </label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#047857]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#047857] text-white text-sm font-bold hover:bg-[#064E3B] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <UserPlus className="w-4 h-4" />
                  {busy ? 'Creating Admin 1 Account...' : 'Register First-Time Admin 1 Email'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setLocalError(null);
                    setInfoMsg(null);
                  }}
                  className="w-full py-2 text-xs font-semibold text-[#047857] hover:underline cursor-pointer"
                >
                  Already have an Admin 1 account? Sign In
                </button>
              </form>
            ) : (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#172B4D] mb-1.5">
                    Admin 1 Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin1@gmail.com"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#047857]"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-[#172B4D]">Password</label>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('reset');
                        setLocalError(null);
                      }}
                      className="text-xs font-semibold text-[#047857] hover:underline cursor-pointer"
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
                      placeholder="Enter your Admin 1 password"
                      className="w-full px-3.5 py-2.5 pr-10 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#047857]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#047857] text-white text-sm font-bold hover:bg-[#064E3B] transition-colors cursor-pointer disabled:opacity-60"
                >
                  {busy ? 'Verifying Admin 1 Identity...' : 'Sign In to Admin 1 Dashboard'}
                </button>

                <div className="relative py-2">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-slate-200" />
                  </div>
                  <div className="relative flex justify-center text-xs">
                    <span className="bg-white px-3 text-slate-500">or continue with</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGoogle}
                  className="w-full py-2.5 px-4 rounded-xl border border-slate-300 bg-white text-[#172B4D] text-sm font-semibold hover:bg-emerald-50/50 transition-colors flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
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
                  Sign In with Google (Admin 1)
                </button>

                <p className="text-center text-xs text-slate-600 pt-1">
                  First time setting up Admin 1 with a new email?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('first-register');
                      setLocalError(null);
                      setInfoMsg(null);
                    }}
                    className="font-bold text-[#047857] hover:underline cursor-pointer"
                  >
                    Register First-Time Admin 1
                  </button>
                </p>

                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200/80 text-[11px] text-emerald-950 flex items-start gap-2 leading-relaxed">
                  <ShieldCheck className="w-4 h-4 text-[#047857] shrink-0 mt-0.5" />
                  <span>
                    <strong>Single-Account Security:</strong> Only ONE verified Firebase UID can hold Admin 1. Admin 1 is completely separate from Admin 2 and Management. Any other email is strictly denied by Firestore Security Rules.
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
