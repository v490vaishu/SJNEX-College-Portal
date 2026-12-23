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
    <div className="min-h-screen bg-[#EBF1F9] text-[#1E293B] flex flex-col">
      {/* Top Institutional Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#D4E0F0]/85 shadow-xs">
        <div className="h-1 bg-[linear-gradient(to_right,#2857CC,#238DBB,#128653,#D4A900,#D97324,#D92D43,#D92E7A)]" />
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#2857CC] hover:text-[#D92E7A] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span className="truncate">{returnLabel}</span>
          </button>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={onSwitchToTerms}
              className="px-3.5 py-1.5 rounded-xl border border-[#2857CC]/25 text-xs font-semibold text-[#2857CC] hover:bg-[#2857CC]/8 transition-colors cursor-pointer whitespace-nowrap"
            >
              Terms &amp; Conditions
            </button>
            <div className="flex items-center pl-2 border-l border-[#D4E0F0]">
              <CollegeLogo size="sm" />
            </div>
          </div>
        </div>
      </header>

      {/* Hero Banner */}
      <section className="bg-[linear-gradient(135deg,#356AE6_0%,#32A9D6_52%,#E83E8C_100%)] text-white border-b border-white/20">
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-11 h-11 rounded-xl bg-white/15 border border-white/30 text-[#F2C94C] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#F2C94C]">
                St. John&apos;s College of Engineering and Technology (SJCET)
              </p>
              <p className="text-xs text-white/90">
                BrightMove – Smart College Grievance Management &amp; Resolution System
              </p>
            </div>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
            Privacy Policy
          </h1>
          <p className="text-sm sm:text-base text-white/90 mt-3 max-w-3xl leading-relaxed">
            This Privacy Policy explains what student information is collected in BrightMove, why it
            is needed, how it is isolated and protected at the database level, and who is authorized
            to view it across SJCET Yemmiganur.
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-5 text-xs text-white/90">
            <span>
              <strong className="text-[#F2C94C]">Policy Version:</strong> {LEGAL_POLICY_VERSION}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="text-[#F2C94C]">Institution:</strong> SJCET, Yemmiganur, Andhra Pradesh
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="text-[#F2C94C]">Access Guarantee:</strong> Management-Only Student Identity
            </span>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="flex-1 max-w-[1120px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Quick Navigation Sidebar */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
            <div className="bg-white border border-[#D4E0F0] rounded-2xl p-5 shadow-sm overflow-hidden relative">
              <div className="h-1 bg-[linear-gradient(to_right,#2857CC,#238DBB,#2857CC)] -mx-5 -mt-5 mb-4" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#2857CC] mb-3">
                Policy Sections
              </h2>
              <nav className="space-y-1 text-xs font-medium">
                {[
                  { id: 'collected', label: '1. Student Information Collected & Why' },
                  { id: 'storage', label: '2. Storage & Database Protection' },
                  { id: 'management-only', label: '3. Management-Only Identity Access' },
                  { id: 'admin-isolation', label: '4. Zero Access for HODs & Principal' },
                  { id: 'workflow-records', label: '5. Complaints, Notifications & Audit Logs' },
                  { id: 'usage-rights', label: '6. How Student Data Is Used & Protected' },
                ].map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    className="block px-3 py-2 rounded-xl text-[#1E293B] hover:bg-[#238DBB]/12 hover:text-[#2857CC] transition-colors"
                  >
                    {item.label}
                  </a>
                ))}
              </nav>
            </div>

            <div className="bg-[linear-gradient(135deg,#16A765_0%,#28B982_50%,#32A9D6_100%)] text-white border border-white/20 rounded-2xl p-5 shadow-md space-y-2.5">
              <div className="flex items-center gap-2 text-[#F2C94C] text-xs font-bold">
                <Lock className="w-4 h-4 shrink-0" />
                Core Confidentiality Promise
              </div>
              <p className="text-xs text-white/95 leading-relaxed">
                Branch HODs/Coordinators and the Principal resolve campus issues using only the ticket number, category,
                location, and issue description. They can never view your name, roll number, or email
                address.
              </p>
              <button
                type="button"
                onClick={onSwitchToTerms}
                className="w-full mt-2 py-2.5 px-3 rounded-xl bg-[#EBC130] text-[#3B2B00] text-xs font-bold hover:bg-[#D4A900] transition-colors cursor-pointer shadow-xs"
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
              className="bg-white border border-[#D4E0F0] rounded-2xl p-6 sm:p-7 shadow-sm scroll-mt-24 overflow-hidden relative"
            >
              <div className="h-1 bg-gradient-to-r from-[#2857CC] to-[#238DBB] -mx-6 sm:-mx-7 -mt-6 sm:-mt-7 mb-5" />
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-[#2857CC]/10 text-[#2857CC] flex items-center justify-center shrink-0">
                  <UserCheck className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-[#1E293B]">
                  1. What Student Information Is Collected and Why
                </h2>
              </div>
              <p className="text-sm text-[#1E293B] leading-relaxed mb-4">
                BrightMove collects only the minimum institutional information needed to verify that a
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
                ].map((row, idx) => {
                  const cardThemes = [
                    'bg-[linear-gradient(135deg,#356AE6_0%,#527FEA_100%)] text-white border-white/25',
                    'bg-[linear-gradient(135deg,#32A9D6_0%,#55BDE3_100%)] text-white border-white/25',
                    'bg-[linear-gradient(135deg,#E83E8C_0%,#F064A6_100%)] text-white border-white/25',
                    'bg-[linear-gradient(135deg,#16A765_0%,#28B982_100%)] text-white border-white/25',
                    'bg-[linear-gradient(135deg,#ED8533_0%,#F29B50_100%)] text-white border-white/25',
                    'bg-[linear-gradient(135deg,#E6B800_0%,#EBC130_100%)] text-[#3B2B00] border-[#AD8800]/40',
                  ];
                  const isYellow = idx === 5;
                  return (
                    <div
                      key={row.field}
                      className={`p-4 rounded-xl border shadow-sm ${cardThemes[idx % cardThemes.length]}`}
                    >
                      <p className={`text-xs font-extrabold ${isYellow ? 'text-[#2E2100]' : 'text-white'}`}>
                        {row.field}
                      </p>
                      <p className={`text-xs mt-1 leading-relaxed ${isYellow ? 'text-[#3B2B00]/95 font-medium' : 'text-white/92'}`}>
                        {row.why}
                      </p>
                    </div>
                  );
                })}
              </div>
              <div className="p-3.5 rounded-xl bg-[#128653]/12 border border-[#128653]/35 flex items-start gap-2.5 text-xs text-[#0B5D38]">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#128653]" />
                <span>
                  <strong>Data Minimization Commitment:</strong> Phone numbers, residential
                  addresses, financial details, and uploaded personal media files are{' '}
                  <strong>never collected</strong> anywhere on the BrightMove platform.
                </span>
              </div>
            </section>

            {/* Section 2 */}
            <section
              id="storage"
              className="bg-white border border-[#D4E0F0] rounded-2xl p-6 sm:p-7 shadow-sm scroll-mt-24 overflow-hidden relative"
            >
              <div className="h-1 bg-gradient-to-r from-[#238DBB] to-[#128653] -mx-6 sm:-mx-7 -mt-6 sm:-mt-7 mb-5" />
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-[#238DBB]/14 text-[#156A8B] flex items-center justify-center shrink-0">
                  <Database className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-[#1E293B]">
                  2. How Personal Information Is Stored and Protected
                </h2>
              </div>
              <p className="text-sm text-[#1E293B] leading-relaxed mb-4">
                BrightMove uses a split-collection privacy architecture powered by Firebase
                Authentication and Cloud Firestore with strict server-side Security Rules:
              </p>
              <ul className="space-y-2.5 text-sm text-[#1E293B]">
                {[
                  'Encrypted Transmission & Verified Sessions: All portal traffic uses HTTPS encryption, and Firestore access requires verified Firebase Authentication sessions.',
                  'Separated Identity Storage: Student profiles (users) and ticket-to-student identity mappings (complaintPrivateLinks) are physically separated from operational complaint records.',
                  'Zero-PII Complaint Documents: The complaints and complaintHistory collections store only the ticket ID, issue category, location, description, and resolution status—never student names, roll numbers, or emails.',
                  'Role-Based Access Control (RBAC): Authoritative roles are verified server-side via Firestore Security Rules, mathematically preventing self-escalation to staff or management roles.',
                ].map((point) => (
                  <li key={point} className="flex items-start gap-2.5 leading-relaxed">
                    <CheckCircle2 className="w-4 h-4 text-[#128653] shrink-0 mt-1" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Section 3 */}
            <section
              id="management-only"
              className="bg-white border border-[#D4E0F0]/70 rounded-2xl p-6 sm:p-7 shadow-sm scroll-mt-24 overflow-hidden relative"
            >
              <div className="h-1 bg-[linear-gradient(to_right,#D4A900,#D97324)] -mx-6 sm:-mx-7 -mt-6 sm:-mt-7 mb-5" />
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-[#EBC130]/25 text-[#785E00] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-[#1E293B]">
                  3. Student Identity Details Accessible Only to Management
                </h2>
              </div>
              <p className="text-sm text-[#1E293B] leading-relaxed">
                Student identity information—including Full Name, Roll Number, College Email
                (<span className="font-mono text-xs">@sjcet.ac.in</span>), Personal Login Email,
                Department, Academic Year, and Section—is strictly restricted to{' '}
                <strong>authorized SJCET Management</strong> (and to the individual student when
                viewing their own profile).
              </p>
              <p className="text-sm text-[#1E293B] leading-relaxed mt-3">
                Management accesses student identity details solely for legitimate institutional
                governance, verifying genuine student complaints when escalation or clarification is
                necessary, and addressing serious misuse or disciplinary violations in accordance with
                college regulations.
              </p>
            </section>

            {/* Section 4 */}
            <section
              id="admin-isolation"
              className="bg-[linear-gradient(135deg,#356AE6_0%,#527FEA_50%,#E83E8C_100%)] text-white border border-white/25 rounded-2xl p-6 sm:p-7 shadow-md scroll-mt-24"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-[#EBC130] text-[#3B2B00] flex items-center justify-center shrink-0 shadow-xs">
                  <EyeOff className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-white">
                  4. Branch HODs/Coordinators and Principal Never Access Student Personal Information
                </h2>
              </div>
              <p className="text-sm text-white/95 leading-relaxed">
                To ensure impartial, bias-free campus complaint resolution,{' '}
                <strong className="text-[#F2C94C]">
                  Branch HODs/Coordinators and the Principal must never access student personal information
                </strong>
                . This protection is not merely hidden in the user interface—it is enforced directly
                by Cloud Firestore Security Rules:
              </p>
              <ul className="mt-4 space-y-2.5 text-sm text-white/95">
                <li className="flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-[#F2C94C] shrink-0 mt-1" />
                  <span>
                    Any attempt by a Branch HOD/Coordinator or the Principal to read the <span className="font-mono text-xs text-[#F2C94C]">users</span> or{' '}
                    <span className="font-mono text-xs text-[#F2C94C]">complaintPrivateLinks</span>{' '}
                    collections is automatically rejected with <span className="font-mono text-xs text-[#F2C94C]">PERMISSION_DENIED</span>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-[#F2C94C] shrink-0 mt-1" />
                  <span>
                    Branch HODs/Coordinators and the Principal view only the unique sequential ticket number, category,
                    campus location, issue description, and workflow history needed to fix the
                    problem.
                  </span>
                </li>
              </ul>
            </section>

            {/* Section 5 */}
            <section
              id="workflow-records"
              className="bg-white border border-[#D4E0F0] rounded-2xl p-6 sm:p-7 shadow-sm scroll-mt-24 overflow-hidden relative"
            >
              <div className="h-1 bg-gradient-to-r from-[#2857CC] to-[#D97324] -mx-6 sm:-mx-7 -mt-6 sm:-mt-7 mb-5" />
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-[#D92E7A]/12 text-[#AD2263] flex items-center justify-center shrink-0">
                  <Bell className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-[#1E293B]">
                  5. How Complaints, Notifications, and Audit Records Are Handled
                </h2>
              </div>
              <div className="space-y-3.5 text-sm text-[#1E293B] leading-relaxed">
                <div>
                  <h3 className="font-bold text-[#1E293B] text-sm">Complaints &amp; Workflow History</h3>
                  <p className="text-[#334155] mt-0.5">
                    Every submitted complaint receives a unique sequential ticket number and an
                    append-only timeline recording each genuine stage (Submitted, HOD Review,
                    Forwarded to Principal, Management Review, In Process, Solved, Student Confirmation or Reopening, or Removed).
                    Complaints cannot be permanently deleted; only Management may soft-remove a
                    complaint with a mandatory written reason.
                  </p>
                </div>
                <div>
                  <h3 className="font-bold text-[#1E293B] text-sm">Real-Time Notifications</h3>
                  <p className="text-[#334155] mt-0.5">
                    Workflow alerts are scoped strictly to the intended role or student recipient.
                    Student notifications never expose internal administrative credentials, and staff
                    notifications never include student personal identity.
                  </p>
                </div>
                <div>
                  <h3 className="font-bold text-[#1E293B] text-sm">Immutable Audit Logs</h3>
                  <p className="text-[#334155] mt-0.5">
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
              className="bg-white border border-[#D4E0F0] rounded-2xl p-6 sm:p-7 shadow-sm scroll-mt-24 overflow-hidden relative"
            >
              <div className="h-1 bg-gradient-to-r from-[#D97324] to-[#2857CC] -mx-6 sm:-mx-7 -mt-6 sm:-mt-7 mb-5" />
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-[#D97324]/14 text-[#A34C0F] flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-[#1E293B]">
                  6. How Student Information Is Used and Protected
                </h2>
              </div>
              <ul className="space-y-2.5 text-sm text-[#1E293B] leading-relaxed">
                {[
                  'Institutional Purpose Only: Student records are used solely to operate the SJCET campus grievance resolution workflow, verify authenticity, and uphold fair institutional governance.',
                  'Zero Third-Party Commercial Sharing: BrightMove never sells, rents, or shares student personal information with advertisers, external marketers, or unauthorized third parties.',
                  'Student Account Control: Students may review and update their academic profile details, verify their institutional email, and change their account password directly inside the Student Dashboard.',
                  'Questions & Data Concerns: For privacy inquiries, account deactivation questions, or identity verification requests, students may contact the SJCET Management Office, Yemmiganur.',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <FileText className="w-4 h-4 text-[#2857CC] shrink-0 mt-1" />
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
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#2857CC] to-[#D97324] text-white text-sm font-semibold hover:from-[#128653] hover:to-[#2857CC] shadow-sm transition-all cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                {returnLabel}
              </button>
              <button
                type="button"
                onClick={onSwitchToTerms}
                className="px-5 py-2.5 rounded-xl border border-[#D92E7A]/35 bg-white text-sm font-semibold text-[#AD2263] hover:bg-[#D92E7A]/8 transition-colors cursor-pointer"
              >
                View Terms &amp; Conditions →
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-[linear-gradient(135deg,#2857CC,#238DBB)] text-white/95 border-t-4 border-[#D92E7A] mt-12">
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
          <p className="text-white font-semibold">
            BrightMove · St. John&apos;s College of Engineering and Technology, Yemmiganur
          </p>
          <p className="text-[#F2C94C] font-semibold">Privacy Policy · Version {LEGAL_POLICY_VERSION}</p>
        </div>
      </footer>
    </div>
  );
};
