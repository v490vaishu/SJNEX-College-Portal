import React from 'react';
import {
  ArrowLeft,
  Bell,
  CheckCircle2,
  Database,
  FileText,
  Lock,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  EyeOff,
} from 'lucide-react';
import { LEGAL_POLICY_VERSION } from '../../types/sjnex';
import { CollegeLogo } from '../common/BrandAssets';

interface PrivacyPolicyPageProps {
  returnLabel: string;
  onBack: () => void;
  onSwitchToTerms: () => void;
}

export const PrivacyPolicyPage: React.FC<PrivacyPolicyPageProps> = ({
  returnLabel,
  onBack,
  onSwitchToTerms,
}) => {
  return (
    <div className="min-h-screen bg-[#F1F5F9] text-slate-800 flex flex-col">
      {/* Top Institutional Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#172554] hover:text-[#2563EB] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span className="truncate">{returnLabel}</span>
          </button>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={onSwitchToTerms}
              className="px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-[#172554] hover:bg-[#F1F5F9] transition-colors cursor-pointer whitespace-nowrap"
            >
              Terms &amp; Conditions
            </button>
            <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-slate-200">
              <CollegeLogo size="sm" />
              <span className="text-xs font-extrabold text-[#172554]">SJNEX</span>
            </div>
          </div>
        </div>
      </header>

      {/* Navy Hero Banner */}
      <section className="bg-gradient-to-r from-[#0F172A] via-[#172554] to-[#1D4ED8] text-white border-b border-[#FEF3C7]/25">
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-11 h-11 rounded-xl bg-white/10 border border-[#FEF3C7]/35 text-[#FEF3C7] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#FEF3C7]">
                St. John&apos;s College of Engineering and Technology (SJCET)
              </p>
              <p className="text-xs text-slate-300">
                SJNEX – Smart College Complaint Management &amp; Resolution System
              </p>
            </div>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
            Privacy Policy
          </h1>
          <p className="text-sm sm:text-base text-slate-200 mt-3 max-w-3xl leading-relaxed">
            This Privacy Policy explains what student information is collected in SJNEX, why it is
            needed, how it is isolated and protected at the database level, and who is authorized to
            view it across SJCET Yemmiganur.
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-5 text-xs text-slate-200">
            <span>
              <strong className="text-[#FEF3C7]">Policy Version:</strong> {LEGAL_POLICY_VERSION}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="text-[#FEF3C7]">Institution:</strong> SJCET, Yemmiganur, Andhra Pradesh
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="text-[#FEF3C7]">Access Guarantee:</strong> Management-Only Student Identity
            </span>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="flex-1 max-w-[1120px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Quick Navigation Sidebar */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
            <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-sm">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#172554] mb-3">
                Policy Sections
              </h2>
              <nav className="space-y-1 text-xs font-medium">
                {[
                  { id: 'collected', label: '1. Student Information Collected & Why' },
                  { id: 'storage', label: '2. Storage & Database Protection' },
                  { id: 'management-only', label: '3. Management-Only Identity Access' },
                  { id: 'admin-isolation', label: '4. Zero Access for Admin 1 & Admin 2' },
                  { id: 'workflow-records', label: '5. Complaints, Notifications & Audit Logs' },
                  { id: 'usage-rights', label: '6. How Student Data Is Used & Protected' },
                ].map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    className="block px-3 py-2 rounded-xl text-slate-700 hover:bg-[#F1F5F9] hover:text-[#2563EB] transition-colors"
                  >
                    {item.label}
                  </a>
                ))}
              </nav>
            </div>

            <div className="bg-gradient-to-br from-[#172554] to-[#1E3A8A] text-white border border-white/10 rounded-2xl p-5 shadow-md space-y-2.5">
              <div className="flex items-center gap-2 text-[#FEF3C7] text-xs font-bold">
                <Lock className="w-4 h-4 shrink-0" />
                Core Confidentiality Promise
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">
                Admin 1 and Admin 2 resolve campus issues using only the ticket number, category,
                location, and issue description. They can never view your name, roll number, or email
                address.
              </p>
              <button
                type="button"
                onClick={onSwitchToTerms}
                className="w-full mt-2 py-2.5 px-3 rounded-xl bg-[#FEF3C7] text-[#172554] text-xs font-bold hover:bg-amber-200 transition-colors cursor-pointer"
              >
                Read Terms &amp; Conditions
              </button>
            </div>
          </aside>

          {/* Policy Document Body */}
          <div className="lg:col-span-8 space-y-6">
            {/* Section 1 */}
            <section
              id="collected"
              className="bg-white border border-slate-200/80 rounded-2xl p-6 sm:p-7 shadow-sm scroll-mt-24"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-[#2563EB]/10 text-[#2563EB] flex items-center justify-center shrink-0">
                  <UserCheck className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-[#172554]">
                  1. What Student Information Is Collected and Why
                </h2>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed mb-4">
                SJNEX collects only the minimum institutional information needed to verify that a
                complaint is filed by a genuine student of St. John&apos;s College of Engineering and
                Technology (SJCET) and to maintain accountability:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                {[
                  {
                    field: 'Full Name & Roll Number',
                    why: 'Verifies authentic SJCET student enrollment for Management review when required.',
                  },
                  {
                    field: 'College Email (@sjcet.ac.in)',
                    why: 'Confirms official institutional identity separately from personal login credentials.',
                  },
                  {
                    field: 'Personal / Login Email (Gmail)',
                    why: 'Used strictly for Firebase Authentication, email verification, and password recovery.',
                  },
                  {
                    field: 'Department, Academic Year & Section',
                    why: 'Provides institutional context for Management governance and campus accountability.',
                  },
                  {
                    field: 'Policy Acceptance Record',
                    why: 'Records confirmation and server timestamp that Privacy Policy and Terms were accepted.',
                  },
                  {
                    field: 'Complaint Details (No PII)',
                    why: 'Title, category, campus location, description, and text evidence notes to resolve the issue.',
                  },
                ].map((row) => (
                  <div
                    key={row.field}
                    className="p-3.5 rounded-xl bg-[#F1F5F9]/80 border border-slate-200/80"
                  >
                    <p className="text-xs font-bold text-[#172554]">{row.field}</p>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{row.why}</p>
                  </div>
                ))}
              </div>
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-xs text-emerald-800">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                <span>
                  <strong>Data Minimization Commitment:</strong> Phone numbers, residential
                  addresses, financial details, and uploaded personal media files are{' '}
                  <strong>never collected</strong> anywhere on the SJNEX platform.
                </span>
              </div>
            </section>

            {/* Section 2 */}
            <section
              id="storage"
              className="bg-white border border-slate-200/80 rounded-2xl p-6 sm:p-7 shadow-sm scroll-mt-24"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-[#0F766E]/10 text-[#0F766E] flex items-center justify-center shrink-0">
                  <Database className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-[#172554]">
                  2. How Personal Information Is Stored and Protected
                </h2>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed mb-4">
                SJNEX uses a split-collection privacy architecture powered by Firebase Authentication
                and Cloud Firestore with strict server-side Security Rules:
              </p>
              <ul className="space-y-2.5 text-sm text-slate-700">
                {[
                  'Encrypted Transmission & Verified Sessions: All portal traffic uses HTTPS encryption, and Firestore access requires verified Firebase Authentication sessions.',
                  'Separated Identity Storage: Student profiles (users) and ticket-to-student identity mappings (complaintPrivateLinks) are physically separated from operational complaint records.',
                  'Zero-PII Complaint Documents: The complaints and complaintHistory collections store only the ticket ID, issue category, location, description, and resolution status—never student names, roll numbers, or emails.',
                  'Role-Based Access Control (RBAC): Authoritative roles are verified server-side via Firestore Security Rules, mathematically preventing self-escalation to staff or management roles.',
                ].map((point) => (
                  <li key={point} className="flex items-start gap-2.5 leading-relaxed">
                    <CheckCircle2 className="w-4 h-4 text-[#0F766E] shrink-0 mt-1" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Section 3 */}
            <section
              id="management-only"
              className="bg-white border border-amber-300/80 rounded-2xl p-6 sm:p-7 shadow-sm scroll-mt-24"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] text-[#172554] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-[#172554]">
                  3. Student Identity Details Accessible Only to Management
                </h2>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">
                Student identity information—including Full Name, Roll Number, College Email
                (<span className="font-mono text-xs">@sjcet.ac.in</span>), Personal Login Email,
                Department, Academic Year, and Section—is strictly restricted to{' '}
                <strong>authorized SJCET Management</strong> (and to the individual student when
                viewing their own profile).
              </p>
              <p className="text-sm text-slate-700 leading-relaxed mt-3">
                Management accesses student identity details solely for legitimate institutional
                governance, verifying genuine student complaints when escalation or clarification is
                necessary, and addressing serious misuse or disciplinary violations in accordance with
                college regulations.
              </p>
            </section>

            {/* Section 4 */}
            <section
              id="admin-isolation"
              className="bg-gradient-to-br from-[#0F172A] via-[#172554] to-[#1E3A8A] text-white border border-[#FEF3C7]/25 rounded-2xl p-6 sm:p-7 shadow-md scroll-mt-24"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] text-[#172554] flex items-center justify-center shrink-0">
                  <EyeOff className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-white">
                  4. Admin 1 and Admin 2 Never Access Student Personal Information
                </h2>
              </div>
              <p className="text-sm text-slate-200 leading-relaxed">
                To ensure impartial, bias-free campus complaint resolution,{' '}
                <strong className="text-[#FEF3C7]">
                  Admin 1 and Admin 2 must never access student personal information
                </strong>
                . This protection is not merely hidden in the user interface—it is enforced directly
                by Cloud Firestore Security Rules:
              </p>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-200">
                <li className="flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-[#FEF3C7] shrink-0 mt-1" />
                  <span>
                    Any attempt by Admin 1 or Admin 2 to read the <span className="font-mono text-xs text-[#FEF3C7]">users</span> or{' '}
                    <span className="font-mono text-xs text-[#FEF3C7]">complaintPrivateLinks</span>{' '}
                    collections is automatically rejected with <span className="font-mono text-xs text-[#FEF3C7]">PERMISSION_DENIED</span>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-[#FEF3C7] shrink-0 mt-1" />
                  <span>
                    Admin 1 and Admin 2 view only the ticket number (e.g.,{' '}
                    <span className="font-mono text-xs text-[#FEF3C7]">SJNEX-2026-0001</span>),
                    category, campus location, issue description, and workflow history needed to fix
                    the problem.
                  </span>
                </li>
              </ul>
            </section>

            {/* Section 5 */}
            <section
              id="workflow-records"
              className="bg-white border border-slate-200/80 rounded-2xl p-6 sm:p-7 shadow-sm scroll-mt-24"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-[#7C3AED]/10 text-[#7C3AED] flex items-center justify-center shrink-0">
                  <Bell className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-[#172554]">
                  5. How Complaints, Notifications, and Audit Records Are Handled
                </h2>
              </div>
              <div className="space-y-3.5 text-sm text-slate-700 leading-relaxed">
                <div>
                  <h3 className="font-bold text-[#172554] text-sm">Complaints &amp; Workflow History</h3>
                  <p className="text-slate-600 mt-0.5">
                    Every submitted complaint receives a unique sequential ticket number and an
                    append-only timeline recording each genuine stage (Submitted, Admin 1 Review,
                    Forwarded to Admin 2, Management Approval, In Process, Solved, or Removed).
                    Complaints cannot be permanently deleted; only Management may soft-remove a
                    complaint with a mandatory written reason.
                  </p>
                </div>
                <div>
                  <h3 className="font-bold text-[#172554] text-sm">Real-Time Notifications</h3>
                  <p className="text-slate-600 mt-0.5">
                    Workflow alerts are scoped strictly to the intended role or student recipient.
                    Student notifications never expose internal administrative credentials, and staff
                    notifications never include student personal identity.
                  </p>
                </div>
                <div>
                  <h3 className="font-bold text-[#172554] text-sm">Immutable Audit Logs</h3>
                  <p className="text-slate-600 mt-0.5">
                    Key portal actions—such as complaint creation, forwarding, approval decisions,
                    resolutions, soft-removals, and role assignments—are recorded in an append-only
                    audit log visible exclusively to SJCET Management to guarantee institutional
                    accountability and prevent tampering.
                  </p>
                </div>
              </div>
            </section>

            {/* Section 6 */}
            <section
              id="usage-rights"
              className="bg-white border border-slate-200/80 rounded-2xl p-6 sm:p-7 shadow-sm scroll-mt-24"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-[#2563EB]/10 text-[#2563EB] flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-[#172554]">
                  6. How Student Information Is Used and Protected
                </h2>
              </div>
              <ul className="space-y-2.5 text-sm text-slate-700 leading-relaxed">
                {[
                  'Institutional Purpose Only: Student records are used solely to operate the SJCET campus grievance resolution workflow, verify authenticity, and uphold fair institutional governance.',
                  'Zero Third-Party Commercial Sharing: SJNEX never sells, rents, or shares student personal information with advertisers, external marketers, or unauthorized third parties.',
                  'Student Account Control: Students may review and update their academic profile details, verify their institutional email, and change their account password directly inside the Student Dashboard.',
                  'Questions & Data Concerns: For privacy inquiries, account deactivation questions, or identity verification requests, students may contact the SJCET Management Office, Yemmiganur.',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <FileText className="w-4 h-4 text-[#2563EB] shrink-0 mt-1" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Bottom Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#1D4ED8] shadow-sm transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                {returnLabel}
              </button>
              <button
                type="button"
                onClick={onSwitchToTerms}
                className="px-5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#172554] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
              >
                View Terms &amp; Conditions →
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-[#172554] text-slate-300 border-t border-white/10 mt-12">
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
          <p className="text-white font-semibold">
            SJNEX · St. John&apos;s College of Engineering and Technology, Yemmiganur
          </p>
          <p className="text-[#FEF3C7]">Privacy Policy · Version {LEGAL_POLICY_VERSION}</p>
        </div>
      </footer>
    </div>
  );
};
