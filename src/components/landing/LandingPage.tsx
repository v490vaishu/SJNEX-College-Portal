import React, { useState } from 'react';
import {
  ArrowRight,
  Search,
  Shield,
  Lock,
  Bell,
  FileCheck2,
  Building2,
  Users,
  ClipboardCheck,
  BarChart3,
  Menu,
  X,
  CheckCircle2,
  BookOpen,
} from 'lucide-react';
import { CollegeCampusImage, CollegeLogo } from '../common/BrandAssets';
import { FIREBASE_PROJECT_ID } from '../../firebase/config';
import { useLegalNavigation } from '../../context/LegalContext';
import {
  HOD_ROLES,
  HOD_ROLE_META,
  LoginPortalType,
} from '../../types/sjnex';

interface LandingPageProps {
  onOpenAuth: (portal: LoginPortalType, mode?: 'login' | 'register') => void;
}

const WORKFLOW_TABS = [
  {
    id: 'hod',
    label: 'Branch HOD Resolution',
    summary: 'Complaints route directly to the assigned Branch HOD or Others Coordinator for swift action.',
    steps: [
      { actor: 'Student', detail: 'Submits grievance under Civil, CAI, CSE, ECE, CSE-DS, EEE, Mechanical, or Others.' },
      { actor: 'Branch HOD', detail: 'Acknowledges, updates status (Pending / In Process), and marks Solved.' },
      { actor: 'Student Confirmation', detail: 'Confirms successful resolution or reopens the same Ticket ID if unresolved.' },
    ],
  },
  {
    id: 'principal',
    label: 'Principal Escalation Workflow',
    summary: 'HODs/Coordinators escalate cross-branch or unresolved matters to the Principal with a mandatory reason.',
    steps: [
      { actor: 'Student', detail: 'Submits complaint and tracks live workflow updates.' },
      { actor: 'Branch HOD', detail: 'Reviews category ticket and forwards to Principal with a mandatory reason.' },
      { actor: 'Principal', detail: 'Views all forwarded complaints, sends instructions to HOD, or resolves directly.' },
      { actor: 'Student Confirmation', detail: 'Reviews final resolution and confirms closure or requests reopening.' },
    ],
  },
  {
    id: 'management',
    label: 'Management Escalation Path',
    summary: 'Used when matters require executive approval, budget sanction, or college-wide governance.',
    steps: [
      { actor: 'Student', detail: 'Files grievance with unique sequential ticket number (identity protected).' },
      { actor: 'Branch HOD', detail: 'Performs branch-level review and forwards to the Principal.' },
      { actor: 'Principal', detail: 'Escalates to Management with justification when executive approval is required.' },
      { actor: 'Management', detail: 'Reviews college-wide records, replies to Principal, approves/rejects, or marks Solved.' },
      { actor: 'Student Confirmation', detail: 'Confirms resolution successfully closed or reopens the same Ticket ID.' },
    ],
  },
] as const;

export const LandingPage: React.FC<LandingPageProps> = ({ onOpenAuth }) => {
  const { openLegalPage } = useLegalNavigation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [activeWorkflow, setActiveWorkflow] = useState<'hod' | 'principal' | 'management'>('hod');
  const [showGuideModal, setShowGuideModal] = useState(false);

  const selectedWorkflow = WORKFLOW_TABS.find((w) => w.id === activeWorkflow) ?? WORKFLOW_TABS[0];

  return (
    <div id="home" className="min-h-screen bg-[#EBF1F9] text-[#1E293B] flex flex-col">
      {/* Strict 3-Zone Institutional Top Navigation */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#32A9D6]/25 shadow-2xs">
        <div className="h-1 w-full bg-[linear-gradient(to_right,#356AE6,#32A9D6,#16A765,#E6B800,#ED8533,#E53950,#E83E8C)]" />
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a href="#home" className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <CollegeLogo size="sm" />
            <div className="leading-tight">
              <div className="text-base font-extrabold tracking-tight">
                <span className="text-[#E83E8C]">Bright</span>
                <span className="text-[#356AE6]">Move</span>
              </div>
              <div className="hidden sm:block text-[11px] font-semibold text-[#475569]">
                SJCET Yemmiganur
              </div>
            </div>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-semibold text-[#334155]">
            <a href="#home" className="hover:text-[#E83E8C] transition-colors whitespace-nowrap shrink-0">
              Home
            </a>
            <a href="#about" className="hover:text-[#356AE6] transition-colors whitespace-nowrap shrink-0">
              About BrightMove
            </a>
            <a href="#how-it-works" className="hover:text-[#32A9D6] transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#contact" className="hover:text-[#16A765] transition-colors whitespace-nowrap shrink-0">
              Contact / Help
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth('student', 'login')}
              className="px-5 py-2 rounded-xl bg-[linear-gradient(135deg,#356AE6,#E83E8C)] text-white text-sm font-semibold hover:opacity-90 shadow-sm transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0"
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              className="md:hidden p-2 rounded-xl border border-[#32A9D6]/40 text-[#356AE6] hover:bg-[#32A9D6]/10 cursor-pointer"
              aria-label="Toggle menu"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileNavOpen && (
          <div className="md:hidden bg-white border-t border-[#D4E0F0] px-4 py-4 space-y-1.5">
            {[
              { href: '#home', label: 'Home' },
              { href: '#about', label: 'About BrightMove' },
              { href: '#how-it-works', label: 'How It Works' },
              { href: '#contact', label: 'Contact / Help' },
            ].map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileNavOpen(false)}
                className="block px-3.5 py-2.5 rounded-xl text-sm font-semibold text-[#1E293B] hover:bg-[#32A9D6]/12 hover:text-[#356AE6]"
              >
                {link.label}
              </a>
            ))}
          </div>
        )}
      </header>

      {/* Hero Section — Balanced Medium-Intensity Blue → Sky Blue → Rose Pink Gradient */}
      <section className="relative overflow-hidden bg-[linear-gradient(135deg,#356AE6_0%,#32A9D6_52%,#E83E8C_100%)] border-b border-[#356AE6]/25">
        <div className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-[#F2C94C]/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -right-20 w-80 h-80 rounded-full bg-[#527FEA]/25 blur-3xl" />
        <div className="relative max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-extrabold text-[#F2C94C] tracking-wide mb-3">
                BrightMove · St. John&apos;s College of Engineering and Technology, Yemmiganur
              </p>
              <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-extrabold tracking-tight leading-[1.12] text-white">
                BrightMove – Smart College Grievance Management
              </h1>
              <p className="mt-5 text-base sm:text-lg text-white/95 leading-relaxed max-w-xl font-semibold">
                A Transparent, Secure and Accountable Grievance Resolution System.
              </p>
              <p className="mt-3 text-sm text-white/85 leading-relaxed max-w-xl">
                Built for SJCET students, operational administrators, and college management with strict role-isolated student privacy, transactional ticket numbering, and real-time status tracking.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => onOpenAuth('student', 'register')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#F2C94C] text-[#3B2B00] text-sm font-bold hover:bg-[#E6B800] shadow-md hover:-translate-y-0.5 transition-all duration-150 cursor-pointer whitespace-nowrap"
                >
                  Get Started
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('student', 'login')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white border border-white/60 text-[#356AE6] text-sm font-bold hover:bg-white/90 shadow-md transition-all duration-150 cursor-pointer whitespace-nowrap"
                >
                  <Search className="w-4 h-4" />
                  Track Complaint
                </button>
              </div>

              <div className="mt-8 pt-6 border-t border-white/25 space-y-2.5 text-xs text-white/90">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <button
                    type="button"
                    onClick={() => onOpenAuth('student', 'login')}
                    className="text-white hover:text-[#F2C94C] hover:underline font-bold cursor-pointer"
                  >
                    Student Login
                  </button>
                  <span aria-hidden="true" className="text-white/50">·</span>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('principal', 'login')}
                    className="text-white hover:text-[#F2C94C] hover:underline font-bold cursor-pointer"
                  >
                    Principal Login
                  </button>
                  <span aria-hidden="true" className="text-white/50">·</span>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('management', 'login')}
                    className="text-white hover:text-[#F2C94C] hover:underline font-bold cursor-pointer"
                  >
                    Management Login
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px]">
                  <span className="text-[#F2C94C] font-bold">Branch Portals:</span>
                  {HOD_ROLES.map((hodRole) => (
                    <button
                      key={hodRole}
                      type="button"
                      onClick={() => onOpenAuth(hodRole, 'login')}
                      className="text-white/95 hover:text-[#F2C94C] hover:underline font-semibold cursor-pointer"
                    >
                      {HOD_ROLE_META[hodRole].label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 flex">
              <div className="relative w-full rounded-2xl overflow-hidden border-2 border-white/80 bg-[#356AE6]/20 shadow-xl min-h-[280px] lg:min-h-[390px] ring-1 ring-white/40">
                <CollegeCampusImage className="w-full h-full lg:h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#356AE6]/80 via-[#32A9D6]/15 to-transparent" />
                <div className="absolute bottom-0 inset-x-0 p-5 sm:p-6 flex items-end justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <CollegeLogo size="md" className="shadow-md" />
                    <div>
                      <p className="text-sm font-bold text-white">SJCET Campus Portal</p>
                      <p className="text-xs text-white/90">Yemmiganur, Andhra Pradesh · Estd. 2001</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How BrightMove Works — Interactive Workflow Paths */}
      <section id="how-it-works" className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16 w-full">
        <div className="max-w-2xl mb-8">
          <p className="text-xs font-extrabold text-[#E83E8C] mb-1.5">Structured Resolution Paths</p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#356AE6]">How BrightMove Works</h2>
          <p className="text-sm text-[#334155] mt-2 leading-relaxed">
            Every grievance follows a documented institutional workflow. Routine complaints resolve directly without delay, while major escalations pass through formal Management approval before final execution.
          </p>
        </div>

        <div className="bg-white border border-[#32A9D6]/25 rounded-2xl shadow-sm overflow-hidden">
          <div className="h-1 w-full bg-[linear-gradient(to_right,#356AE6,#32A9D6,#16A765,#E6B800,#ED8533,#E53950,#E83E8C)]" />
          <div className="p-5 sm:p-8">
            <div className="flex flex-wrap gap-2 pb-6 border-b border-[#D4E0F0]/85">
              {WORKFLOW_TABS.map((tab) => {
                const active = tab.id === activeWorkflow;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveWorkflow(tab.id)}
                    className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[linear-gradient(135deg,#356AE6,#E83E8C)] text-white shadow-sm'
                        : 'bg-[#32A9D6]/12 text-[#1E293B] hover:bg-[#32A9D6]/22'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <p className="text-sm text-[#334155] mt-5 mb-6">{selectedWorkflow.summary}</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {selectedWorkflow.steps.map((step, idx) => {
                const stepThemes = [
                  {
                    card: 'bg-[linear-gradient(135deg,#356AE6_0%,#527FEA_100%)] border-white/25 text-white',
                    step: 'text-[#F2C94C]',
                    actor: 'text-white bg-white/18 px-2 py-0.5 rounded-md',
                    detail: 'text-white/95',
                    divider: 'border-white/25',
                  },
                  {
                    card: 'bg-[linear-gradient(135deg,#32A9D6_0%,#55BDE3_100%)] border-white/25 text-white',
                    step: 'text-[#F2C94C]',
                    actor: 'text-white bg-white/18 px-2 py-0.5 rounded-md',
                    detail: 'text-white/95',
                    divider: 'border-white/25',
                  },
                  {
                    card: 'bg-[linear-gradient(135deg,#E83E8C_0%,#F064A6_100%)] border-white/25 text-white',
                    step: 'text-[#F2C94C]',
                    actor: 'text-white bg-white/18 px-2 py-0.5 rounded-md',
                    detail: 'text-white/95',
                    divider: 'border-white/25',
                  },
                  {
                    card: 'bg-[linear-gradient(135deg,#ED8533_0%,#F29B50_100%)] border-white/25 text-white',
                    step: 'text-[#3B2B00] bg-[#F2C94C] px-2 py-0.5 rounded-md',
                    actor: 'text-white bg-white/18 px-2 py-0.5 rounded-md',
                    detail: 'text-white/95',
                    divider: 'border-white/25',
                  },
                  {
                    card: 'bg-[linear-gradient(135deg,#16A765_0%,#28B982_100%)] border-white/25 text-white',
                    step: 'text-[#F2C94C]',
                    actor: 'text-white bg-white/18 px-2 py-0.5 rounded-md',
                    detail: 'text-white/95',
                    divider: 'border-white/25',
                  },
                ];
                const theme = stepThemes[idx % stepThemes.length];
                return (
                  <div
                    key={`${selectedWorkflow.id}-${idx}`}
                    className={`relative overflow-hidden ${theme.card} border rounded-2xl flex flex-col justify-between shadow-md hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200`}
                  >
                    <div className="p-5">
                      <div className={`flex items-center justify-between gap-2 mb-3 pb-2.5 border-b ${theme.divider}`}>
                        <span className={`text-xs font-mono font-bold tabular-nums ${theme.step}`}>
                          Step {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className={`text-[11px] font-bold ${theme.actor}`}>{step.actor}</span>
                      </div>
                      <p className={`text-xs sm:text-sm leading-relaxed font-medium ${theme.detail}`}>
                        {step.detail}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Four Institutional Role Descriptions — Clean White Cards with Vibrant Exact-Hex Identity */}
      <section id="about" className="bg-white border-y border-[#32A9D6]/25 py-16">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-extrabold text-[#E83E8C] mb-1.5">Role-Based Governance</p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#356AE6]">
              Four Dedicated Institutional Dashboards
            </h2>
            <p className="text-sm text-[#334155] mt-2 leading-relaxed">
              Each participant signs into a visually distinct, authorized workspace tailored to their operational duties and enforced by Firestore security rules.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Student: Full Medium-Tone Blue #356AE6 → #527FEA */}
            <div className="relative overflow-hidden bg-[linear-gradient(145deg,#356AE6_0%,#527FEA_100%)] border border-white/25 text-white rounded-2xl flex flex-col justify-between shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-200">
              <div className="pointer-events-none absolute -right-8 -top-8 w-28 h-28 rounded-full bg-white/12" />
              <div className="relative p-6 flex-1 flex flex-col justify-between">
                <div>
                  <div className="w-12 h-12 rounded-xl bg-white/20 border border-white/30 text-white flex items-center justify-center mb-4 shadow-xs">
                    <Users className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-extrabold text-white">01. Student Portal</h3>
                  <p className="text-sm text-white/90 mt-2 leading-relaxed">
                    Submit grievances across all 8 campus categories, track live progress, and confirm final resolution or reopen the same Ticket ID if unresolved.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenAuth('student', 'login')}
                  className="mt-6 self-start px-3.5 py-2 rounded-xl bg-white text-[#356AE6] hover:bg-[#F2C94C] hover:text-[#3B2B00] text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer whitespace-nowrap"
                >
                  Open Student Login <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Branch HOD / Coordinator Consoles: Full Medium-Tone Sky Blue #32A9D6 → #55BDE3 */}
            <div className="relative overflow-hidden bg-[linear-gradient(145deg,#32A9D6_0%,#55BDE3_100%)] border border-white/25 text-white rounded-2xl flex flex-col justify-between shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-200">
              <div className="pointer-events-none absolute -right-8 -top-8 w-28 h-28 rounded-full bg-white/14" />
              <div className="relative p-6 flex-1 flex flex-col justify-between">
                <div>
                  <div className="w-12 h-12 rounded-xl bg-white/22 border border-white/35 text-white flex items-center justify-center mb-4 shadow-xs">
                    <ClipboardCheck className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-extrabold text-white">02. Branch HOD &amp; Coordinator</h3>
                  <p className="text-sm text-white/92 mt-2 leading-relaxed">
                    Eight isolated branch portals (Civil, CAI, CSE, ECE, CSE-DS, EEE, Mechanical, Others). Each HOD reviews only their assigned category without student PII.
                  </p>
                </div>
                <div className="mt-5 flex flex-wrap gap-1.5">
                  {HOD_ROLES.map((hodRole) => (
                    <button
                      key={hodRole}
                      type="button"
                      onClick={() => onOpenAuth(hodRole, 'login')}
                      className="px-2.5 py-1 rounded-lg bg-white/92 border border-white/60 hover:bg-[#F2C94C] hover:border-[#F2C94C] hover:text-[#3B2B00] text-[11px] font-bold text-[#1B7CA0] cursor-pointer transition-colors shadow-2xs"
                    >
                      {HOD_ROLE_META[hodRole].shortLabel}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Principal Console: Full Medium-Tone Rose Pink #E83E8C → #F064A6 */}
            <div className="relative overflow-hidden bg-[linear-gradient(145deg,#E83E8C_0%,#F064A6_100%)] border border-white/25 text-white rounded-2xl flex flex-col justify-between shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-200">
              <div className="pointer-events-none absolute -right-8 -top-8 w-28 h-28 rounded-full bg-white/12" />
              <div className="relative p-6 flex-1 flex flex-col justify-between">
                <div>
                  <div className="w-12 h-12 rounded-xl bg-white/20 border border-white/30 text-white flex items-center justify-center mb-4 shadow-xs">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-extrabold text-white">03. Principal Console</h3>
                  <p className="text-sm text-white/92 mt-2 leading-relaxed">
                    Reviews only HOD-forwarded complaints across all eight categories, issues instructions back to HODs, resolves cases, or forwards to Management.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenAuth('principal', 'login')}
                  className="mt-6 self-start px-3.5 py-2 rounded-xl bg-white text-[#E83E8C] hover:bg-[#F2C94C] hover:text-[#3B2B00] text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer whitespace-nowrap"
                >
                  Principal Login <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Management: Full Medium-Tone Orange #ED8533 → #F29B50 */}
            <div className="relative overflow-hidden bg-[linear-gradient(145deg,#ED8533_0%,#F29B50_100%)] border border-white/25 text-white rounded-2xl flex flex-col justify-between shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-200">
              <div className="pointer-events-none absolute -right-8 -top-8 w-28 h-28 rounded-full bg-white/14" />
              <div className="relative p-6 flex-1 flex flex-col justify-between">
                <div>
                  <div className="w-12 h-12 rounded-xl bg-white/22 border border-white/35 text-white flex items-center justify-center mb-4 shadow-xs">
                    <BarChart3 className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-extrabold text-white">04. Management Suite</h3>
                  <p className="text-sm text-white/92 mt-2 leading-relaxed">
                    College-wide console across all eight categories with student identity lookup, branch reports, Principal replies, approvals, audit logs, and role slot control.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenAuth('management', 'login')}
                  className="mt-6 self-start px-3.5 py-2 rounded-xl bg-white text-[#B85914] hover:bg-[#F2C94C] hover:text-[#3B2B00] text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer whitespace-nowrap"
                >
                  Management Login <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Key Features & Privacy Security Architecture */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5">
            <p className="text-xs font-extrabold text-[#E83E8C] mb-1.5">Privacy &amp; Security Architecture</p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#356AE6]">
              Database-Enforced Student Confidentiality
            </h2>
            <p className="text-sm text-[#334155] mt-3 leading-relaxed">
              Privacy in BrightMove is never a cosmetic frontend toggle. Student identity records are stored in separate collections (<span className="font-mono text-xs text-[#2852C2]">users</span> and <span className="font-mono text-xs text-[#2852C2]">complaintPrivateLinks</span>) locked by Cloud Firestore Security Rules so Branch HODs/Coordinators and the Principal receive <span className="font-mono text-xs text-[#B32438]">PERMISSION_DENIED</span> on any direct identity lookup.
            </p>
            <div className="mt-6 space-y-3">
              {[
                'Zero phone number collection anywhere in the platform.',
                'Students can never self-register or escalate to Admin or Management roles.',
                'Soft-delete only via Management with mandatory reason and immutable audit log.',
                'Transactional yearly ticket counter prevents duplicate ticket IDs.',
              ].map((item) => (
                <div key={item} className="flex items-start gap-2.5 text-sm text-[#1E293B]">
                  <CheckCircle2 className="w-4 h-4 text-[#16A765] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => openLegalPage('privacy', 'Back to Home')}
                className="px-4 py-2 rounded-xl border border-[#356AE6]/30 bg-white text-xs font-semibold text-[#16A765] hover:bg-[#356AE6] hover:text-white shadow-2xs transition-colors cursor-pointer"
              >
                Read Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => openLegalPage('terms', 'Back to Home')}
                className="px-4 py-2 rounded-xl border border-[#356AE6]/30 bg-white text-xs font-semibold text-[#2852C2] hover:bg-[#356AE6] hover:text-white shadow-2xs transition-colors cursor-pointer"
              >
                Read Terms &amp; Conditions
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Rose Pink #E83E8C */}
            <div className="relative overflow-hidden bg-[linear-gradient(145deg,#E83E8C_0%,#F064A6_100%)] border border-white/25 text-white rounded-2xl shadow-md hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200">
              <div className="pointer-events-none absolute -right-6 -top-6 w-24 h-24 rounded-full bg-white/14" />
              <div className="relative p-5">
                <div className="w-11 h-11 rounded-xl bg-white/22 border border-white/35 text-white flex items-center justify-center mb-3.5 shadow-xs">
                  <Lock className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-extrabold text-white">Split Identity Storage</h3>
                <p className="text-xs text-white/92 mt-1.5 leading-relaxed">
                  Complaint documents store only ticket number, category, location, description, and workflow state. Identity mapping stays isolated for Management.
                </p>
              </div>
            </div>

            {/* Yellow #E6B800 (Dark readable ink) */}
            <div className="relative overflow-hidden bg-[linear-gradient(145deg,#E6B800_0%,#F2C94C_100%)] border border-[#C49A00]/40 text-[#3B2B00] rounded-2xl shadow-md hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200">
              <div className="pointer-events-none absolute -right-6 -top-6 w-24 h-24 rounded-full bg-white/25" />
              <div className="relative p-5">
                <div className="w-11 h-11 rounded-xl bg-white/40 border border-white/60 text-[#3B2B00] flex items-center justify-center mb-3.5 shadow-xs">
                  <FileCheck2 className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-extrabold text-[#2E2100]">Sequential Ticket Ledger</h3>
                <p className="text-xs text-[#3B2B00]/95 mt-1.5 leading-relaxed font-medium">
                  Atomic Firestore transactions generate sequential yearly ticket identifiers with zero collisions or duplicates.
                </p>
              </div>
            </div>

            {/* Red #E53950 */}
            <div className="relative overflow-hidden bg-[linear-gradient(145deg,#E53950_0%,#F05B68_100%)] border border-white/25 text-white rounded-2xl shadow-md hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200">
              <div className="pointer-events-none absolute -right-6 -top-6 w-24 h-24 rounded-full bg-white/14" />
              <div className="relative p-5">
                <div className="w-11 h-11 rounded-xl bg-white/22 border border-white/35 text-white flex items-center justify-center mb-3.5 shadow-xs">
                  <Bell className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-extrabold text-white">Real-Time Role Alerts</h3>
                <p className="text-xs text-white/92 mt-1.5 leading-relaxed">
                  Every workflow handoff pushes instant role-scoped Firestore notifications with unread counters and full timestamped history.
                </p>
              </div>
            </div>

            {/* Green #16A765 */}
            <div className="relative overflow-hidden bg-[linear-gradient(145deg,#16A765_0%,#28B982_100%)] border border-white/25 text-white rounded-2xl shadow-md hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200">
              <div className="pointer-events-none absolute -right-6 -top-6 w-24 h-24 rounded-full bg-white/14" />
              <div className="relative p-5">
                <div className="w-11 h-11 rounded-xl bg-white/22 border border-white/35 text-white flex items-center justify-center mb-3.5 shadow-xs">
                  <Shield className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-extrabold text-white">Strict ₹0 Free-Tier Design</h3>
                <p className="text-xs text-white/92 mt-1.5 leading-relaxed">
                  Operates entirely on Firebase Spark tier (<span className="font-mono text-[#F2C94C] font-bold">{FIREBASE_PROJECT_ID}</span>). Paid Storage uploads and paid Cloud Functions email triggers stay disabled and transparently logged.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Contact / Help & Setup Guide Trigger */}
      <section id="contact" className="bg-white border-t border-[#32A9D6]/30 py-14">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#356AE6_0%,#32A9D6_50%,#E83E8C_100%)] p-6 sm:p-8 text-white shadow-md border border-white/20 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="pointer-events-none absolute -right-10 -top-10 w-44 h-44 rounded-full bg-[#F2C94C]/25" />
            <div className="relative">
              <p className="text-xs font-bold text-[#F2C94C] mb-1">Contact &amp; Institutional Support</p>
              <h2 className="text-xl sm:text-2xl font-extrabold text-white">
                Need Help Accessing Your BrightMove Portal?
              </h2>
              <p className="text-sm text-white/90 mt-1.5 max-w-2xl leading-relaxed">
                St. John&apos;s College of Engineering and Technology (SJCET), Yerrakota, Yemmiganur, Kurnool District, Andhra Pradesh, India. For staff provisioning or account recovery, contact the SJCET Management Office.
              </p>
            </div>
            <div className="relative flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setShowGuideModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/18 border border-white/35 text-sm font-semibold text-white hover:bg-white/28 transition-colors cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4 text-[#F2C94C]" />
                Firebase &amp; Setup Guide
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('student', 'login')}
                className="px-5 py-2.5 rounded-xl bg-[#F2C94C] text-[#3B2B00] text-sm font-bold hover:bg-white shadow-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                Open Portal Login
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Institutional Footer */}
      <footer className="bg-[linear-gradient(135deg,#356AE6_0%,#32A9D6_100%)] text-white/95 border-t-4 border-[#E83E8C] mt-auto">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <CollegeLogo size="sm" className="ring-1 ring-white/20" />
              <div>
                <p className="text-sm font-bold text-white">
                  BrightMove – Smart College Grievance Management &amp; Resolution System.
                </p>
                <p className="text-xs text-white/85 mt-0.5">
                  St. John&apos;s College of Engineering and Technology, Yemmiganur.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
              <button
                type="button"
                onClick={() => openLegalPage('privacy', 'Back to Home')}
                className="text-white/90 hover:text-[#F2C94C] underline-offset-4 hover:underline transition-colors cursor-pointer"
              >
                Privacy Policy
              </button>
              <span className="text-white/30" aria-hidden="true">
                |
              </span>
              <button
                type="button"
                onClick={() => openLegalPage('terms', 'Back to Home')}
                className="text-white/90 hover:text-[#F2C94C] underline-offset-4 hover:underline transition-colors cursor-pointer"
              >
                Terms &amp; Conditions
              </button>
            </div>
          </div>
          <div className="pt-4 border-t border-white/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
            <p className="text-white/80">
              Confidentiality Enforced via Cloud Firestore Security Rules · Strict ₹0 Free-Tier Portal
            </p>
            <p className="text-[#F2C94C] font-semibold">
              Developed by B. Vaishnavi, II-CAI (2025–2026).
            </p>
          </div>
        </div>
      </footer>

      {/* 14-Step Firebase Setup & ₹0 Governance Guide Modal */}
      {showGuideModal && (
        <div className="fixed inset-0 z-50 bg-[#1E293B]/65 flex items-center justify-center p-4">
          <div className="bg-white border border-[#32A9D6]/35 rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-6 py-4 bg-[linear-gradient(135deg,#356AE6,#32A9D6,#E83E8C)] text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">BrightMove Firebase &amp; Application Setup Guide</h3>
                <p className="text-xs text-white/90">
                  Connected Project: {FIREBASE_PROJECT_ID} · Strict ₹0 Free-Tier Policy
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-1.5 rounded-lg text-white/85 hover:bg-white/15 hover:text-white cursor-pointer"
                aria-label="Close guide"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-3 text-xs sm:text-sm text-[#1E293B]">
              {[
                `Step 1: Verified connected Firebase project (${FIREBASE_PROJECT_ID}) without creating a second project or upgrading to Blaze.`,
                'Step 2: Connected Cloud Firestore via firebase-applet-config.json with explicit database ID and startup connectivity validation.',
                'Step 3: Firebase Authentication configured for Email/Password (ensure Email/Password sign-in is enabled in Firebase Console → Authentication → Sign-in method) and Google Sign-In.',
                'Step 4: Collections modeled in Cloud Firestore: roleSlots, users, userRoles, complaints, complaintHistory, complaintPrivateLinks, counters, approvalRequests, notifications, auditLogs, emailLogs, complaintPhotos, and userPhotos.',
                'Step 5: Deployed hardened Firestore Security Rules via free-tier DeployRules workflow and verified with @firebase/eslint-plugin-security-rules.',
                'Step 6: Single-field equality queries prevent missing composite index errors; optional composite indexes are documented in firestore.indexes.json.',
                'Step 7: Zero hardcoded admin emails. Register the first authorized Management account once via /management-login → Secure Initial Management Setup (stored atomically in /roleSlots/management).',
                'Step 8: Register each Branch HOD/Coordinator independently (/civil-hod-login, /cai-hod-login, /cse-hod-login, /ece-hod-login, /cse-ds-hod-login, /eee-hod-login, /mechanical-hod-login, /others-coordinator-login) and /principal-login (or provision vacant slots from Management → Staff & Roles).',
                'Step 9: Test Student registration at /student-login with College Email (@sjcet.ac.in), verify email via link, and confirm student-only role assignment.',
                'Step 10: Verify strict route isolation across Student, all 8 Branch HOD/Coordinator portals, Principal, and Management — unauthorized emails and direct URL visits are blocked.',
                'Step 11: Test Branch HOD resolution, Principal forwarding & instructions, Management escalation, and Student Resolution Confirmation (reopening preserves the exact same Ticket ID and full history).',
                'Step 12: Verify Branch HODs/Coordinators and the Principal are denied access to users and complaintPrivateLinks by Firestore rules.',
                'Step 13: Confirm real-time Firestore notification bell updates and unread counts across all portals.',
                'Step 14: Paid-billing features intentionally disabled under ₹0 policy: Firebase Storage binary photo uploads (replaced with compressed Firestore image records & Evidence Notes) and paid Cloud Functions SMTP email dispatch (recorded transparently in emailLogs as pending_free_tier).',
              ].map((line) => (
                <div key={line} className="p-3 rounded-xl bg-[#EBF1F9] border border-[#32A9D6]/25 leading-relaxed">
                  {line}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
