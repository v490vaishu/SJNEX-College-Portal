import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface ChangePasswordModalProps {
  open: boolean;
  onClose: () => void;
}

export const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({ open, onClose }) => {
  const { user, hasPasswordProvider, changePassword, setPasswordForGoogleAccount, sendResetEmail } =
    useAuth();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowCurrent(false);
    setShowNew(false);
    setShowConfirm(false);
    setErrorMsg(null);
    setSuccessMsg(null);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const accountEmail = user?.email || '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (newPassword.length < 6) {
      setErrorMsg('New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('New password and confirmation do not match.');
      return;
    }

    setSubmitting(true);
    try {
      if (hasPasswordProvider) {
        await changePassword(currentPassword, newPassword);
        setSuccessMsg('Your password has been updated successfully. Use your new password on your next login.');
      } else {
        await setPasswordForGoogleAccount(newPassword);
        setSuccessMsg(
          'Portal password created successfully. You can now sign in with either Google or Email & Password.'
        );
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendResetLink = async () => {
    if (!accountEmail) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setSendingReset(true);
    try {
      await sendResetEmail(accountEmail);
      setSuccessMsg(
        `Password reset link sent to ${accountEmail}. Please check your inbox (and spam folder).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send password reset email.');
    } finally {
      setSendingReset(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1E293B]/60 backdrop-blur-[2px]"
      onClick={() => {
        if (!submitting) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-password-title"
    >
      <div
        className="w-full max-w-md bg-white border border-[#D4E0F0] rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-1.5 bg-[linear-gradient(to_right,#356AE6,#32A9D6,#16A765,#E6B800,#ED8533,#E53950,#E83E8C)]" />
        {/* Header */}
        <div className="px-6 py-4 bg-[linear-gradient(135deg,#356AE6,#32A9D6,#E83E8C)] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/30 text-[#F2C94C] flex items-center justify-center shrink-0">
              <KeyRound className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 id="change-password-title" className="text-base font-bold leading-tight">
                {hasPasswordProvider ? 'Change Password' : 'Set Portal Password'}
              </h2>
              <p className="text-xs text-white/85 font-mono truncate mt-0.5">{accountEmail}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="p-1.5 rounded-lg text-white/85 hover:bg-white/15 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {!hasPasswordProvider && (
            <div className="p-3.5 rounded-xl bg-[#32A9D6]/12 border border-[#32A9D6]/35 flex items-start gap-2.5 text-xs text-[#1B7CA0] leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-[#356AE6] shrink-0 mt-0.5" />
              <div>
                You signed in with <strong>Google</strong>. Your Google password is managed in your
                Google Account settings, or you can set a separate BrightMove portal password below so you
                can also sign in with Email &amp; Password.
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-[#E53950]/10 border border-[#E53950]/30 flex items-start gap-2 text-xs text-[#B32438]">
              <AlertCircle className="w-4 h-4 text-[#E53950] shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-xl bg-[#16A765]/12 border border-[#16A765]/35 flex items-start gap-2 text-xs text-[#0E6F43]">
              <CheckCircle2 className="w-4 h-4 text-[#16A765] shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {hasPasswordProvider && (
              <div>
                <label
                  htmlFor="bm-current-password"
                  className="block text-xs font-semibold text-[#1E293B] mb-1.5"
                >
                  Current Password
                </label>
                <div className="relative">
                  <input
                    id="bm-current-password"
                    type={showCurrent ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter your current password"
                    className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-xl border border-[#D4E0F0] bg-[#EBF1F9]/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#356AE6] focus:border-[#356AE6] transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrent((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#475569] hover:text-[#356AE6] cursor-pointer"
                    aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                  >
                    {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="bm-new-password"
                className="block text-xs font-semibold text-[#1E293B] mb-1.5"
              >
                New Password
              </label>
              <div className="relative">
                <input
                  id="bm-new-password"
                  type={showNew ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-xl border border-[#D4E0F0] bg-[#EBF1F9]/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#356AE6] focus:border-[#356AE6] transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#475569] hover:text-[#356AE6] cursor-pointer"
                  aria-label={showNew ? 'Hide new password' : 'Show new password'}
                >
                  {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="bm-confirm-password"
                className="block text-xs font-semibold text-[#1E293B] mb-1.5"
              >
                Confirm New Password
              </label>
              <div className="relative">
                <input
                  id="bm-confirm-password"
                  type={showConfirm ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your new password"
                  className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-xl border border-[#D4E0F0] bg-[#EBF1F9]/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#356AE6] focus:border-[#356AE6] transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#475569] hover:text-[#356AE6] cursor-pointer"
                  aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                >
                  {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="px-4 py-2.5 rounded-xl border border-[#D4E0F0] text-xs font-semibold text-[#1E293B] hover:bg-[#EBF1F9] transition-colors cursor-pointer disabled:opacity-50"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 rounded-xl bg-[linear-gradient(135deg,#356AE6,#32A9D6)] text-white text-xs font-bold hover:opacity-90 shadow-sm transition-all cursor-pointer disabled:opacity-60"
              >
                {submitting
                  ? 'Updating...'
                  : hasPasswordProvider
                    ? 'Update Password'
                    : 'Set Password'}
              </button>
            </div>
          </form>

          {hasPasswordProvider && accountEmail && (
            <div className="pt-3 border-t border-[#D4E0F0] flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[#334155]">Forgot your current password?</span>
              <button
                type="button"
                onClick={() => void handleSendResetLink()}
                disabled={sendingReset}
                className="inline-flex items-center gap-1.5 font-semibold text-[#356AE6] hover:text-[#E83E8C] transition-colors cursor-pointer disabled:opacity-50"
              >
                <Mail className="w-3.5 h-3.5" />
                {sendingReset ? 'Sending Link...' : 'Send Reset Email'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
