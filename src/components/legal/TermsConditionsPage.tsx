import React from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  CheckCircle2,
  FileCheck2,
  Scale,
  ShieldAlert,
  ShieldCheck,
  UserX,
  MessageSquareWarning,
} from 'lucide-react';
import { LEGAL_POLICY_VERSION } from '../../types/sjnex';
import { CollegeLogo } from '../common/BrandAssets';

interface TermsConditionsPageProps {
  returnLabel: string;
  onBack: () => void;
  onSwitchToPrivacy: () => void;
}

export const TermsConditionsPage: React.FC<TermsConditionsPageProps> = ({
  returnLabel,
  onBack,
  onSwitchToPrivacy,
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
              onClick={onSwitchToPrivacy}
              className="px-3.5 py-1.5 rounded-xl border border-[#2857CC]/25 text-xs font-semibold text-[#2857CC] hover:bg-[#2857CC]/8 transition-colors cursor-pointer whitespace-nowrap"
            >
              Privacy Policy
            </button>
            <div className="flex items-center pl-2 border-l border-[#D4E0F0]">
              <CollegeLogo size="sm" />
            </div>
          </div>
        </div>
      </header>

      {/* Hero Banner */}
      <section className="bg-[linear-gradient(135deg,#E83E8C_0%,#F064A6_45%,#356AE6_100%)] text-white border-b border-white/20">
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-11 h-11 rounded-xl bg-white/15 border border-white/30 text-[#F2C94C] flex items-center justify-center shrink-0">
              <Scale className="w-5 h-5" />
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
            Terms &amp; Conditions
          </h1>
          <p className="text-sm sm:text-base text-white/90 mt-3 max-w-3xl leading-relaxed">
            By registering for and using the BrightMove portal, students and institutional users
            agree to follow these Terms &amp; Conditions so campus grievances are handled fairly,
            respectfully, and responsibly.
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
              <strong className="text-[#F2C94C]">Acceptance:</strong> Mandatory for Student Registration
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
              <div className="h-1 bg-[linear-gradient(to_right,#2857CC,#D97324,#D4A900)] -mx-5 -mt-5 mb-4" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#2857CC] mb-3">
                Document Sections
              </h2>
              <nav className="space-y-1 text-xs font-medium">
                {[
                  { id: 'genuine-complaints', label: '1. Genuine College Complaints Only' },
                  { id: 'false-prohibited', label: '2. Prohibition of False or Malicious Claims' },
                  { id: 'respectful-language', label: '3. Respectful & Appropriate Language' },
                  { id: 'account-integrity', label: '4. No Impersonation or Credential Misuse' },
                  { id: 'system-security', label: '5. Portal Integrity & Unauthorized Access' },
                  { id: 'misuse-disciplinary', label: '6. Student Misuse & Disciplinary Actions' },
                  { id: 'governance', label: '7. Institutional Governance & Acceptance' },
                ].map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    className={`block px-3 py-2 rounded-xl transition-colors ${
                      item.id === 'misuse-disciplinary'
                        ? 'bg-[#D92D43]/12 text-[#9E1D2F] font-bold hover:bg-[#D92D43]/20'
                        : 'text-[#1E293B] hover:bg-[#238DBB]/12 hover:text-[#2857CC]'
                    }`}
                  >
                    {item.label}
                  </a>
                ))}
              </nav>
            </div>

            <div className="bg-white border border-[#128653]/35 rounded-2xl p-5 shadow-sm space-y-2.5 overflow-hidden relative">
              <div className="h-1 bg-gradient-to-r from-[#128653] to-[#238DBB] -mx-5 -mt-5 mb-3" />
              <div className="flex items-center gap-2 text-[#0B5D38] text-xs font-bold">
                <ShieldCheck className="w-4 h-4 text-[#128653] shrink-0" />
                Good-Faith Protection
              </div>
              <p className="text-xs text-[#334155] leading-relaxed">
                Students who raise genuine, college-related issues honestly and respectfully are
                fully protected and encouraged to report campus concerns.
              </p>
              <button
                type="button"
                onClick={onSwitchToPrivacy}
                className="w-full mt-2 py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#2857CC] to-[#D97324] text-white text-xs font-bold hover:from-[#128653] hover:to-[#2857CC] transition-all cursor-pointer shadow-xs"
              >
                Read Privacy Policy
              </button>
            </div>
          </aside>

          {/* Terms Document Body */}
          <div className="lg:col-span-8 space-y-6">
            {/* Section 1 */}
            <section
              id="genuine-complaints"
              className="bg-white border border-[#D4E0F0] rounded-2xl p-6 sm:p-7 shadow-sm scroll-mt-24 overflow-hidden relative"
            >
              <div className="h-1 bg-gradient-to-r from-[#2857CC] to-[#238DBB] -mx-6 sm:-mx-7 -mt-6 sm:-mt-7 mb-5" />
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-[#2857CC]/10 text-[#2857CC] flex items-center justify-center shrink-0">
                  <FileCheck2 className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-[#1E293B]">
                  1. Genuine and College-Related Complaints Only
                </h2>
              </div>
              <p className="text-sm text-[#1E293B] leading-relaxed">
                The BrightMove portal is established exclusively for reporting genuine, verifiable,
                college-related issues at St. John&apos;s College of Engineering and Technology
                (SJCET) across the Civil, CAI, CSE, ECE, CSE-DS, EEE, Mechanical, and Others campus
                categories. Students must provide accurate descriptions and campus locations so
                the responsible Branch HOD/Coordinator, Principal, and Management can investigate
                and resolve issues promptly.
              </p>
            </section>

            {/* Section 2 */}
            <section
              id="false-prohibited"
              className="bg-white border border-[#D4E0F0] rounded-2xl p-6 sm:p-7 shadow-sm scroll-mt-24 overflow-hidden relative"
            >
              <div className="h-1 bg-gradient-to-r from-[#D92D43] to-[#D97324] -mx-6 sm:-mx-7 -mt-6 sm:-mt-7 mb-5" />
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-[#D92D43]/10 text-[#9E1D2F] flex items-center justify-center shrink-0">
                  <Ban className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-[#1E293B]">
                  2. False, Fake, Misleading, or Malicious Complaints Are Prohibited
                </h2>
              </div>
              <p className="text-sm text-[#1E293B] leading-relaxed">
                Submitting fabricated, prank, repetitive spam, intentionally misleading, or
                malicious complaints wastes college resources and delays resolution for fellow
                students with real campus needs. All false or deliberately deceptive submissions are
                strictly prohibited and may be soft-removed by Management with a permanent audit
                record.
              </p>
            </section>

            {/* Section 3 */}
            <section
              id="respectful-language"
              className="bg-white border border-[#D4E0F0] rounded-2xl p-6 sm:p-7 shadow-sm scroll-mt-24 overflow-hidden relative"
            >
              <div className="h-1 bg-[linear-gradient(to_right,#D92E7A,#EBC130)] -mx-6 sm:-mx-7 -mt-6 sm:-mt-7 mb-5" />
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-[#D92E7A]/12 text-[#AD2263] flex items-center justify-center shrink-0">
                  <MessageSquareWarning className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-[#1E293B]">
                  3. Respectful and Appropriate Language
                </h2>
              </div>
              <p className="text-sm text-[#1E293B] leading-relaxed">
                Students must communicate clearly, factually, and respectfully in all complaint
                titles, descriptions, and evidence notes. Abusive, threatening, defamatory,
                harassing, discriminatory, or vulgar language directed toward any student, faculty
                member, staff member, or college authority is strictly prohibited.
              </p>
            </section>

            {/* Section 4 */}
            <section
              id="account-integrity"
              className="bg-white border border-[#D4E0F0] rounded-2xl p-6 sm:p-7 shadow-sm scroll-mt-24 overflow-hidden relative"
            >
              <div className="h-1 bg-gradient-to-r from-[#238DBB] to-[#128653] -mx-6 sm:-mx-7 -mt-6 sm:-mt-7 mb-5" />
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-[#238DBB]/14 text-[#156A8B] flex items-center justify-center shrink-0">
                  <UserX className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-[#1E293B]">
                  4. Prohibition of Impersonation and Login Credential Misuse
                </h2>
              </div>
              <p className="text-sm text-[#1E293B] leading-relaxed">
                Each student must register using their own accurate Full Name, Roll Number, official
                College Email (<span className="font-mono text-xs">@sjcet.ac.in</span>), and
                verified login email. Students must not impersonate another student, faculty member,
                or administrator, share login passwords with others, or create multiple fraudulent
                accounts to manipulate complaint volumes.
              </p>
            </section>

            {/* Section 5 */}
            <section
              id="system-security"
              className="bg-white border border-[#D4E0F0] rounded-2xl p-6 sm:p-7 shadow-sm scroll-mt-24 overflow-hidden relative"
            >
              <div className="h-1 bg-gradient-to-r from-[#D97324] to-[#D92D43] -mx-6 sm:-mx-7 -mt-6 sm:-mt-7 mb-5" />
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-[#D97324]/14 text-[#A34C0F] flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-[#1E293B]">
                  5. Unauthorized Access, Manipulation, or Portal Disruption
                </h2>
              </div>
              <p className="text-sm text-[#1E293B] leading-relaxed">
                Any attempt to bypass authentication, probe or exploit database security rules,
                access restricted staff or Management dashboards, tamper with complaint statuses or
                ticket counters, automate bulk spam submissions, or otherwise disrupt the normal
                availability of the BrightMove portal is strictly prohibited.
              </p>
            </section>

            {/* Section 6: HIGH-VISIBILITY STUDENT MISUSE & DISCIPLINARY ACTIONS */}
            <section
              id="misuse-disciplinary"
              className="bg-[linear-gradient(135deg,#E53950_0%,#F05B68_45%,#ED8533_100%)] text-white border border-white/25 rounded-2xl p-6 sm:p-8 shadow-md scroll-mt-24"
            >
              <div className="flex items-start gap-3.5 mb-5">
                <div className="w-11 h-11 rounded-xl bg-[#EBC130] text-[#3B2B00] flex items-center justify-center shrink-0 shadow-xs">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#F2C94C]">
                    Important Institutional Notice
                  </p>
                  <h2 className="text-xl font-extrabold text-white mt-0.5">
                    Student Misuse &amp; Disciplinary Actions
                  </h2>
                </div>
              </div>

              <div className="space-y-4 text-sm sm:text-[15px] text-white/95 leading-relaxed bg-black/15 border border-white/25 rounded-xl p-5">
                <p>
                  Students are strictly expected to use the BrightMove portal responsibly and submit only
                  genuine complaints. Any misuse of the platform, including false complaints,
                  intentional misinformation, impersonation, abusive behaviour or unauthorized
                  access, will be taken seriously.
                </p>
                <p>
                  If a student is found violating these rules, appropriate disciplinary action may
                  be taken in accordance with the college rules and regulations. Depending on the
                  severity of the violation, portal access may be restricted or suspended, and the
                  matter may be reported to the college authorities.
                </p>
                <p>
                  Students will be given a fair opportunity to explain their actions before
                  disciplinary decisions are made.
                </p>
                <p className="pt-2 border-t border-white/25 font-semibold text-[#F2C94C] flex items-start gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-[#F2C94C] shrink-0 mt-0.5" />
                  <span>
                    Submitting genuine complaints in good faith will never be considered misuse.
                  </span>
                </p>
              </div>
            </section>

            {/* Section 7 */}
            <section
              id="governance"
              className="bg-white border border-[#D4E0F0] rounded-2xl p-6 sm:p-7 shadow-sm scroll-mt-24 overflow-hidden relative"
            >
              <div className="h-1 bg-gradient-to-r from-[#128653] to-[#2857CC] -mx-6 sm:-mx-7 -mt-6 sm:-mt-7 mb-5" />
              <h2 className="text-lg font-bold text-[#1E293B] mb-3">
                7. Institutional Governance &amp; Policy Acceptance
              </h2>
              <p className="text-sm text-[#1E293B] leading-relaxed">
                When a student accepts the Privacy Policy and these Terms &amp; Conditions during
                registration, BrightMove securely records the confirmation status, policy version (
                <span className="font-mono text-xs">{LEGAL_POLICY_VERSION}</span>), and server
                timestamp inside the student&apos;s private profile record. St. John&apos;s College
                of Engineering and Technology (SJCET) reserves the right to update these terms to
                strengthen campus governance and student welfare.
              </p>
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
                onClick={onSwitchToPrivacy}
                className="px-5 py-2.5 rounded-xl border border-[#2857CC]/30 bg-white text-sm font-semibold text-[#2857CC] hover:bg-[#2857CC]/8 transition-colors cursor-pointer"
              >
                ← View Privacy Policy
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
          <p className="text-[#F2C94C] font-semibold">Terms &amp; Conditions · Version {LEGAL_POLICY_VERSION}</p>
        </div>
      </footer>
    </div>
  );
};
