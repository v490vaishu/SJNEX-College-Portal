import React, { useState } from 'react';
import { MailCheck, RefreshCw, AlertCircle, CheckCircle2, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { LoginPortalType, roleLabel } from '../../types/sjnex';
import { AppRoute, getRoleLoginRoute } from '../../utils/router';
import { CollegeLogo } from '../common/BrandAssets';

interface VerifyEmailGateProps {
  portal: LoginPortalType;
}

const HOD_STRIP = 'bg-[linear-gradient(135deg,#32A9D6,#55BDE3,#16A765)]';
const HOD_BUTTON = 'bg-[linear-gradient(135deg,#32A9D6,#16A765)] hover:opacity-90 text-white';

const STRIP_BY_PORTAL: Record<LoginPortalType, string> = {
  student: 'bg-[linear-gradient(135deg,#356AE6,#32A9D6,#E83E8C)]',
  hod_civil: HOD_STRIP,
  hod_cai: HOD_STRIP,
  hod_cse: HOD_STRIP,
  hod_ece: HOD_STRIP,
  hod_cse_ds: HOD_STRIP,
  hod_eee: HOD_STRIP,
  hod_mechanical: HOD_STRIP,
  coordinator_others: HOD_STRIP,
  principal: 'bg-[linear-gradient(135deg,#E83E8C,#F064A6,#356AE6)]',
  management: 'bg-[linear-gradient(135deg,#ED8533,#E53950,#E83E8C)]',
};

const BUTTON_BY_PORTAL: Record<LoginPortalType, string> = {
  student: 'bg-[linear-gradient(135deg,#356AE6,#32A9D6)] hover:opacity-90 text-white',
  hod_civil: HOD_BUTTON,
  hod_cai: HOD_BUTTON,
  hod_cse: HOD_BUTTON,
  hod_ece: HOD_BUTTON,
  hod_cse_ds: HOD_BUTTON,
  hod_eee: HOD_BUTTON,
  hod_mechanical: HOD_BUTTON,
  coordinator_others: HOD_BUTTON,
  principal: 'bg-[linear-gradient(135deg,#E83E8C,#356AE6)] hover:opacity-90 text-white',
  management: 'bg-[linear-gradient(135deg,#ED8533,#E53950)] hover:opacity-90 text-white',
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
    <div className="min-h-screen bg-[#EBF1F9] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white border border-[#32A9D6]/30 rounded-2xl shadow-xl overflow-hidden">
        <div className={`h-2 ${STRIP_BY_PORTAL[effectivePortal]}`} />
        <div className="p-7 sm:p-8">
          <div className="flex items-center gap-3 mb-6">
            <CollegeLogo size="md" />
            <div>
              <h1 className="text-lg font-extrabold text-[#356AE6]">Verify Your Email</h1>
              <p className="text-xs text-[#475569]">
                {roleLabel(effectivePortal)} · BrightMove Security Gate
              </p>
            </div>
          </div>

          <div className="bg-[#32A9D6]/10 border border-[#32A9D6]/30 rounded-xl p-4 mb-5 flex gap-3">
            <MailCheck className="w-5 h-5 text-[#32A9D6] shrink-0 mt-0.5" />
            <div className="text-sm text-[#1E293B]">
              <p className="font-bold text-[#356AE6]">Verification link sent to:</p>
              <p className="font-mono text-xs text-[#16A765] mt-0.5 break-all">{user?.email}</p>
              <p className="text-xs text-[#334155] mt-2 leading-relaxed">
                Open your email inbox (and check Spam), click the Firebase verification link, and then tap the button below to complete your{' '}
                <span className="font-semibold text-[#1E293B]">{roleLabel(effectivePortal)}</span>{' '}
                authorization.
              </p>
            </div>
          </div>

          {effectivePortal !== 'student' && (
            <div className="mb-4 p-3 rounded-xl bg-[#F2C94C]/22 border border-[#E6B800]/55 text-xs text-[#4A3600] flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#8A6D00]" />
              <span>
                Firestore Security Rules enforce verified-email atomic registration. Once verified, this email and UID will be locked exclusively to the{' '}
                <strong>{roleLabel(effectivePortal)}</strong> role slot if it is still unclaimed.
              </span>
            </div>
          )}

          {displayError && (
            <div className="mb-4 p-3 rounded-lg bg-[#E53950]/10 border border-[#E53950]/30 text-xs font-medium text-[#B32438] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#E53950]" />
              <span>{displayError}</span>
            </div>
          )}
          {infoMsg && (
            <div className="mb-4 p-3 rounded-lg bg-[#16A765]/12 border border-[#16A765]/35 text-xs font-medium text-[#0E6F43] flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#16A765]" />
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
              className="w-full py-2.5 px-4 rounded-xl border border-[#356AE6]/25 text-[#356AE6] text-sm font-semibold hover:bg-[#356AE6]/6 transition-colors cursor-pointer disabled:opacity-60"
            >
              Resend Verification Email
            </button>

            <button
              type="button"
              onClick={() => void logout(returnRoute)}
              className="w-full py-2 text-xs font-semibold text-[#475569] hover:text-[#E53950] transition-colors cursor-pointer"
            >
              Sign Out &amp; Return to {roleLabel(effectivePortal)} Login
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
