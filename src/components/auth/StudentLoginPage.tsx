import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  ArrowLeft,
  GraduationCap,
  KeyRound,
  AlertCircle,
  CheckCircle2,
  Shield,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLegalNavigation } from '../../context/LegalContext';
import {
  ACADEMIC_YEARS,
  DEPARTMENTS,
  SECTIONS,
  isValidCollegeEmail,
  normalizeCollegeEmail,
} from '../../types/sjnex';
import { CollegeLogo } from '../common/BrandAssets';
import { VerifyEmailGate } from './VerifyEmailGate';

interface StudentLoginPageProps {
  initialMode?: 'login' | 'register';
  guardMessage?: string | null;
  onBackToHome: () => void;
}

export const StudentLoginPage: React.FC<StudentLoginPageProps> = ({
  initialMode = 'login',
  guardMessage,
  onBackToHome,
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
    completeStudentProfile,
    logout,
  } = useAuth();
  const { openLegalPage } = useLegalNavigation();

  const [mode, setMode] = useState<'login' | 'register' | 'reset'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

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

  const displayError = localError || authError || guardMessage;

  if (user && needsEmailVerification) {
    return <VerifyEmailGate portal="student" />;
  }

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

  if (user && needsProfileCompletion) {
    return (
      <div className="min-h-screen bg-[#EBF1F9] flex items-center justify-center p-4">
        <div className="max-w-lg w-full bg-white border border-[#32A9D6]/30 rounded-2xl shadow-xl overflow-hidden">
          <div className="h-1.5 bg-[linear-gradient(to_right,#356AE6,#32A9D6,#16A765,#E6B800,#ED8533,#E53950,#E83E8C)]" />
          <div className="p-7 sm:p-8">
            <div className="flex items-center gap-3 mb-6">
              <CollegeLogo size="md" />
              <div>
                <h1 className="text-lg font-extrabold text-[#356AE6]">Complete Student Registration</h1>
                <p className="text-xs text-[#475569]">
                  Signed in as <span className="font-mono text-[#16A765] font-semibold">{user.email}</span>
                </p>
              </div>
            </div>

            <p className="text-xs text-[#1B7CA0] mb-5 leading-relaxed bg-[#32A9D6]/12 border border-[#32A9D6]/35 rounded-xl p-3.5">
              Your identity details are strictly isolated and visible only to you and authorized SJCET Management. Branch HODs/Coordinators and the Principal never see your personal details.
            </p>

            {displayError && (
              <div className="mb-4 p-3 rounded-lg bg-[#E53950]/10 border border-[#E53950]/30 text-xs font-medium text-[#B32438]">
                {displayError}
              </div>
            )}

            <form onSubmit={handleCompleteProfile} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#1E293B] mb-1.5">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g., B. Vaishnavi"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#D4E0F0] focus:outline-none focus:ring-2 focus:ring-[#32A9D6]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E293B] mb-1.5">
                  College Email (<span className="font-mono">@sjcet.ac.in</span>)
                </label>
                <input
                  type="email"
                  required
                  value={collegeEmail}
                  onChange={(e) => setCollegeEmail(e.target.value)}
                  placeholder="e.g., 25g31a3105@sjcet.ac.in"
                  className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg border border-[#D4E0F0] focus:outline-none focus:ring-2 focus:ring-[#32A9D6]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#1E293B] mb-1.5">Roll Number</label>
                  <input
                    type="text"
                    required
                    value={rollNumber}
                    onChange={(e) => setRollNumber(e.target.value)}
                    placeholder="e.g., 25G31A3105"
                    className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg border border-[#D4E0F0] focus:outline-none focus:ring-2 focus:ring-[#32A9D6]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1E293B] mb-1.5">Academic Year</label>
                  <select
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#D4E0F0] bg-white focus:outline-none focus:ring-2 focus:ring-[#32A9D6]"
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
                  <label className="block text-xs font-semibold text-[#1E293B] mb-1.5">Department</label>
                  <select
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#D4E0F0] bg-white focus:outline-none focus:ring-2 focus:ring-[#32A9D6]"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1E293B] mb-1.5">Section</label>
                  <select
                    value={section}
                    onChange={(e) => setSection(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#D4E0F0] bg-white focus:outline-none focus:ring-2 focus:ring-[#32A9D6]"
                  >
                    {SECTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-[#EBF1F9] border border-[#32A9D6]/25 space-y-2.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#356AE6]">
                  Mandatory Institutional Policy Acceptance
                </p>
                <label className="flex items-start gap-2.5 text-xs text-[#1E293B] leading-relaxed cursor-pointer">
                  <input
                    type="checkbox"
                    required
                    checked={acceptedPrivacy}
                    onChange={(e) => setAcceptedPrivacy(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-[#B8CCE6] accent-[#356AE6] shrink-0 cursor-pointer"
                  />
                  <span>
                    I have read and accept the{' '}
                    <button
                      type="button"
                      onClick={() => openLegalPage('privacy', 'Back to Registration')}
                      className="font-semibold text-[#16A765] underline hover:text-[#356AE6] cursor-pointer"
                    >
                      Privacy Policy
                    </button>
                    .
                  </span>
                </label>
                <label className="flex items-start gap-2.5 text-xs text-[#1E293B] leading-relaxed cursor-pointer">
                  <input
                    type="checkbox"
                    required
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-[#B8CCE6] accent-[#356AE6] shrink-0 cursor-pointer"
                  />
                  <span>
                    I have read and agree to the{' '}
                    <button
                      type="button"
                      onClick={() => openLegalPage('terms', 'Back to Registration')}
                      className="font-semibold text-[#16A765] underline hover:text-[#356AE6] cursor-pointer"
                    >
                      Terms &amp; Conditions
                    </button>
                    , including the Student Misuse &amp; Disciplinary Policy.
                  </span>
                </label>
              </div>

              <div className="pt-2 flex items-center gap-3">
                <button
                  type="submit"
                  disabled={busy || !acceptedPrivacy || !acceptedTerms}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-[linear-gradient(135deg,#356AE6,#32A9D6)] text-white text-sm font-bold hover:opacity-90 transition-all shadow-sm cursor-pointer disabled:opacity-60"
                >
                  {busy ? 'Saving Profile...' : 'Save & Enter Student Dashboard'}
                </button>
                <button
                  type="button"
                  onClick={() => void logout('/student-login')}
                  className="px-4 py-2.5 rounded-xl border border-[#D4E0F0] text-sm font-medium text-[#334155] hover:bg-[#EBF1F9] cursor-pointer"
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
      await loginWithEmail(email, password, 'student');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to sign in.');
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
        setInfoMsg('Account created! Please check your email inbox and verify your account to continue.');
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
      setLocalError('Enter your registered student email address first.');
      return;
    }
    setBusy(true);
    try {
      await sendResetEmail(email);
      setInfoMsg('Password reset link sent! Check your email inbox and spam folder.');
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
      await loginWithGoogle('student');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#EBF1F9] flex flex-col">
      <div className="h-1 bg-[linear-gradient(to_right,#356AE6,#32A9D6,#16A765,#E6B800,#ED8533,#E53950,#E83E8C)]" />
      <header className="px-4 sm:px-8 py-3.5 bg-[linear-gradient(135deg,#356AE6,#32A9D6)] text-white border-b border-white/20 flex items-center justify-between shadow-sm">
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
            BrightMove · Student Login
          </span>
        </div>
      </header>

      <div className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="max-w-lg w-full bg-white border border-[#32A9D6]/30 rounded-2xl shadow-xl overflow-hidden">
          <div className="bg-[linear-gradient(135deg,#356AE6_0%,#32A9D6_55%,#E83E8C_100%)] px-6 py-5 text-white flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-white/15 border border-white/30 flex items-center justify-center">
                <GraduationCap className="w-6 h-6 text-[#F2C94C]" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-[#F2C94C]">
                  Independent Student Portal
                </p>
                <h1 className="text-xl font-extrabold tracking-tight">
                  {mode === 'reset'
                    ? 'Reset Student Password'
                    : mode === 'register'
                      ? 'Student Account Registration'
                      : 'Student Sign In'}
                </h1>
              </div>
            </div>
            <span className="hidden sm:inline-block text-[11px] font-mono bg-white/15 border border-white/20 px-2.5 py-1 rounded-lg">
              /student-login
            </span>
          </div>

          <div className="p-6 sm:p-8">
            <p className="text-xs text-[#334155] mb-5 leading-relaxed">
              {mode === 'reset'
                ? 'Enter your registered personal login email to receive a Firebase password reset link.'
                : mode === 'register'
                  ? 'Register with your personal Gmail for login and your official @sjcet.ac.in email for Management verification.'
                  : 'Sign in exclusively to the SJCET Student Grievance Portal to file and track your complaints.'}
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
                    Registered Personal Login Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="yourname@gmail.com"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#D4E0F0] focus:outline-none focus:ring-2 focus:ring-[#32A9D6]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 px-4 rounded-xl bg-[linear-gradient(135deg,#356AE6,#32A9D6)] text-white text-sm font-bold hover:opacity-90 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <KeyRound className="w-4 h-4" />
                  {busy ? 'Sending Reset Link...' : 'Send Password Reset Link'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setLocalError(null);
                    setInfoMsg(null);
                  }}
                  className="w-full py-2 text-xs font-semibold text-[#16A765] hover:text-[#356AE6] hover:underline cursor-pointer"
                >
                  Return to Student Sign In
                </button>
              </form>
            ) : mode === 'register' ? (
              <form onSubmit={handleRegister} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#1E293B] mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., B. Vaishnavi"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#D4E0F0] focus:outline-none focus:ring-2 focus:ring-[#32A9D6]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">Roll Number</label>
                    <input
                      type="text"
                      required
                      value={rollNumber}
                      onChange={(e) => setRollNumber(e.target.value)}
                      placeholder="25G31A3105"
                      className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-[#D4E0F0] focus:outline-none focus:ring-2 focus:ring-[#32A9D6]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">Academic Year</label>
                    <select
                      value={academicYear}
                      onChange={(e) => setAcademicYear(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-[#D4E0F0] bg-white focus:outline-none focus:ring-2 focus:ring-[#32A9D6]"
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
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">Department</label>
                    <select
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-[#D4E0F0] bg-white focus:outline-none focus:ring-2 focus:ring-[#32A9D6]"
                    >
                      {DEPARTMENTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">Section</label>
                    <select
                      value={section}
                      onChange={(e) => setSection(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-[#D4E0F0] bg-white focus:outline-none focus:ring-2 focus:ring-[#32A9D6]"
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
                  <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                    College Email (<span className="font-mono">@sjcet.ac.in</span>)
                  </label>
                  <input
                    type="email"
                    required
                    value={collegeEmail}
                    onChange={(e) => setCollegeEmail(e.target.value)}
                    placeholder="25g31a3105@sjcet.ac.in"
                    className="w-full px-3.5 py-2 text-sm font-mono rounded-lg border border-[#D4E0F0] focus:outline-none focus:ring-2 focus:ring-[#32A9D6]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                    Personal / Login Email (for Sign-In &amp; Verification)
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="yourname@gmail.com"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#D4E0F0] focus:outline-none focus:ring-2 focus:ring-[#32A9D6]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1E293B] mb-1">Password</label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full px-3.5 py-2 pr-10 text-sm rounded-lg border border-[#D4E0F0] focus:outline-none focus:ring-2 focus:ring-[#32A9D6]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#475569] hover:text-[#356AE6] cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1E293B] mb-1">Confirm Password</label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#D4E0F0] focus:outline-none focus:ring-2 focus:ring-[#32A9D6]"
                  />
                </div>

                <div className="p-3.5 rounded-lg bg-[#EBF1F9] border border-[#32A9D6]/25 space-y-2.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#356AE6]">
                    Mandatory Acceptance
                  </p>
                  <label className="flex items-start gap-2.5 text-xs text-[#1E293B] leading-relaxed cursor-pointer">
                    <input
                      type="checkbox"
                      required
                      checked={acceptedPrivacy}
                      onChange={(e) => setAcceptedPrivacy(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded border-[#B8CCE6] accent-[#356AE6] shrink-0 cursor-pointer"
                    />
                    <span>
                      I have read and accept the{' '}
                      <button
                        type="button"
                        onClick={() => openLegalPage('privacy', 'Back to Registration')}
                        className="font-semibold text-[#16A765] underline hover:text-[#356AE6] cursor-pointer"
                      >
                        Privacy Policy
                      </button>
                      .
                    </span>
                  </label>
                  <label className="flex items-start gap-2.5 text-xs text-[#1E293B] leading-relaxed cursor-pointer">
                    <input
                      type="checkbox"
                      required
                      checked={acceptedTerms}
                      onChange={(e) => setAcceptedTerms(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded border-[#B8CCE6] accent-[#356AE6] shrink-0 cursor-pointer"
                    />
                    <span>
                      I agree to the{' '}
                      <button
                        type="button"
                        onClick={() => openLegalPage('terms', 'Back to Registration')}
                        className="font-semibold text-[#16A765] underline hover:text-[#356AE6] cursor-pointer"
                      >
                        Terms &amp; Conditions
                      </button>{' '}
                      and Disciplinary Policy.
                    </span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={busy || !acceptedPrivacy || !acceptedTerms}
                  className="w-full py-2.5 px-4 rounded-xl bg-[linear-gradient(135deg,#356AE6,#32A9D6)] text-white text-sm font-bold hover:opacity-90 transition-all shadow-sm cursor-pointer disabled:opacity-60"
                >
                  {busy ? 'Creating Student Account...' : 'Create Student Account'}
                </button>

                <p className="text-center text-xs text-[#334155] pt-1">
                  Already registered?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setLocalError(null);
                    }}
                    className="font-semibold text-[#16A765] hover:text-[#356AE6] hover:underline cursor-pointer"
                  >
                    Sign In
                  </button>
                </p>
              </form>
            ) : (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#1E293B] mb-1.5">
                    Personal / Login Email (Gmail)
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="yourname@gmail.com"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#D4E0F0] focus:outline-none focus:ring-2 focus:ring-[#356AE6]/30 focus:border-[#356AE6]"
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
                      placeholder="Enter your password"
                      className="w-full px-3.5 py-2.5 pr-10 text-sm rounded-lg border border-[#D4E0F0] focus:outline-none focus:ring-2 focus:ring-[#356AE6]/30 focus:border-[#356AE6]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#475569] hover:text-[#356AE6] cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 px-4 rounded-xl bg-[linear-gradient(135deg,#356AE6,#32A9D6)] text-white text-sm font-bold hover:opacity-90 transition-all shadow-sm cursor-pointer disabled:opacity-60"
                >
                  {busy ? 'Signing In...' : 'Sign In to Student Dashboard'}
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
                  onClick={handleGoogle}
                  className="w-full py-2.5 px-4 rounded-xl border border-[#32A9D6]/40 bg-white text-[#1E293B] text-sm font-semibold hover:bg-[#32A9D6]/8 transition-colors flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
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
                  Continue with Google (Student)
                </button>

                <p className="text-center text-xs text-[#334155] pt-1">
                  New student at SJCET?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setLocalError(null);
                    }}
                    className="font-semibold text-[#16A765] hover:text-[#356AE6] hover:underline cursor-pointer"
                  >
                    Register Student Account
                  </button>
                </p>

                <div className="p-3 rounded-xl bg-[#32A9D6]/12 border border-[#32A9D6]/35 text-[11px] text-[#1B7CA0] flex items-start gap-2">
                  <Shield className="w-4 h-4 text-[#32A9D6] shrink-0 mt-0.5" />
                  <span>
                    Student accounts are strictly isolated from Branch HOD/Coordinator, Principal, and Management dashboards by Firestore Security Rules.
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
