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
        <div className="h-1 bg-[linear-gradient(to_right,#2048B5,#167DA8,#087A45,#C49A00,#C85C16,#C9233A)]" />
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#2048B5] hover:text-[#C85C16] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span className="truncate">{returnLabel}</span>
          </button>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={onSwitchToTerms}
              className="px-3.5 py-1.5 rounded-xl border border-[#2048B5]/25 text-xs font-semibold text-[#2048B5] hover:bg-[#2048B5]/8 transition-colors cursor-pointer whitespace-nowrap"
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
      <section className="bg-[linear-gradient(135deg,#2048B5_0%,#167DA8_52%,#087A45_100%)] text-white border-b border-white/20">
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-11 h-11 rounded-xl bg-white/15 border border-white/30 text-[#F2C94C] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#F2C94C]">
                St. Johns College of Engineering &amp; Technology (Autonomous)
              </p>
              <p className="text-xs text-white/90">
                BrightMove – Student Complaint Management Portal
              </p>
            </div>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
            Privacy Policy
          </h1>
          <p className="text-sm sm:text-base text-white/90 mt-3 max-w-3xl leading-relaxed">
            This Privacy Policy explains what student information BrightMove collects, why it is
            needed, how it is kept separate from complaint details, and who is permitted to view it
            at St. Johns College of Engineering &amp; Technology (Autonomous).
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-5 text-xs text-white/90">
            <span>
              <strong className="text-[#F2C94C]">Policy Version:</strong> {LEGAL_POLICY_VERSION}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="text-[#F2C94C]">Institution:</strong> St. Johns College of Engineering &amp; Technology (Autonomous), Yemmiganur
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="text-[#F2C94C]">Student Identity Access:</strong> Authorized Management Only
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
              <div className="h-1 bg-[linear-gradient(to_right,#2048B5,#167DA8,#2048B5)] -mx-5 -mt-5 mb-4" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#2048B5] mb-3">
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
                    className="block px-3 py-2 rounded-xl text-[#1E293B] hover:bg-[#167DA8]/12 hover:text-[#2048B5] transition-colors"
                  >
                    {item.label}
                  </a>
                ))}
              </nav>
            </div>

            <div className="bg-[linear-gradient(135deg,#087A45_0%,#0E9657_50%,#167DA8_100%)] text-white border border-white/20 rounded-2xl p-5 shadow-md space-y-2.5">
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
                className="w-full mt-2 py-2.5 px-3 rounded-xl bg-[#DDA800] text-[#2B2000] text-xs font-bold hover:bg-[#C49A00] transition-colors cursor-pointer shadow-xs"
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
              <div className="h-1 bg-gradient-to-r from-[#2048B5] to-[#167DA8] -mx-6 sm:-mx-7 -mt-6 sm:-mt-7 mb-5" />
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-[#2048B5]/10 text-[#2048B5] flex items-center justify-center shrink-0">
                  <UserCheck className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-[#1E293B]">
                  1. What Student Information Is Collected and Why
                </h2>
              </div>
              <p className="text-sm text-[#1E293B] leading-relaxed mb-4">
                BrightMove collects only the basic details needed to verify that a complaint is
                submitted by a student of St. Johns College of Engineering &amp; Technology
                (Autonomous) and to follow up properly:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                {[
                  {
                    field: 'Full Name & Roll Number',
                    why: 'Confirms student enrollment when Management needs to review an issue.',
                  },
                  {
                    field: 'College Email (@sjcet.ac.in)',
                    why: 'Verifies institutional identity separately from your personal sign-in email.',
                  },
                  {
                    field: 'Personal / Login Email (Gmail)',
                    why: 'Used only for signing in, verifying your account, and resetting your password.',
                  },
                  {
                    field: 'Department, Academic Year & Section',
                    why: 'Helps Management understand the academic context when reviewing escalated complaints.',
                  },
                  {
                    field: 'Policy Acceptance Record',
                    why: 'Records the date and time you accepted the Privacy Policy and Terms & Conditions.',
                  },
                  {
                    field: 'Complaint Details (No Personal Info)',
                    why: 'Title, category, campus location, description, and optional notes or evidence photo.',
                  },
                ].map((row, idx) => {
                  const cardThemes = [
                    'bg-[linear-gradient(135deg,#2048B5_0%,#2F5ED4_100%)] text-white border-white/25',
                    'bg-[linear-gradient(135deg,#167DA8_0%,#2196C4_100%)] text-white border-white/25',
                    'bg-[linear-gradient(135deg,#C9233A_0%,#DF344C_100%)] text-white border-white/25',
                    'bg-[linear-gradient(135deg,#087A45_0%,#0E9657_100%)] text-white border-white/25',
                    'bg-[linear-gradient(135deg,#C85C16_0%,#DE7224_100%)] text-white border-white/25',
                    'bg-[linear-gradient(135deg,#C49A00_0%,#DDA800_100%)] text-[#2B2000] border-[#8A6C00]/40',
                  ];
                  const isYellow = idx === 5;
                  return (
                    <div
                      key={row.field}
                      className={`p-4 rounded-xl border shadow-sm ${cardThemes[idx % cardThemes.length]}`}
                    >
                      <p className={`text-xs font-extrabold ${isYellow ? 'text-[#1E1600]' : 'text-white'}`}>
                        {row.field}
                      </p>
                      <p className={`text-xs mt-1 leading-relaxed ${isYellow ? 'text-[#2B2000]/95 font-medium' : 'text-white/92'}`}>
                        {row.why}
                      </p>
                    </div>
                  );
                })}
              </div>
              <div className="p-3.5 rounded-xl bg-[#087A45]/12 border border-[#087A45]/35 flex items-start gap-2.5 text-xs text-[#065E35]">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#087A45]" />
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
              <div className="h-1 bg-gradient-to-r from-[#167DA8] to-[#087A45] -mx-6 sm:-mx-7 -mt-6 sm:-mt-7 mb-5" />
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-[#167DA8]/14 text-[#0F5F82] flex items-center justify-center shrink-0">
                  <Database className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-[#1E293B]">
                  2. How Personal Information Is Stored and Protected
                </h2>
              </div>
              <p className="text-sm text-[#1E293B] leading-relaxed mb-4">
                BrightMove keeps student identity details separate from submitted complaint records
                and restricts access based on each user&apos;s assigned role:
              </p>
              <ul className="space-y-2.5 text-sm text-[#1E293B]">
                {[
                  'Encrypted Connections & Verified Sign-In: All portal traffic uses HTTPS, and account access requires a verified sign-in.',
                  'Separate Identity Records: Student profiles and ticket ownership links are stored separately from general complaint records.',
                  'No Personal Details on Complaints: Complaint records contain only the ticket number, category, location, description, and status—never student names, roll numbers, or emails.',
                  'Strict Role Permissions: Server-side access checks prevent students from accessing staff or management accounts.',
                ].map((point) => (
                  <li key={point} className="flex items-start gap-2.5 leading-relaxed">
                    <CheckCircle2 className="w-4 h-4 text-[#087A45] shrink-0 mt-1" />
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
              <div className="h-1 bg-[linear-gradient(to_right,#C49A00,#C85C16)] -mx-6 sm:-mx-7 -mt-6 sm:-mt-7 mb-5" />
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-[#DDA800]/25 text-[#6E5500] flex items-center justify-center shrink-0">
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
              className="bg-[linear-gradient(135deg,#2048B5_0%,#2F5ED4_50%,#167DA8_100%)] text-white border border-white/25 rounded-2xl p-6 sm:p-7 shadow-md scroll-mt-24"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-[#DDA800] text-[#2B2000] flex items-center justify-center shrink-0 shadow-xs">
                  <EyeOff className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-white">
                  4. Branch HODs/Coordinators and Principal Never Access Student Personal Information
                </h2>
              </div>
              <p className="text-sm text-white/95 leading-relaxed">
                To keep complaint handling fair and impartial,{' '}
                <strong className="text-[#F2C94C]">
                  Branch HODs/Coordinators and the Principal cannot view student personal details
                </strong>
                . Access restrictions are enforced directly on the server, not just hidden on screen:
              </p>
              <ul className="mt-4 space-y-2.5 text-sm text-white/95">
                <li className="flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-[#F2C94C] shrink-0 mt-1" />
                  <span>
                    Any attempt by a Branch HOD, the Others Coordinator, or the Principal to open
                    student identity records is automatically blocked.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-[#F2C94C] shrink-0 mt-1" />
                  <span>
                    They see only the ticket number, category, campus location, issue description,
                    and status history needed to resolve the complaint.
                  </span>
                </li>
              </ul>
            </section>

            {/* Section 5 */}
            <section
              id="workflow-records"
              className="bg-white border border-[#D4E0F0] rounded-2xl p-6 sm:p-7 shadow-sm scroll-mt-24 overflow-hidden relative"
            >
              <div className="h-1 bg-gradient-to-r from-[#2048B5] to-[#C85C16] -mx-6 sm:-mx-7 -mt-6 sm:-mt-7 mb-5" />
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-[#2048B5]/12 text-[#18378E] flex items-center justify-center shrink-0">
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
              <div className="h-1 bg-gradient-to-r from-[#C85C16] to-[#2048B5] -mx-6 sm:-mx-7 -mt-6 sm:-mt-7 mb-5" />
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-[#C85C16]/14 text-[#9A430D] flex items-center justify-center shrink-0">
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
                  'Questions & Data Concerns: For privacy questions, account issues, or verification requests, please contact the college Management Office at Yerrakota, Yemmiganur – 518360 (principal@sjcet.ac.in · +91-9963623801).',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <FileText className="w-4 h-4 text-[#2048B5] shrink-0 mt-1" />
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
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#2048B5] to-[#C85C16] text-white text-sm font-semibold hover:from-[#087A45] hover:to-[#2048B5] shadow-sm transition-all cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                {returnLabel}
              </button>
              <button
                type="button"
                onClick={onSwitchToTerms}
                className="px-5 py-2.5 rounded-xl border border-[#2048B5]/35 bg-white text-sm font-semibold text-[#18378E] hover:bg-[#2048B5]/8 transition-colors cursor-pointer"
              >
                View Terms &amp; Conditions →
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-[linear-gradient(135deg,#2048B5,#167DA8)] text-white/95 border-t-4 border-[#C85C16] mt-12">
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
          <p className="text-white font-semibold">
            BrightMove · St. Johns College of Engineering &amp; Technology (Autonomous), Yemmiganur
          </p>
          <p className="text-[#F2C94C] font-semibold">Privacy Policy · Version {LEGAL_POLICY_VERSION}</p>
        </div>
      </footer>
    </div>
  );
};
