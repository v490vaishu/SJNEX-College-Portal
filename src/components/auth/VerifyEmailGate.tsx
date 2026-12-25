import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Inbox,
  MailCheck,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { LoginPortalType, roleLabel } from '../../types/sjnex';
import { AppRoute, getRoleLoginRoute } from '../../utils/router';
import { CollegeLogo } from '../common/BrandAssets';

interface VerifyEmailGateProps {
  portal: LoginPortalType;
}

const RESEND_COOLDOWN_SECONDS = 60;

const HOD_STRIP = 'bg-[linear-gradient(135deg,#167DA8,#2196C4,#087A45)]';
const HOD_BUTTON = 'bg-[linear-gradient(135deg,#167DA8,#087A45)] hover:opacity-90 text-white';

const STRIP_BY_PORTAL: Record<LoginPortalType, string> = {
  student: 'bg-[linear-gradient(135deg,#2048B5,#167DA8,#087A45)]',
  hod_civil: HOD_STRIP,
  hod_cai: HOD_STRIP,
  hod_cse: HOD_STRIP,
  hod_ece: HOD_STRIP,
  hod_cse_ds: HOD_STRIP,
  hod_eee: HOD_STRIP,
  hod_mechanical: HOD_STRIP,
  coordinator_others: HOD_STRIP,
  principal: 'bg-[linear-gradient(135deg,#087A45,#0E9657,#2048B5)]',
  management: 'bg-[linear-gradient(135deg,#C85C16,#DE7224,#C9233A)]',
};

const BUTTON_BY_PORTAL: Record<LoginPortalType, string> = {
  student: 'bg-[linear-gradient(135deg,#2048B5,#167DA8)] hover:opacity-90 text-white',
  hod_civil: HOD_BUTTON,
  hod_cai: HOD_BUTTON,
  hod_cse: HOD_BUTTON,
  hod_ece: HOD_BUTTON,
  hod_cse_ds: HOD_BUTTON,
  hod_eee: HOD_BUTTON,
  hod_mechanical: HOD_BUTTON,
  coordinator_others: HOD_BUTTON,
  principal: 'bg-[linear-gradient(135deg,#087A45,#2048B5)] hover:opacity-90 text-white',
  management: 'bg-[linear-gradient(135deg,#C85C16,#C9233A)] hover:opacity-90 text-white',
};

export const VerifyEmailGate: React.FC<VerifyEmailGateProps> = ({ portal }) => {
  const {
    user,
    pendingPrivilegedRole,
    authError,
    emailVerificationStatus,
    emailVerificationError,
    refreshVerificationStatus,
    resendVerificationEmail,
    logout,
  } = useAuth();

  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(
    emailVerificationStatus === 'sent' ? RESEND_COOLDOWN_SECONDS : 0
  );
  const [localError, setLocalError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSeconds]);

  const effectivePortal: LoginPortalType = pendingPrivilegedRole ?? portal;
  const returnRoute: AppRoute = getRoleLoginRoute(effectivePortal);
  const displayError = localError || authError || (emailVerificationStatus === 'failed' ? emailVerificationError : null);

  const statusHeadline =
    emailVerificationStatus === 'sent'
      ? 'Verification email sent to:'
      : emailVerificationStatus === 'failed'
        ? 'Verification email not sent yet for:'
        : 'Email verification required for:';

  const statusDescription =
    emailVerificationStatus === 'sent'
      ? `Open the message from BrightMove, click the verification link, and return here to continue to your ${roleLabel(effectivePortal)} portal.`
      : emailVerificationStatus === 'failed'
        ? `We could not confirm sending the verification link automatically. Please click "Resend Verification Email" below to receive a fresh link for your ${roleLabel(effectivePortal)} account.`
        : `Verify this email address to unlock your ${roleLabel(effectivePortal)} portal. If you haven't received a link yet, click "Resend Verification Email" below.`;

  return (
    <div className="min-h-screen bg-[#EBF1F9] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white border border-[#167DA8]/30 rounded-2xl shadow-xl overflow-hidden">
        <div className={`h-2 ${STRIP_BY_PORTAL[effectivePortal]}`} />
        <div className="p-7 sm:p-8">
          <div className="flex items-center gap-3 mb-6">
            <CollegeLogo size="md" />
            <div>
              <h1 className="text-lg font-extrabold text-[#2048B5]">Verify Your Email</h1>
              <p className="text-xs text-[#475569]">
                BrightMove · {roleLabel(effectivePortal)} Verification
              </p>
            </div>
          </div>

          <div
            className={`rounded-xl p-4 mb-4 flex gap-3 border ${
              emailVerificationStatus === 'failed'
                ? 'bg-[#C9233A]/8 border-[#C9233A]/30'
                : 'bg-[#167DA8]/10 border-[#167DA8]/30'
            }`}
          >
            {emailVerificationStatus === 'failed' ? (
              <AlertCircle className="w-5 h-5 text-[#C9233A] shrink-0 mt-0.5" />
            ) : (
              <MailCheck className="w-5 h-5 text-[#167DA8] shrink-0 mt-0.5" />
            )}
            <div className="text-sm text-[#1E293B] min-w-0">
              <p
                className={`font-bold ${
                  emailVerificationStatus === 'failed' ? 'text-[#9B182B]' : 'text-[#2048B5]'
                }`}
              >
                {statusHeadline}
              </p>
              <p className="font-mono text-xs text-[#087A45] mt-0.5 break-all">{user?.email}</p>
              <p className="text-xs text-[#334155] mt-2 leading-relaxed">{statusDescription}</p>
            </div>
          </div>

          <div className="mb-4 p-3.5 rounded-xl bg-[#DDA800]/18 border border-[#C49A00]/50 text-xs text-[#382A00] flex items-start gap-2.5 leading-relaxed">
            <Inbox className="w-4 h-4 shrink-0 mt-0.5 text-[#8A6C00]" />
            <div>
              <p className="font-bold text-[#523E00] mb-0.5">Not seeing the email in your Inbox?</p>
              <p>
                Please check your <strong>Spam</strong>, <strong>Junk</strong>, or{' '}
                <strong>Promotions</strong> folder, confirm the email spelling above, and allow
                1–2 minutes for delivery before clicking Resend.
              </p>
            </div>
          </div>

          {effectivePortal !== 'student' && (
            <div className="mb-4 p-3 rounded-xl bg-[#2048B5]/8 border border-[#2048B5]/25 text-xs text-[#1E293B] flex items-start gap-2 leading-relaxed">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#2048B5]" />
              <span>
                Only verified accounts can access the{' '}
                <strong>{roleLabel(effectivePortal)}</strong> portal at St. Johns College of
                Engineering &amp; Technology (Autonomous).
              </span>
            </div>
          )}

          {displayError && (
            <div className="mb-4 p-3 rounded-lg bg-[#C9233A]/10 border border-[#C9233A]/30 text-xs font-medium text-[#9B182B] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#C9233A]" />
              <span>{displayError}</span>
            </div>
          )}
          {infoMsg && (
            <div className="mb-4 p-3 rounded-lg bg-[#087A45]/12 border border-[#087A45]/35 text-xs font-medium text-[#065E35] flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#087A45]" />
              <span>{infoMsg}</span>
            </div>
          )}

          <div className="space-y-3">
            <button
              type="button"
              disabled={busy || resending}
              onClick={async () => {
                setBusy(true);
                setLocalError(null);
                setInfoMsg(null);
                try {
                  const verified = await refreshVerificationStatus();
                  if (!verified) {
                    setLocalError(
                      'Your email is not verified yet. Please open the link in your Inbox (or Spam/Junk/Promotions folder), then try again.'
                    );
                  }
                } catch (err) {
                  setLocalError(
                    err instanceof Error ? err.message : 'Unable to refresh verification status.'
                  );
                } finally {
                  setBusy(false);
                }
              }}
              className={`w-full py-2.5 px-4 rounded-xl text-sm font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 ${BUTTON_BY_PORTAL[effectivePortal]}`}
            >
              <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
              {busy ? 'Checking Verification…' : "I've Verified My Email — Continue"}
            </button>

            <button
              type="button"
              disabled={busy || resending || cooldownSeconds > 0}
              onClick={async () => {
                setResending(true);
                setLocalError(null);
                setInfoMsg(null);
                try {
                  await resendVerificationEmail(returnRoute);
                  setCooldownSeconds(RESEND_COOLDOWN_SECONDS);
                  setInfoMsg(
                    `A fresh verification link has been sent to ${user?.email || 'your email'}. Check your Inbox, Spam, Junk, or Promotions folder.`
                  );
                } catch (err) {
                  const msg =
                    err instanceof Error ? err.message : 'Could not resend verification email.';
                  setLocalError(msg);
                  if (msg.toLowerCase().includes('too many')) {
                    setCooldownSeconds(RESEND_COOLDOWN_SECONDS);
                  }
                } finally {
                  setResending(false);
                }
              }}
              className="w-full py-2.5 px-4 rounded-xl border border-[#2048B5]/25 text-[#2048B5] text-sm font-semibold hover:bg-[#2048B5]/6 transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {cooldownSeconds > 0 ? (
                <>
                  <Clock className="w-4 h-4" />
                  Resend Available in {cooldownSeconds}s
                </>
              ) : resending ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Sending Verification Email…
                </>
              ) : (
                'Resend Verification Email'
              )}
            </button>

            <p className="text-center text-[11px] text-[#475569]">
              BrightMove also checks automatically when you return to this tab after verifying.
            </p>

            <button
              type="button"
              onClick={() => void logout(returnRoute)}
              className="w-full py-2 text-xs font-semibold text-[#475569] hover:text-[#C9233A] transition-colors cursor-pointer"
            >
              Sign Out &amp; Return to {roleLabel(effectivePortal)} Login
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
