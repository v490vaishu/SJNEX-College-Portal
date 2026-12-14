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
              onClick={onSwitchToPrivacy}
              className="px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-[#172554] hover:bg-[#F1F5F9] transition-colors cursor-pointer whitespace-nowrap"
            >
              Privacy Policy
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
              <Scale className="w-5 h-5" />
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
            Terms &amp; Conditions
          </h1>
          <p className="text-sm sm:text-base text-slate-200 mt-3 max-w-3xl leading-relaxed">
            By registering for and using the SJNEX portal, students and institutional users agree to
            follow these Terms &amp; Conditions so campus grievances are handled fairly, respectfully,
            and responsibly.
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
              <strong className="text-[#FEF3C7]">Acceptance:</strong> Mandatory for Student Registration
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
                        ? 'bg-[#FEF3C7] text-[#172554] font-bold hover:bg-amber-200'
                        : 'text-slate-700 hover:bg-[#F1F5F9] hover:text-[#2563EB]'
                    }`}
                  >
                    {item.label}
                  </a>
                ))}
              </nav>
            </div>

            <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-sm space-y-2.5">
              <div className="flex items-center gap-2 text-[#2563EB] text-xs font-bold">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                Good-Faith Protection
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Students who raise genuine, college-related issues honestly and respectfully are
                fully protected and encouraged to report campus concerns.
              </p>
              <button
                type="button"
                onClick={onSwitchToPrivacy}
                className="w-full mt-2 py-2.5 px-3 rounded-xl bg-[#172554] text-[#FEF3C7] text-xs font-bold hover:bg-[#2563EB] hover:text-white transition-colors cursor-pointer"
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
              className="bg-white border border-slate-200/80 rounded-2xl p-6 sm:p-7 shadow-sm scroll-mt-24"
            >
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-[#2563EB]/10 text-[#2563EB] flex items-center justify-center shrink-0">
                  <FileCheck2 className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-[#172554]">
                  1. Genuine and College-Related Complaints Only
                </h2>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">
                The SJNEX portal is established exclusively for reporting genuine, verifiable,
                college-related issues at St. John&apos;s College of Engineering and Technology
                (SJCET), including classrooms, laboratories, library facilities, hostels, electrical
                systems, drinking water, sanitation, campus infrastructure, and college
                transportation. Students must provide accurate descriptions and campus locations so
                administrative teams can investigate and resolve issues promptly.
              </p>
            </section>

            {/* Section 2 */}
            <section
              id="false-prohibited"
              className="bg-white border border-slate-200/80 rounded-2xl p-6 sm:p-7 shadow-sm scroll-mt-24"
            >
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                  <Ban className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-[#172554]">
                  2. False, Fake, Misleading, or Malicious Complaints Are Prohibited
                </h2>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">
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
              className="bg-white border border-slate-200/80 rounded-2xl p-6 sm:p-7 shadow-sm scroll-mt-24"
            >
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-[#7C3AED]/10 text-[#7C3AED] flex items-center justify-center shrink-0">
                  <MessageSquareWarning className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-[#172554]">
                  3. Respectful and Appropriate Language
                </h2>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">
                Students must communicate clearly, factually, and respectfully in all complaint
                titles, descriptions, and evidence notes. Abusive, threatening, defamatory,
                harassing, discriminatory, or vulgar language directed toward any student, faculty
                member, staff member, or college authority is strictly prohibited.
              </p>
            </section>

            {/* Section 4 */}
            <section
              id="account-integrity"
              className="bg-white border border-slate-200/80 rounded-2xl p-6 sm:p-7 shadow-sm scroll-mt-24"
            >
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-[#0F766E]/10 text-[#0F766E] flex items-center justify-center shrink-0">
                  <UserX className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-[#172554]">
                  4. Prohibition of Impersonation and Login Credential Misuse
                </h2>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">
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
              className="bg-white border border-slate-200/80 rounded-2xl p-6 sm:p-7 shadow-sm scroll-mt-24"
            >
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-[#172554]">
                  5. Unauthorized Access, Manipulation, or Portal Disruption
                </h2>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">
                Any attempt to bypass authentication, probe or exploit database security rules,
                access restricted staff or Management dashboards, tamper with complaint statuses or
                ticket counters, automate bulk spam submissions, or otherwise disrupt the normal
                availability of the SJNEX portal is strictly prohibited.
              </p>
            </section>

            {/* Section 6: HIGH-VISIBILITY STUDENT MISUSE & DISCIPLINARY ACTIONS */}
            <section
              id="misuse-disciplinary"
              className="bg-gradient-to-br from-[#0F172A] via-[#172554] to-[#1E3A8A] text-white border-2 border-[#FEF3C7]/60 rounded-2xl p-6 sm:p-8 shadow-md scroll-mt-24"
            >
              <div className="flex items-start gap-3.5 mb-5">
                <div className="w-11 h-11 rounded-xl bg-[#FEF3C7] text-[#172554] flex items-center justify-center shrink-0 shadow-xs">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#FEF3C7]">
                    Important Institutional Notice
                  </p>
                  <h2 className="text-xl font-extrabold text-white mt-0.5">
                    Student Misuse &amp; Disciplinary Actions
                  </h2>
                </div>
              </div>

              <div className="space-y-4 text-sm sm:text-[15px] text-slate-100 leading-relaxed bg-white/8 border border-white/15 rounded-xl p-5">
                <p>
                  Students are strictly expected to use the SJNEX portal responsibly and submit only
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
                <p className="pt-2 border-t border-white/15 font-semibold text-[#FEF3C7] flex items-start gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-[#FEF3C7] shrink-0 mt-0.5" />
                  <span>
                    Submitting genuine complaints in good faith will never be considered misuse.
                  </span>
                </p>
              </div>
            </section>

            {/* Section 7 */}
            <section
              id="governance"
              className="bg-white border border-slate-200/80 rounded-2xl p-6 sm:p-7 shadow-sm scroll-mt-24"
            >
              <h2 className="text-lg font-bold text-[#172554] mb-3">
                7. Institutional Governance &amp; Policy Acceptance
              </h2>
              <p className="text-sm text-slate-700 leading-relaxed">
                When a student accepts the Privacy Policy and these Terms &amp; Conditions during
                registration, SJNEX securely records the confirmation status, policy version (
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
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#1D4ED8] shadow-sm transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                {returnLabel}
              </button>
              <button
                type="button"
                onClick={onSwitchToPrivacy}
                className="px-5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#172554] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
              >
                ← View Privacy Policy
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
          <p className="text-[#FEF3C7]">Terms &amp; Conditions · Version {LEGAL_POLICY_VERSION}</p>
        </div>
      </footer>
    </div>
  );
};
