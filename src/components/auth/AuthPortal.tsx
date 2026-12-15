import React, { useEffect, useState } from 'react';
import {
  Eye,
  EyeOff,
  ArrowLeft,
  ShieldCheck,
  GraduationCap,
  ClipboardCheck,
  Building2,
  MailCheck,
  KeyRound,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLegalNavigation } from '../../context/LegalContext';
import {
  ACADEMIC_YEARS,
  DEPARTMENTS,
  LoginPortalType,
  SECTIONS,
  isValidCollegeEmail,
  normalizeCollegeEmail,
} from '../../types/sjnex';
import { CollegeLogo } from '../common/BrandAssets';

interface AuthPortalProps {
  initialPortal?: LoginPortalType;
  initialMode?: 'login' | 'register';
  onBackToLanding: () => void;
}

const PORTAL_META: Record<
  LoginPortalType,
  {
    shortLabel: string;
    heading: string;
    subtitle: string;
    emailLabel: string;
    emailPlaceholder: string;
    ctaLabel: string;
    stripClass: string;
    activeTabClass: string;
    submitClass: string;
    notice: string;
  }
> = {
  student: {
    shortLabel: 'Student',
    heading: 'Student Sign In',
    subtitle: 'Sign in with your personal Gmail / Login Email and Password or Google Sign-In.',
    emailLabel: 'Personal / Login Email (Gmail)',
    emailPlaceholder: 'yourname@gmail.com',
    ctaLabel: 'Sign In to Student Portal',
    stripClass: 'bg-gradient-to-r from-[#172554] via-[#2563EB] to-[#0284C7]',
    activeTabClass: 'bg-[#2563EB] text-white shadow-sm',
    submitClass: 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]',
    notice: '',
  },
  admin1: {
    shortLabel: 'Admin 1',
    heading: 'Admin 1 Desk Sign In',
    subtitle: 'Dedicated login strictly for authorized Admin 1 (Intake & Campus Operations).',
    emailLabel: 'Authorized Admin 1 Email',
    emailPlaceholder: 'admin1@gmail.com',
    ctaLabel: 'Sign In to Admin 1 Console',
    stripClass: 'bg-gradient-to-r from-[#064E3B] via-[#047857] to-[#059669]',
    activeTabClass: 'bg-[#047857] text-white shadow-sm',
    submitClass: 'bg-[#047857] text-white hover:bg-[#064E3B]',
    notice:
      'Only accounts assigned the Admin 1 role by SJCET Management can sign in here. If your account was created with Google, click "Sign In with Google" first and then tap "Set Password" in the top bar.',
  },
  admin2: {
    shortLabel: 'Admin 2',
    heading: 'Admin 2 Escalation Sign In',
    subtitle: 'Dedicated login strictly for authorized Admin 2 (Department Escalations & Approvals).',
    emailLabel: 'Authorized Admin 2 Email',
    emailPlaceholder: 'admin2@gmail.com',
    ctaLabel: 'Sign In to Admin 2 Console',
    stripClass: 'bg-gradient-to-r from-[#831843] via-[#BE185D] to-[#DB2777]',
    activeTabClass: 'bg-[#BE185D] text-white shadow-sm',
    submitClass: 'bg-[#BE185D] text-white hover:bg-[#831843]',
    notice:
      'Only accounts assigned the Admin 2 role by SJCET Management can sign in here. If your account was created with Google, click "Sign In with Google" first and then tap "Set Password" in the top bar.',
  },
  management: {
    shortLabel: 'Management',
    heading: 'Management Executive Sign In',
    subtitle: 'Dedicated login strictly for authorized SJCET Management governance administrators.',
    emailLabel: 'Authorized Management Email',
    emailPlaceholder: 'management@gmail.com',
    ctaLabel: 'Sign In to Management Console',
    stripClass: 'bg-gradient-to-r from-[#7C2D12] via-[#C2410C] to-[#D97706]',
    activeTabClass: 'bg-[#FEF3C7] text-[#172554] shadow-sm',
    submitClass: 'bg-[#172554] text-[#FEF3C7] hover:bg-[#1E3A8A]',
    notice:
      'Only authorized SJCET Management accounts can access this executive console. Staff and Management roles cannot be self-registered.',
  },
};

export const AuthPortal: React.FC<AuthPortalProps> = ({
  initialPortal = 'student',
  initialMode = 'login',
  onBackToLanding,
}) => {
  const {
    user,
    profile,
    needsEmailVerification,
    needsProfileCompletion,
    authError,
    clearAuthError,
    loginWithEmail,
    registerStudent,
    loginWithGoogle,
    sendResetEmail,
    resendVerificationEmail,
    refreshVerificationStatus,
    completeStudentProfile,
    logout,
  } = useAuth();

  const { openLegalPage } = useLegalNavigation();

  const [portal, setPortal] = useState<LoginPortalType>(initialPortal);
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>(
    initialPortal === 'student' ? initialMode : 'login'
  );

  useEffect(() => {
    setPortal(initialPortal);
    setMode(initialPortal === 'student' ? initialMode : 'login');
  }, [initialPortal, initialMode]);

  const portalMeta = PORTAL_META[portal];

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Student registration fields (NO phone number collected per strict privacy requirement)
  const [fullName, setFullName] = useState(profile?.fullName || user?.displayName || '');
  const [collegeEmail, setCollegeEmail] = useState(profile?.collegeEmail || '');
  const [rollNumber, setRollNumber] = useState(profile?.rollNumber || '');
  const [department, setDepartment] = useState(profile?.department || DEPARTMENTS[1]);
  const [academicYear, setAcademicYear] = useState(profile?.academicYear || ACADEMIC_YEARS[1]);
  const [section, setSection] = useState(profile?.section || SECTIONS[0]);
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(Boolean(profile?.privacyPolicyAccepted));
  const [acceptedTerms, setAcceptedTerms] = useState(Boolean(profile?.termsAccepted));

  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const displayError = localError || authError;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setInfoMsg(null);
    clearAuthError();
    if (!email.trim() || !password) {
      setLocalError('Please enter your email address and password.');
      return;
    }
    setBusy(true);
    try {
      await loginWithEmail(email, password, portal);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to sign in. Check your credentials.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setInfoMsg(null);
    clearAuthError();

    if (fullName.trim().length < 2) {
      setLocalError('Please enter your full name.');
      return;
    }
    if (rollNumber.trim().length < 3) {
      setLocalError('Please enter a valid college roll number (e.g., 25G31A3105).');
      return;
    }
    if (!isValidCollegeEmail(collegeEmail)) {
      setLocalError('College Email must end with @sjcet.ac.in (e.g., 25g31a3105@sjcet.ac.in).');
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
    if (!acceptedPrivacy || !acceptedTerms) {
      setLocalError(
        'Please read and check both mandatory boxes to accept the Privacy Policy and Terms & Conditions.'
      );
      return;
    }

    setBusy(true);
    try {
      const { verificationSent } = await registerStudent(email, password, {
        fullName,
        collegeEmail: normalizeCollegeEmail(collegeEmail),
        rollNumber,
        department,
        academicYear,
        section,
        privacyPolicyAccepted: true,
        termsAccepted: true,
      });
      if (verificationSent) {
        setInfoMsg('Account created! Please check your personal/login email inbox and verify your account to continue.');
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setInfoMsg(null);
    if (!email.trim()) {
      setLocalError('Enter your registered email address first.');
      return;
    }
    setBusy(true);
    try {
      await sendResetEmail(email);
      setInfoMsg('Password reset link sent! Check your email inbox (and spam folder).');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not send password reset email.');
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
      await loginWithGoogle(portal);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Google sign-in was cancelled or failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (fullName.trim().length < 2 || rollNumber.trim().length < 3) {
      setLocalError('Please provide your full name and valid college roll number.');
      return;
    }
    if (!isValidCollegeEmail(collegeEmail)) {
      setLocalError('College Email must end with @sjcet.ac.in (e.g., 25g31a3105@sjcet.ac.in).');
      return;
    }
    if (!acceptedPrivacy || !acceptedTerms) {
      setLocalError(
        'Please read and check both mandatory boxes to accept the Privacy Policy and Terms & Conditions.'
      );
      return;
    }
    setBusy(true);
    try {
      await completeStudentProfile({
        fullName,
        collegeEmail: normalizeCollegeEmail(collegeEmail),
        rollNumber,
        department,
        academicYear,
        section,
        privacyPolicyAccepted: true,
        termsAccepted: true,
      });
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not save student profile.');
    } finally {
      setBusy(false);
    }
  };

  // Screen 1: Email Verification Gate
  if (user && needsEmailVerification) {
    return (
      <div className="min-h-screen bg-[#F1F5F9] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-slate-200/80 rounded-2xl shadow-lg overflow-hidden">
          <div className="h-1.5 bg-gradient-to-r from-[#172554] via-[#2563EB] to-[#0284C7]" />
          <div className="p-7 sm:p-8">
            <div className="flex items-center gap-3 mb-6">
              <CollegeLogo size="md" />
              <div>
                <h1 className="text-lg font-extrabold text-[#172554]">Verify Your Email</h1>
                <p className="text-xs text-slate-500">SJNEX Institutional Security Gate</p>
              </div>
            </div>

            <div className="bg-blue-50/80 border border-blue-200/80 rounded-xl p-4 mb-5 flex gap-3">
              <MailCheck className="w-5 h-5 text-[#2563EB] shrink-0 mt-0.5" />
              <div className="text-sm text-[#172554]">
                <p className="font-bold">Verification link sent to:</p>
                <p className="font-mono text-xs text-[#2563EB] mt-0.5 break-all">{user.email}</p>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                  Click the verification link in your inbox, then press the button below. Firestore security rules require a verified email before granting portal access.
                </p>
              </div>
            </div>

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
                    setLocalError('Email is not verified yet. Please click the link in your email inbox first.');
                  }
                } catch (err) {
                  setLocalError(err instanceof Error ? err.message : 'Unable to refresh status.');
                } finally {
                  setBusy(false);
                }
              }}
              className="w-full py-2.5 px-4 rounded-lg bg-[#174EA6] text-white text-sm font-semibold hover:bg-[#132B4F] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
              I've Verified My Email — Continue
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
              className="w-full py-2.5 px-4 rounded-lg border border-[#E2E8F0] text-[#0B1F3A] text-sm font-medium hover:bg-[#F4F7FB] transition-colors cursor-pointer disabled:opacity-60"
            >
              Resend Verification Email
            </button>

            <button
              type="button"
              onClick={() => void logout()}
              className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-rose-600 transition-colors cursor-pointer"
            >
              Sign Out &amp; Return to Login
            </button>
          </div>
          </div>
        </div>
      </div>
    );
  }

  // Screen 2: Complete Student Profile (for first-time verified users / Google sign-in)
  if (user && needsProfileCompletion) {
    return (
      <div className="min-h-screen bg-[#F1F5F9] flex items-center justify-center p-4">
        <div className="max-w-lg w-full bg-white border border-slate-200/80 rounded-2xl shadow-lg overflow-hidden">
          <div className="h-1.5 bg-gradient-to-r from-[#172554] via-[#2563EB] to-[#0284C7]" />
          <div className="p-7 sm:p-8">
          <div className="flex items-center gap-3 mb-6">
            <CollegeLogo size="md" />
            <div>
              <h1 className="text-lg font-extrabold text-[#172554]">Complete Student Registration</h1>
              <p className="text-xs text-slate-500">
                Signed in as <span className="font-mono text-[#2563EB] font-semibold">{user.email}</span>
              </p>
            </div>
          </div>

          <p className="text-xs text-slate-600 mb-5 leading-relaxed bg-[#F1F5F9] border border-slate-200/80 rounded-xl p-3.5">
            Your identity details are strictly isolated and visible only to you and authorized SJCET Management. Admin 1 and Admin 2 never see your personal details. Phone numbers are never collected.
          </p>

          {displayError && (
            <div className="mb-4 p-3 rounded-lg bg-[#DC2626]/10 border border-[#DC2626]/25 text-xs text-[#B91C1C]">
              {displayError}
            </div>
          )}

          <form onSubmit={handleCompleteProfile} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1.5">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g., B. Vaishnavi"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E2E8F0] focus:outline-none focus:ring-2 focus:ring-[#174EA6]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#172B4D] mb-1.5">
                College Email (<span className="font-mono">@sjcet.ac.in</span>)
              </label>
              <input
                type="email"
                required
                value={collegeEmail}
                onChange={(e) => setCollegeEmail(e.target.value)}
                placeholder="e.g., 25g31a3105@sjcet.ac.in"
                className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg border border-[#E2E8F0] focus:outline-none focus:ring-2 focus:ring-[#174EA6]"
              />
              <p className="text-[11px] text-[#64748B] mt-1">
                Stored separately from your personal login email ({user.email}) and visible only to SJCET Management.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#172B4D] mb-1.5">Roll Number</label>
                <input
                  type="text"
                  required
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value)}
                  placeholder="e.g., 25G31A3105"
                  className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg border border-[#E2E8F0] focus:outline-none focus:ring-2 focus:ring-[#174EA6]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#172B4D] mb-1.5">Academic Year</label>
                <select
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E2E8F0] bg-white focus:outline-none focus:ring-2 focus:ring-[#174EA6]"
                >
                  {ACADEMIC_YEARS.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#172B4D] mb-1.5">Department</label>
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E2E8F0] bg-white focus:outline-none focus:ring-2 focus:ring-[#174EA6]"
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#172B4D] mb-1.5">Section</label>
                <select
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E2E8F0] bg-white focus:outline-none focus:ring-2 focus:ring-[#174EA6]"
                >
                  {SECTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-[#F4F7FB] border border-[#E2E8F0] space-y-2.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#0B1F3A]">
                Mandatory Institutional Policy Acceptance
              </p>
              <label className="flex items-start gap-2.5 text-xs text-[#172B4D] leading-relaxed cursor-pointer">
                <input
                  type="checkbox"
                  required
                  checked={acceptedPrivacy}
                  onChange={(e) => setAcceptedPrivacy(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-[#CBD5E1] text-[#174EA6] focus:ring-[#174EA6] shrink-0 cursor-pointer"
                />
                <span>
                  I have read and accept the{' '}
                  <button
                    type="button"
                    onClick={() => openLegalPage('privacy', 'Back to Registration')}
                    className="font-semibold text-[#174EA6] underline hover:text-[#0B1F3A] cursor-pointer"
                  >
                    Privacy Policy
                  </button>{' '}
                  (Management-only identity visibility).
                </span>
              </label>
              <label className="flex items-start gap-2.5 text-xs text-[#172B4D] leading-relaxed cursor-pointer">
                <input
                  type="checkbox"
                  required
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-[#CBD5E1] text-[#174EA6] focus:ring-[#174EA6] shrink-0 cursor-pointer"
                />
                <span>
                  I have read and agree to the{' '}
                  <button
                    type="button"
                    onClick={() => openLegalPage('terms', 'Back to Registration')}
                    className="font-semibold text-[#174EA6] underline hover:text-[#0B1F3A] cursor-pointer"
                  >
                    Terms &amp; Conditions
                  </button>
                  , including the Student Misuse &amp; Disciplinary Actions policy.
                </span>
              </label>
            </div>

            <div className="pt-2 flex items-center gap-3">
              <button
                type="submit"
                disabled={busy || !acceptedPrivacy || !acceptedTerms}
                className="flex-1 py-2.5 px-4 rounded-lg bg-[#174EA6] text-white text-sm font-semibold hover:bg-[#132B4F] transition-colors cursor-pointer disabled:opacity-60"
              >
                {busy ? 'Saving Profile...' : 'Save & Enter Student Portal'}
              </button>
              <button
                type="button"
                onClick={() => void logout()}
                className="px-4 py-2.5 rounded-lg border border-[#E2E8F0] text-sm font-medium text-[#64748B] hover:bg-[#F4F7FB] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
          </div>
        </div>
      </div>
    );
  }

  // Screen 3: Primary Login / Student Registration / Password Reset
  return (
    <div className="min-h-screen bg-[#F1F5F9] flex flex-col">
      <div className="px-4 sm:px-8 py-3.5 bg-white/95 backdrop-blur-sm border-b border-slate-200/80 flex items-center justify-between shadow-2xs">
        <button
          type="button"
          onClick={onBackToLanding}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#172554] hover:text-[#2563EB] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Home
        </button>
        <div className="flex items-center gap-2.5">
          <CollegeLogo size="sm" />
          <span className="text-sm font-extrabold text-[#172554]">SJNEX · SJCET Yemmiganur</span>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="max-w-lg w-full bg-white border border-slate-200/80 rounded-2xl shadow-xl overflow-hidden">
          {/* Portal-Matched Accent Top Strip */}
          <div className={`h-2 ${portalMeta.stripClass}`} />

          {/* 4 Separate Dedicated Portal Tabs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 bg-[#172554] p-1.5 gap-1.5">
            {(
              [
                { id: 'student', label: 'Student', icon: <GraduationCap className="w-4 h-4 shrink-0" /> },
                { id: 'admin1', label: 'Admin 1', icon: <ClipboardCheck className="w-4 h-4 shrink-0" /> },
                { id: 'admin2', label: 'Admin 2', icon: <Building2 className="w-4 h-4 shrink-0" /> },
                { id: 'management', label: 'Management', icon: <ShieldCheck className="w-4 h-4 shrink-0" /> },
              ] as const
            ).map((tab) => {
              const active = portal === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setPortal(tab.id);
                    if (tab.id !== 'student') {
                      setMode('login');
                    }
                    setLocalError(null);
                    setInfoMsg(null);
                    clearAuthError();
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-xs font-bold transition-all duration-150 cursor-pointer whitespace-nowrap ${
                    active
                      ? PORTAL_META[tab.id].activeTabClass
                      : 'text-blue-100/80 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="p-6 sm:p-8">
            <div className="mb-6">
              <h1 className="text-xl font-extrabold text-[#172554]">
                {mode === 'reset'
                  ? 'Reset Your Password'
                  : portal === 'student' && mode === 'register'
                    ? 'Student Account Registration'
                    : portalMeta.heading}
              </h1>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                {mode === 'reset'
                  ? 'Enter your registered login email address to receive a Firebase password reset link.'
                  : portal === 'student' && mode === 'register'
                    ? 'Log in with your personal Gmail (for verification) while storing your @sjcet.ac.in College Email separately.'
                    : portalMeta.subtitle}
              </p>
            </div>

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

            {mode === 'reset' ? (
              <form onSubmit={handleReset} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#172B4D] mb-1.5">
                    Registered Login Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="yourname@gmail.com"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E2E8F0] focus:outline-none focus:ring-2 focus:ring-[#174EA6]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#174EA6] text-white text-sm font-semibold hover:bg-[#132B4F] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <KeyRound className="w-4 h-4" />
                  {busy ? 'Sending Link...' : 'Send Reset Link'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setLocalError(null);
                    setInfoMsg(null);
                  }}
                  className="w-full py-2 text-xs font-semibold text-[#174EA6] hover:underline cursor-pointer"
                >
                  Return to Sign In
                </button>
              </form>
            ) : mode === 'register' && portal === 'student' ? (
              <form onSubmit={handleRegister} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#172B4D] mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., B. Vaishnavi"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E2E8F0] focus:outline-none focus:ring-2 focus:ring-[#174EA6]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#172B4D] mb-1">Roll Number</label>
                    <input
                      type="text"
                      required
                      value={rollNumber}
                      onChange={(e) => setRollNumber(e.target.value)}
                      placeholder="25G31A3105"
                      className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-[#E2E8F0] focus:outline-none focus:ring-2 focus:ring-[#174EA6]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#172B4D] mb-1">Academic Year</label>
                    <select
                      value={academicYear}
                      onChange={(e) => setAcademicYear(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] bg-white focus:outline-none focus:ring-2 focus:ring-[#174EA6]"
                    >
                      {ACADEMIC_YEARS.map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label className="block text-xs font-semibold text-[#172B4D] mb-1">Department</label>
                    <select
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] bg-white focus:outline-none focus:ring-2 focus:ring-[#174EA6]"
                    >
                      {DEPARTMENTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#172B4D] mb-1">Section</label>
                    <select
                      value={section}
                      onChange={(e) => setSection(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] bg-white focus:outline-none focus:ring-2 focus:ring-[#174EA6]"
                    >
                      {SECTIONS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172B4D] mb-1">
                    College Email (<span className="font-mono">@sjcet.ac.in</span>)
                  </label>
                  <input
                    type="email"
                    required
                    value={collegeEmail}
                    onChange={(e) => setCollegeEmail(e.target.value)}
                    placeholder="25g31a3105@sjcet.ac.in"
                    className="w-full px-3.5 py-2 text-sm font-mono rounded-lg border border-[#E2E8F0] focus:outline-none focus:ring-2 focus:ring-[#174EA6]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172B4D] mb-1">
                    Personal / Login Email (for Sign-In & Verification)
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="yourname@gmail.com"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E2E8F0] focus:outline-none focus:ring-2 focus:ring-[#174EA6]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172B4D] mb-1">Password</label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full px-3.5 py-2 pr-10 text-sm rounded-lg border border-[#E2E8F0] focus:outline-none focus:ring-2 focus:ring-[#174EA6]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0B1F3A] cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172B4D] mb-1">Confirm Password</label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#E2E8F0] focus:outline-none focus:ring-2 focus:ring-[#174EA6]"
                  />
                </div>

                <div className="p-3.5 rounded-lg bg-[#F4F7FB] border border-[#E2E8F0] space-y-2.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#0B1F3A]">
                    Mandatory Acceptance (Read Before Registering)
                  </p>
                  <label className="flex items-start gap-2.5 text-xs text-[#172B4D] leading-relaxed cursor-pointer">
                    <input
                      type="checkbox"
                      required
                      checked={acceptedPrivacy}
                      onChange={(e) => setAcceptedPrivacy(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded border-[#CBD5E1] text-[#174EA6] focus:ring-[#174EA6] shrink-0 cursor-pointer"
                    />
                    <span>
                      I have read and accept the{' '}
                      <button
                        type="button"
                        onClick={() => openLegalPage('privacy', 'Back to Registration')}
                        className="font-semibold text-[#174EA6] underline hover:text-[#0B1F3A] cursor-pointer"
                      >
                        Privacy Policy
                      </button>
                      .
                    </span>
                  </label>
                  <label className="flex items-start gap-2.5 text-xs text-[#172B4D] leading-relaxed cursor-pointer">
                    <input
                      type="checkbox"
                      required
                      checked={acceptedTerms}
                      onChange={(e) => setAcceptedTerms(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded border-[#CBD5E1] text-[#174EA6] focus:ring-[#174EA6] shrink-0 cursor-pointer"
                    />
                    <span>
                      I have read and agree to the{' '}
                      <button
                        type="button"
                        onClick={() => openLegalPage('terms', 'Back to Registration')}
                        className="font-semibold text-[#174EA6] underline hover:text-[#0B1F3A] cursor-pointer"
                      >
                        Terms &amp; Conditions
                      </button>{' '}
                      and Student Misuse &amp; Disciplinary Policy.
                    </span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={busy || !acceptedPrivacy || !acceptedTerms}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#174EA6] text-white text-sm font-semibold hover:bg-[#132B4F] transition-colors cursor-pointer disabled:opacity-60"
                >
                  {busy ? 'Creating Account...' : 'Create Student Account'}
                </button>

                <p className="text-center text-xs text-[#64748B] pt-1">
                  Already registered?{' '}
                  <button
                    type="button"
                    onClick={() => setMode('login')}
                    className="font-semibold text-[#174EA6] hover:underline cursor-pointer"
                  >
                    Sign In
                  </button>
                </p>
              </form>
            ) : (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#172B4D] mb-1.5">
                    {portalMeta.emailLabel}
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={portalMeta.emailPlaceholder}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E2E8F0] focus:outline-none focus:ring-2 focus:ring-[#174EA6]"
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
                      className="text-xs font-medium text-[#174EA6] hover:underline cursor-pointer"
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
                      placeholder="Enter your password"
                      className="w-full px-3.5 py-2.5 pr-10 text-sm rounded-lg border border-[#E2E8F0] focus:outline-none focus:ring-2 focus:ring-[#174EA6]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0B1F3A] cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className={`w-full py-2.5 px-4 rounded-xl text-sm font-bold shadow-xs transition-all duration-150 cursor-pointer disabled:opacity-60 ${portalMeta.submitClass}`}
                >
                  {busy ? 'Verifying Credentials...' : portalMeta.ctaLabel}
                </button>

                <div className="relative py-2">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-[#E2E8F0]" />
                  </div>
                  <div className="relative flex justify-center text-xs">
                    <span className="bg-white px-3 text-[#64748B]">or continue with</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGoogle}
                  className="w-full py-2.5 px-4 rounded-lg border border-[#E2E8F0] bg-white text-[#172B4D] text-sm font-semibold hover:bg-[#F4F7FB] transition-colors flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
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
                  Sign In with Google ({portalMeta.shortLabel})
                </button>

                {portal === 'student' ? (
                  <p className="text-center text-xs text-[#64748B] pt-1">
                    New student at SJCET?{' '}
                    <button
                      type="button"
                      onClick={() => setMode('register')}
                      className="font-semibold text-[#174EA6] hover:underline cursor-pointer"
                    >
                      Register Student Account
                    </button>
                  </p>
                ) : (
                  <p className="text-xs text-[#64748B] bg-[#F4F7FB] border border-[#E2E8F0] rounded-lg p-3 leading-relaxed">
                    {portalMeta.notice}
                  </p>
                )}
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
