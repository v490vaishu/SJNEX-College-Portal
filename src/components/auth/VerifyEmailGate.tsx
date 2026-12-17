import React, { useState } from 'react';
import { MailCheck, RefreshCw, AlertCircle, CheckCircle2, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { LoginPortalType, roleLabel } from '../../types/sjnex';
import { AppRoute, getRoleLoginRoute } from '../../utils/router';
import { CollegeLogo } from '../common/BrandAssets';

interface VerifyEmailGateProps {
  portal: LoginPortalType;
}

const HOD_STRIP = 'bg-gradient-to-r from-[#172554] via-[#133A5E] to-[#0F766E]';
const HOD_BUTTON = 'bg-[#0F766E] hover:bg-[#115E59] text-white';

const STRIP_BY_PORTAL: Record<LoginPortalType, string> = {
  student: 'bg-gradient-to-r from-[#172554] via-[#2563EB] to-[#0284C7]',
  hod_civil: HOD_STRIP,
  hod_cai: HOD_STRIP,
  hod_cse: HOD_STRIP,
  hod_ece: HOD_STRIP,
  hod_cse_ds: HOD_STRIP,
  hod_eee: HOD_STRIP,
  hod_mechanical: HOD_STRIP,
  coordinator_others: HOD_STRIP,
  principal: 'bg-gradient-to-r from-[#2E1065] via-[#5B21B6] to-[#1D4ED8]',
  management: 'bg-gradient-to-r from-[#7C2D12] via-[#C2410C] to-[#D97706]',
};

const BUTTON_BY_PORTAL: Record<LoginPortalType, string> = {
  student: 'bg-[#1D4ED8] hover:bg-[#172554] text-white',
  hod_civil: HOD_BUTTON,
  hod_cai: HOD_BUTTON,
  hod_cse: HOD_BUTTON,
  hod_ece: HOD_BUTTON,
  hod_cse_ds: HOD_BUTTON,
  hod_eee: HOD_BUTTON,
  hod_mechanical: HOD_BUTTON,
  coordinator_others: HOD_BUTTON,
  principal: 'bg-[#5B21B6] hover:bg-[#4C1D95] text-white',
  management: 'bg-[#172554] hover:bg-[#1E3A8A] text-[#FEF3C7]',
};

export const VerifyEmailGate: React.FC<VerifyEmailGateProps> = ({ portal }) => {
  const {
    user,
    pendingPrivilegedRole,
    authError,
    refreshVerificationStatus,
    resendVerificationEmail,
    logout,
  } = useAuth();

  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const effectivePortal: LoginPortalType = pendingPrivilegedRole ?? portal;
  const returnRoute: AppRoute = getRoleLoginRoute(effectivePortal);
  const displayError = localError || authError;

  return (
    <div className="min-h-screen bg-[#F1F5F9] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white border border-slate-200/80 rounded-2xl shadow-xl overflow-hidden">
        <div className={`h-2 ${STRIP_BY_PORTAL[effectivePortal]}`} />
        <div className="p-7 sm:p-8">
          <div className="flex items-center gap-3 mb-6">
            <CollegeLogo size="md" />
            <div>
              <h1 className="text-lg font-extrabold text-[#172554]">Verify Your Email</h1>
              <p className="text-xs text-slate-500">
                {roleLabel(effectivePortal)} · BrightMove Security Gate
              </p>
            </div>
          </div>

          <div className="bg-blue-50/80 border border-blue-200/80 rounded-xl p-4 mb-5 flex gap-3">
            <MailCheck className="w-5 h-5 text-[#2563EB] shrink-0 mt-0.5" />
            <div className="text-sm text-[#172554]">
              <p className="font-bold">Verification link sent to:</p>
              <p className="font-mono text-xs text-[#2563EB] mt-0.5 break-all">{user?.email}</p>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                Open your email inbox (and check Spam), click the Firebase verification link, and then tap the button below to complete your{' '}
                <span className="font-semibold text-[#172554]">{roleLabel(effectivePortal)}</span>{' '}
                authorization.
              </p>
            </div>
          </div>

          {effectivePortal !== 'student' && (
            <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
              <span>
                Firestore Security Rules enforce verified-email atomic registration. Once verified, this email and UID will be locked exclusively to the{' '}
                <strong>{roleLabel(effectivePortal)}</strong> role slot if it is still unclaimed.
              </span>
            </div>
          )}

          {displayError && (
            <div className="mb-4 p-3 rounded-lg bg-[#DC2626]/10 border border-[#DC2626]/25 text-xs text-[#B91C1C] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{displayError}</span>
            </div>
          )}
          {infoMsg && (
            <div className="mb-4 p-3 rounded-lg bg-[#16A34A]/10 border border-[#16A34A]/25 text-xs text-[#15803D] flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          <div className="space-y-3">
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setLocalError(null);
                setInfoMsg(null);
                try {
                  const verified = await refreshVerificationStatus();
                  if (!verified) {
                    setLocalError(
                      'Email is not verified yet. Please click the verification link in your inbox first.'
                    );
                  }
                } catch (err) {
                  setLocalError(err instanceof Error ? err.message : 'Unable to refresh verification status.');
                } finally {
                  setBusy(false);
                }
              }}
              className={`w-full py-2.5 px-4 rounded-xl text-sm font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 ${BUTTON_BY_PORTAL[effectivePortal]}`}
            >
              <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
              I&apos;ve Verified My Email — Continue
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setLocalError(null);
                try {
                  await resendVerificationEmail();
                  setInfoMsg('Verification email resent! Please check your inbox and spam folder.');
                } catch (err) {
                  setLocalError(err instanceof Error ? err.message : 'Could not resend verification email.');
                } finally {
                  setBusy(false);
                }
              }}
              className="w-full py-2.5 px-4 rounded-xl border border-slate-200 text-[#0B1F3A] text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-60"
            >
              Resend Verification Email
            </button>

            <button
              type="button"
              onClick={() => void logout(returnRoute)}
              className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-rose-600 transition-colors cursor-pointer"
            >
              Sign Out &amp; Return to {roleLabel(effectivePortal)} Login
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
