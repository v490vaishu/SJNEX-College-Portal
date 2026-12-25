import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Inbox,
  Mail,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { roleLabel } from '../../types/sjnex';
import { getRoleLoginRoute } from '../../utils/router';

interface ChangeEmailModalProps {
  open: boolean;
  onClose: () => void;
}

type ModalStatus = 'idle' | 'pending-verification' | 'synced';

export const ChangeEmailModal: React.FC<ChangeEmailModalProps> = ({ open, onClose }) => {
  const {
    user,
    role,
    hasPasswordProvider,
    emailSyncWarning,
    clearEmailSyncWarning,
    requestEmailChange,
    syncVerifiedEmailToFirestore,
    logout,
  } = useAuth();

  const [newEmail, setNewEmail] = useState('');
  const [confirmEmail, setConfirmEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [checkingSync, setCheckingSync] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [status, setStatus] = useState<ModalStatus>('idle');

  const currentEmail = user?.email || '';
  const loginRoute = role ? getRoleLoginRoute(role) : '/';

  useEffect(() => {
    if (!open) return;
    setNewEmail('');
    setConfirmEmail('');
    setCurrentPassword('');
    setShowPassword(false);
    setErrorMsg(null);
    setPendingEmail(null);
    setStatus('idle');
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting && !checkingSync) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, submitting, checkingSync, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanNew = newEmail.trim().toLowerCase();
    const cleanConfirm = confirmEmail.trim().toLowerCase();

    if (!cleanNew || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanNew)) {
      setErrorMsg('Please enter a valid new email address.');
      return;
    }
    if (cleanNew === currentEmail.trim().toLowerCase()) {
      setErrorMsg('Please enter an email address different from your current email.');
      return;
    }
    if (cleanNew !== cleanConfirm) {
      setErrorMsg('New email address and confirmation do not match.');
      return;
    }
    if (hasPasswordProvider && !currentPassword) {
      setErrorMsg('Please enter your current password to verify your identity.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await requestEmailChange(cleanNew, {
        currentPassword: hasPasswordProvider ? currentPassword : undefined,
        continueRoute: loginRoute,
      });
      setPendingEmail(result.newEmail);
      setCurrentPassword('');
      setStatus('pending-verification');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to start email address change. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckAndSync = async () => {
    setErrorMsg(null);
    setCheckingSync(true);
    try {
      const result = await syncVerifiedEmailToFirestore();
      const refreshedEmail = (result.email || '').trim().toLowerCase();
      if (pendingEmail && refreshedEmail === pendingEmail.trim().toLowerCase() && result.synced) {
        setStatus('synced');
        clearEmailSyncWarning();
      } else if (result.synced && !pendingEmail) {
        setStatus('synced');
        clearEmailSyncWarning();
      } else {
        setErrorMsg(
          pendingEmail
            ? `Waiting for verification of ${pendingEmail}. Open the link sent to your new email inbox (or Spam/Junk/Promotions folder). If you already clicked it, sign out and sign back in with ${pendingEmail}.`
            : 'Profile email synchronization could not be confirmed yet. Please try again or sign out and sign back in.'
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to refresh email verification status.'
      );
    } finally {
      setCheckingSync(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1E293B]/60 backdrop-blur-[2px]"
      onClick={() => {
        if (!submitting && !checkingSync) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-email-title"
    >
      <div
        className="w-full max-w-md bg-white border border-[#D4E0F0] rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-1.5 bg-[linear-gradient(to_right,#2048B5,#167DA8,#087A45,#C49A00,#C85C16,#C9233A)]" />
        <div className="px-6 py-4 bg-[linear-gradient(135deg,#2048B5,#167DA8,#087A45)] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/30 text-[#F2C94C] flex items-center justify-center shrink-0">
              <Mail className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 id="change-email-title" className="text-base font-bold leading-tight">
                Change Email Address
              </h2>
              <p className="text-xs text-white/85 truncate mt-0.5">
                {role ? `${roleLabel(role)} Account` : 'BrightMove Account'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting || checkingSync}
            className="p-1.5 rounded-lg text-white/85 hover:bg-white/15 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="p-3.5 rounded-xl bg-[#EBF1F9]/80 border border-[#D4E0F0] text-xs">
            <span className="block font-semibold text-[#475569]">Current Registered Email</span>
            <span className="block font-mono font-bold text-[#1E293B] mt-0.5 break-all">
              {currentEmail}
            </span>
          </div>

          {emailSyncWarning && (
            <div className="p-3.5 rounded-xl bg-[#C9233A]/10 border border-[#C9233A]/30 text-xs text-[#9B182B] space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-[#C9233A] shrink-0 mt-0.5" />
                <span>{emailSyncWarning}</span>
              </div>
              <button
                type="button"
                disabled={checkingSync}
                onClick={() => void handleCheckAndSync()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C9233A] text-white font-semibold hover:opacity-90 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${checkingSync ? 'animate-spin' : ''}`} />
                {checkingSync ? 'Retrying Sync…' : 'Retry Profile Sync'}
              </button>
            </div>
          )}

          {!hasPasswordProvider && status === 'idle' && (
            <div className="p-3.5 rounded-xl bg-[#167DA8]/12 border border-[#167DA8]/35 flex items-start gap-2.5 text-xs text-[#0F5F82] leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-[#2048B5] shrink-0 mt-0.5" />
              <span>
                You signed in with <strong>Google</strong>. You will be asked to re-verify your
                current Google account. Note: changing your login email updates your primary
                BrightMove email, while Google Sign-In stays linked to your Google account.
              </span>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-[#C9233A]/10 border border-[#C9233A]/30 flex items-start gap-2 text-xs text-[#9B182B]">
              <AlertCircle className="w-4 h-4 text-[#C9233A] shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {status === 'synced' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#087A45]/12 border border-[#087A45]/35 flex items-start gap-2.5 text-xs text-[#065E35] leading-relaxed">
                <CheckCircle2 className="w-5 h-5 text-[#087A45] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Email address updated and synchronized.</p>
                  <p className="mt-1">
                    Your account UID, role, permissions, complaints, history, and notifications are
                    preserved. Use your new email address for future sign-ins.
                  </p>
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-xl bg-[linear-gradient(135deg,#087A45,#2048B5)] text-white text-xs font-bold hover:opacity-90 cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          )}

          {status === 'pending-verification' && pendingEmail && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#087A45]/12 border border-[#087A45]/35 flex items-start gap-2.5 text-xs text-[#065E35] leading-relaxed">
                <CheckCircle2 className="w-5 h-5 text-[#087A45] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Verification email sent to:</p>
                  <p className="font-mono font-bold mt-0.5 break-all">{pendingEmail}</p>
                  <p className="mt-1.5 text-[#1E293B]">
                    Your current email (<span className="font-mono">{currentEmail}</span>) remains
                    active until you click the verification link in your new inbox. After
                    verifying, sign in using <strong>{pendingEmail}</strong>.
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#DDA800]/18 border border-[#C49A00]/50 text-xs text-[#382A00] flex items-start gap-2.5 leading-relaxed">
                <Inbox className="w-4 h-4 shrink-0 mt-0.5 text-[#8A6C00]" />
                <span>
                  Not seeing the email? Check your <strong>Spam</strong>, <strong>Junk</strong>, or{' '}
                  <strong>Promotions</strong> folder. If the link expires, request a fresh change
                  below.
                </span>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={checkingSync}
                  onClick={() => void handleCheckAndSync()}
                  className="w-full py-2.5 px-4 rounded-xl bg-[linear-gradient(135deg,#2048B5,#167DA8)] text-white text-xs font-bold hover:opacity-90 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-4 h-4 ${checkingSync ? 'animate-spin' : ''}`} />
                  {checkingSync ? 'Checking Status…' : "I've Verified — Refresh & Sync"}
                </button>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={checkingSync}
                    onClick={() => {
                      setStatus('idle');
                      setErrorMsg(null);
                    }}
                    className="px-3 py-2 rounded-xl border border-[#D4E0F0] text-xs font-semibold text-[#1E293B] hover:bg-[#EBF1F9] cursor-pointer"
                  >
                    Try Again / Change Email
                  </button>
                  <button
                    type="button"
                    disabled={checkingSync}
                    onClick={() => void logout(loginRoute)}
                    className="px-3 py-2 rounded-xl border border-[#2048B5]/30 text-xs font-semibold text-[#2048B5] hover:bg-[#2048B5]/8 cursor-pointer"
                  >
                    Sign Out &amp; Use New Email
                  </button>
                </div>
              </div>
            </div>
          )}

          {status === 'idle' && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="bm-new-email"
                  className="block text-xs font-semibold text-[#1E293B] mb-1.5"
                >
                  New Email Address
                </label>
                <input
                  id="bm-new-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="Enter your new email address"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#D4E0F0] bg-[#EBF1F9]/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2048B5] focus:border-[#2048B5] transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="bm-confirm-email"
                  className="block text-xs font-semibold text-[#1E293B] mb-1.5"
                >
                  Confirm New Email Address
                </label>
                <input
                  id="bm-confirm-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={confirmEmail}
                  onChange={(e) => setConfirmEmail(e.target.value)}
                  placeholder="Re-enter your new email address"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#D4E0F0] bg-[#EBF1F9]/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2048B5] focus:border-[#2048B5] transition-colors"
                />
              </div>

              {hasPasswordProvider && (
                <div>
                  <label
                    htmlFor="bm-email-change-password"
                    className="block text-xs font-semibold text-[#1E293B] mb-1.5"
                  >
                    Current Password (Required for Verification)
                  </label>
                  <div className="relative">
                    <input
                      id="bm-email-change-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Enter your current password"
                      className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-xl border border-[#D4E0F0] bg-[#EBF1F9]/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2048B5] focus:border-[#2048B5] transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#475569] hover:text-[#2048B5] cursor-pointer"
                      aria-label={showPassword ? 'Hide current password' : 'Show current password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={submitting}
                  className="px-4 py-2.5 rounded-xl border border-[#D4E0F0] text-xs font-semibold text-[#1E293B] hover:bg-[#EBF1F9] transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-[linear-gradient(135deg,#2048B5,#167DA8)] text-white text-xs font-bold hover:opacity-90 shadow-sm transition-all cursor-pointer disabled:opacity-60"
                >
                  {submitting
                    ? hasPasswordProvider
                      ? 'Sending Verification…'
                      : 'Verifying Google…'
                    : 'Send Verification Email'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
