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
  ExternalLink,
} from 'lucide-react';
import { CollegeCampusImage, CollegeLogo } from '../common/BrandAssets';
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

  const selectedWorkflow = WORKFLOW_TABS.find((w) => w.id === activeWorkflow) ?? WORKFLOW_TABS[0];

  return (
    <div id="home" className="min-h-screen bg-[#EBF1F9] text-[#1E293B] flex flex-col">
      {/* Strict 3-Zone Institutional Top Navigation */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#167DA8]/25 shadow-2xs">
        <div className="h-1 w-full bg-[linear-gradient(to_right,#2048B5,#167DA8,#087A45,#C49A00,#C85C16,#C9233A)]" />
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a href="#home" className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <CollegeLogo size="sm" />
            <div className="leading-tight">
              <div className="text-base font-extrabold tracking-tight">
                <span className="text-[#C85C16]">Bright</span>
                <span className="text-[#2048B5]">Move</span>
              </div>
              <div className="hidden sm:block text-[11px] font-semibold text-[#475569]">
                SJCET (Autonomous), Yemmiganur
              </div>
            </div>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-semibold text-[#334155]">
            <a href="#home" className="hover:text-[#C85C16] transition-colors whitespace-nowrap shrink-0">
              Home
            </a>
            <a href="#about" className="hover:text-[#2048B5] transition-colors whitespace-nowrap shrink-0">
              About BrightMove
            </a>
            <a href="#how-it-works" className="hover:text-[#167DA8] transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#contact" className="hover:text-[#087A45] transition-colors whitespace-nowrap shrink-0">
              Contact / Help
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth('student', 'login')}
              className="px-5 py-2 rounded-xl bg-[linear-gradient(135deg,#2048B5,#167DA8)] text-white text-sm font-semibold hover:opacity-90 shadow-sm transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0"
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              className="md:hidden p-2 rounded-xl border border-[#167DA8]/40 text-[#2048B5] hover:bg-[#167DA8]/10 cursor-pointer"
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
                className="block px-3.5 py-2.5 rounded-xl text-sm font-semibold text-[#1E293B] hover:bg-[#167DA8]/12 hover:text-[#2048B5]"
              >
                {link.label}
              </a>
            ))}
          </div>
        )}
      </header>

      {/* Hero Section — Rich Medium-Dark Blue → Sky Blue → Green Gradient */}
      <section className="relative overflow-hidden bg-[linear-gradient(135deg,#2048B5_0%,#167DA8_52%,#087A45_100%)] border-b border-[#2048B5]/35">
        <div className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-[#DDA800]/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -right-20 w-80 h-80 rounded-full bg-[#2F5ED4]/25 blur-3xl" />
        <div className="relative max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-extrabold text-[#F2C94C] tracking-wide mb-3">
                St. Johns College of Engineering &amp; Technology (Autonomous) · Yemmiganur
              </p>
              <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-extrabold tracking-tight leading-[1.12] text-white">
                BrightMove – Student Complaint Portal
              </h1>
              <p className="mt-5 text-base sm:text-lg text-white/95 leading-relaxed max-w-xl font-semibold">
                Submit campus and department complaints, track their status, and confirm resolution in one place.
              </p>
              <p className="mt-3 text-sm text-white/85 leading-relaxed max-w-xl">
                An independent complaint management portal built for students, Heads of Departments, the Principal, and Management of St. Johns College of Engineering &amp; Technology (Autonomous). Student identity stays private from department staff and is visible only to authorized Management.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => onOpenAuth('student', 'register')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#DDA800] text-[#2B2000] text-sm font-bold hover:bg-[#C49A00] shadow-md hover:-translate-y-0.5 transition-all duration-150 cursor-pointer whitespace-nowrap"
                >
                  Get Started
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('student', 'login')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white border border-white/60 text-[#2048B5] text-sm font-bold hover:bg-white/90 shadow-md transition-all duration-150 cursor-pointer whitespace-nowrap"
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
              <div className="relative w-full rounded-2xl overflow-hidden border-2 border-white/80 bg-[#2048B5]/20 shadow-xl min-h-[280px] lg:min-h-[390px] ring-1 ring-white/40">
                <CollegeCampusImage className="w-full h-full lg:h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#2048B5]/80 via-[#167DA8]/15 to-transparent" />
                <div className="absolute bottom-0 inset-x-0 p-5 sm:p-6 flex items-end justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <CollegeLogo size="md" className="shadow-md" />
                    <div>
                      <p className="text-sm font-bold text-white">St. Johns College of Engineering &amp; Technology (Autonomous)</p>
                      <p className="text-xs text-white/90">Yerrakota, Yemmiganur – 518360 · Estd. 2001 · Affiliated to JNTUA · NAAC Accredited</p>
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
          <p className="text-xs font-extrabold text-[#C85C16] mb-1.5">Complaint Workflow</p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#2048B5]">How BrightMove Works</h2>
          <p className="text-sm text-[#334155] mt-2 leading-relaxed">
            Every complaint follows a clear step-by-step process. Routine issues are handled by the concerned department, while matters needing higher approval move to the Principal and Management.
          </p>
        </div>

        <div className="bg-white border border-[#167DA8]/25 rounded-2xl shadow-sm overflow-hidden">
          <div className="h-1 w-full bg-[linear-gradient(to_right,#2048B5,#167DA8,#087A45,#C49A00,#C85C16,#C9233A)]" />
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
                        ? 'bg-[linear-gradient(135deg,#2048B5,#167DA8)] text-white shadow-sm'
                        : 'bg-[#167DA8]/12 text-[#1E293B] hover:bg-[#167DA8]/22'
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
                    card: 'bg-[linear-gradient(135deg,#2048B5_0%,#2F5ED4_100%)] border-white/25 text-white',
                    step: 'text-[#F2C94C]',
                    actor: 'text-white bg-white/18 px-2 py-0.5 rounded-md',
                    detail: 'text-white/95',
                    divider: 'border-white/25',
                  },
                  {
                    card: 'bg-[linear-gradient(135deg,#167DA8_0%,#2196C4_100%)] border-white/25 text-white',
                    step: 'text-[#F2C94C]',
                    actor: 'text-white bg-white/18 px-2 py-0.5 rounded-md',
                    detail: 'text-white/95',
                    divider: 'border-white/25',
                  },
                  {
                    card: 'bg-[linear-gradient(135deg,#C9233A_0%,#DF344C_100%)] border-white/25 text-white',
                    step: 'text-[#F2C94C]',
                    actor: 'text-white bg-white/18 px-2 py-0.5 rounded-md',
                    detail: 'text-white/95',
                    divider: 'border-white/25',
                  },
                  {
                    card: 'bg-[linear-gradient(135deg,#C85C16_0%,#DE7224_100%)] border-white/25 text-white',
                    step: 'text-[#2B2000] bg-[#DDA800] px-2 py-0.5 rounded-md',
                    actor: 'text-white bg-white/18 px-2 py-0.5 rounded-md',
                    detail: 'text-white/95',
                    divider: 'border-white/25',
                  },
                  {
                    card: 'bg-[linear-gradient(135deg,#087A45_0%,#0E9657_100%)] border-white/25 text-white',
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
      <section id="about" className="bg-white border-y border-[#167DA8]/25 py-16">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-extrabold text-[#087A45] mb-1.5">Role-Based Access</p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#2048B5]">
              Four Dedicated Role Portals
            </h2>
            <p className="text-sm text-[#334155] mt-2 leading-relaxed">
              Each role signs into its own portal with access limited to the complaints and actions assigned to that position.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Student: Full Medium-Tone Blue #2048B5 → #2F5ED4 */}
            <div className="relative overflow-hidden bg-[linear-gradient(145deg,#2048B5_0%,#2F5ED4_100%)] border border-white/25 text-white rounded-2xl flex flex-col justify-between shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-200">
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
                  className="mt-6 self-start px-3.5 py-2 rounded-xl bg-white text-[#2048B5] hover:bg-[#DDA800] hover:text-[#2B2000] text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer whitespace-nowrap"
                >
                  Open Student Login <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Branch HOD / Coordinator Consoles: Full Medium-Tone Sky Blue #167DA8 → #2196C4 */}
            <div className="relative overflow-hidden bg-[linear-gradient(145deg,#167DA8_0%,#2196C4_100%)] border border-white/25 text-white rounded-2xl flex flex-col justify-between shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-200">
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
                      className="px-2.5 py-1 rounded-lg bg-white/92 border border-white/60 hover:bg-[#DDA800] hover:border-[#DDA800] hover:text-[#2B2000] text-[11px] font-bold text-[#0F5F82] cursor-pointer transition-colors shadow-2xs"
                    >
                      {HOD_ROLE_META[hodRole].shortLabel}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Principal Console: Rich Medium-Dark Green #087A45 → #0E9657 */}
            <div className="relative overflow-hidden bg-[linear-gradient(145deg,#087A45_0%,#0E9657_100%)] border border-white/25 text-white rounded-2xl flex flex-col justify-between shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-200">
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
                  className="mt-6 self-start px-3.5 py-2 rounded-xl bg-white text-[#087A45] hover:bg-[#DDA800] hover:text-[#2B2000] text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer whitespace-nowrap"
                >
                  Principal Login <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Management: Full Medium-Tone Orange #C85C16 → #DE7224 */}
            <div className="relative overflow-hidden bg-[linear-gradient(145deg,#C85C16_0%,#DE7224_100%)] border border-white/25 text-white rounded-2xl flex flex-col justify-between shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-200">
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
                  className="mt-6 self-start px-3.5 py-2 rounded-xl bg-white text-[#9A430D] hover:bg-[#DDA800] hover:text-[#2B2000] text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer whitespace-nowrap"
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
            <p className="text-xs font-extrabold text-[#167DA8] mb-1.5">Student Confidentiality</p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#2048B5]">
              How Student Privacy Is Protected
            </h2>
            <p className="text-sm text-[#334155] mt-3 leading-relaxed">
              Student personal details are kept separate from complaint descriptions. Branch HODs, the Others Coordinator, and the Principal only see the ticket number, category, location, and issue details—never your name, roll number, or email address.
            </p>
            <div className="mt-6 space-y-3">
              {[
                'Student phone numbers are never collected on BrightMove.',
                'Students can only register for student accounts and cannot access staff portals.',
                'Removed complaints require a written reason from Management and remain in the history.',
                'Every complaint receives a unique yearly ticket number.',
              ].map((item) => (
                <div key={item} className="flex items-start gap-2.5 text-sm text-[#1E293B]">
                  <CheckCircle2 className="w-4 h-4 text-[#087A45] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => openLegalPage('privacy', 'Back to Home')}
                className="px-4 py-2 rounded-xl border border-[#2048B5]/30 bg-white text-xs font-semibold text-[#087A45] hover:bg-[#2048B5] hover:text-white shadow-2xs transition-colors cursor-pointer"
              >
                Read Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => openLegalPage('terms', 'Back to Home')}
                className="px-4 py-2 rounded-xl border border-[#2048B5]/30 bg-white text-xs font-semibold text-[#18378E] hover:bg-[#2048B5] hover:text-white shadow-2xs transition-colors cursor-pointer"
              >
                Read Terms &amp; Conditions
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Blue #2048B5 */}
            <div className="relative overflow-hidden bg-[linear-gradient(145deg,#2048B5_0%,#2F5ED4_100%)] border border-white/25 text-white rounded-2xl shadow-md hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200">
              <div className="pointer-events-none absolute -right-6 -top-6 w-24 h-24 rounded-full bg-white/14" />
              <div className="relative p-5">
                <div className="w-11 h-11 rounded-xl bg-white/22 border border-white/35 text-white flex items-center justify-center mb-3.5 shadow-xs">
                  <Lock className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-extrabold text-white">Split Identity Storage</h3>
                <p className="text-xs text-white/92 mt-1.5 leading-relaxed">
                  Complaint records hold only the ticket number, category, location, description, and status. Student identity is kept separate for Management review only.
                </p>
              </div>
            </div>

            {/* Yellow #C49A00 (Dark readable ink) */}
            <div className="relative overflow-hidden bg-[linear-gradient(145deg,#C49A00_0%,#DDA800_100%)] border border-[#8A6C00]/40 text-[#2B2000] rounded-2xl shadow-md hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200">
              <div className="pointer-events-none absolute -right-6 -top-6 w-24 h-24 rounded-full bg-white/25" />
              <div className="relative p-5">
                <div className="w-11 h-11 rounded-xl bg-white/40 border border-white/60 text-[#2B2000] flex items-center justify-center mb-3.5 shadow-xs">
                  <FileCheck2 className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-extrabold text-[#1E1600]">Unique Ticket Numbers</h3>
                <p className="text-xs text-[#2B2000]/95 mt-1.5 leading-relaxed font-medium">
                  Every submitted complaint gets its own sequential yearly ticket number, making follow-up and reopening easy to track.
                </p>
              </div>
            </div>

            {/* Red #C9233A */}
            <div className="relative overflow-hidden bg-[linear-gradient(145deg,#C9233A_0%,#DF344C_100%)] border border-white/25 text-white rounded-2xl shadow-md hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200">
              <div className="pointer-events-none absolute -right-6 -top-6 w-24 h-24 rounded-full bg-white/14" />
              <div className="relative p-5">
                <div className="w-11 h-11 rounded-xl bg-white/22 border border-white/35 text-white flex items-center justify-center mb-3.5 shadow-xs">
                  <Bell className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-extrabold text-white">Status Notifications</h3>
                <p className="text-xs text-white/92 mt-1.5 leading-relaxed">
                  Students and assigned staff receive instant in-portal alerts whenever a complaint is forwarded, updated, or resolved.
                </p>
              </div>
            </div>

            {/* Green #087A45 */}
            <div className="relative overflow-hidden bg-[linear-gradient(145deg,#087A45_0%,#0E9657_100%)] border border-white/25 text-white rounded-2xl shadow-md hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200">
              <div className="pointer-events-none absolute -right-6 -top-6 w-24 h-24 rounded-full bg-white/14" />
              <div className="relative p-5">
                <div className="w-11 h-11 rounded-xl bg-white/22 border border-white/35 text-white flex items-center justify-center mb-3.5 shadow-xs">
                  <Shield className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-extrabold text-white">Free &amp; Independent Portal</h3>
                <p className="text-xs text-white/92 mt-1.5 leading-relaxed">
                  BrightMove is free to use with no ads or paid add-ons. It is an independently developed portal built separately from the official college website.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Official College Information & Contact Section (Separated from BrightMove Portal Support) */}
      <section id="contact" className="bg-white border-t border-[#167DA8]/30 py-14">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="relative overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#2048B5_0%,#167DA8_50%,#087A45_100%)] p-6 sm:p-8 text-white shadow-md border border-white/20 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <div className="pointer-events-none absolute -right-10 -top-10 w-44 h-44 rounded-full bg-[#DDA800]/25" />
            <div className="relative space-y-2 max-w-3xl">
              <p className="text-xs font-bold text-[#F2C94C]">Official College Information</p>
              <h2 className="text-xl sm:text-2xl font-extrabold text-white">
                St. Johns College of Engineering &amp; Technology (Autonomous)
              </h2>
              <p className="text-sm text-white/92 leading-relaxed">
                Yerrakota, Yemmiganur – 518360, Kurnool District, Andhra Pradesh, India.
              </p>
              <p className="text-xs text-white/85 leading-relaxed">
                Established 2001 · Approved by AICTE, New Delhi · Affiliated to JNTUA, Anantapur · Recognized by UGC under Sections 2(f) &amp; 12(B) · NAAC Accredited · NBA Accredited (CSE, ECE, EEE) · ISO 9001:2015 Certified.
              </p>
              <div className="pt-1 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-white/95">
                <span>
                  <strong className="text-[#F2C94C]">Principal:</strong>{' '}
                  <a href="mailto:principal@sjcet.ac.in" className="hover:underline font-semibold">
                    principal@sjcet.ac.in
                  </a>
                </span>
                <span>
                  <strong className="text-[#F2C94C]">Phone:</strong> +91-9963623801, +91-9394228566
                </span>
                <span>
                  <strong className="text-[#F2C94C]">Office:</strong> 08512-228531
                </span>
              </div>
              <p className="text-[11px] text-white/80 pt-1">
                BrightMove Portal Support: For student login help, staff account activation, or portal issues, please contact the college Management Office. BrightMove is an independent complaint portal and is separate from the official college website.
              </p>
            </div>
            <div className="relative flex flex-wrap items-center gap-3 shrink-0">
              <a
                href="https://www.sjcet.ac.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/18 border border-white/35 text-sm font-semibold text-white hover:bg-white/28 transition-colors cursor-pointer whitespace-nowrap"
              >
                <ExternalLink className="w-4 h-4 text-[#F2C94C]" />
                Official Website
              </a>
              <button
                type="button"
                onClick={() => onOpenAuth('student', 'login')}
                className="px-5 py-2.5 rounded-xl bg-[#DDA800] text-[#2B2000] text-sm font-bold hover:bg-white shadow-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                Open Portal Login
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Institutional Footer */}
      <footer className="bg-[linear-gradient(135deg,#2048B5_0%,#167DA8_100%)] text-white/95 border-t-4 border-[#C85C16] mt-auto">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <CollegeLogo size="sm" className="ring-1 ring-white/20" />
              <div>
                <p className="text-sm font-bold text-white">
                  BrightMove – Student Complaint Management Portal
                </p>
                <p className="text-xs text-white/85 mt-0.5">
                  St. Johns College of Engineering &amp; Technology (Autonomous), Yerrakota, Yemmiganur – 518360, Andhra Pradesh.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
              <a
                href="https://www.sjcet.ac.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-white/90 hover:text-[#F2C94C] underline-offset-4 hover:underline transition-colors"
              >
                sjcet.ac.in
              </a>
              <span className="text-white/30" aria-hidden="true">
                |
              </span>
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
              Official college details: sjcet.ac.in · Independent BrightMove student complaint portal.
            </p>
            <p className="text-[#F2C94C] font-semibold">
              Developed by B. Vaishnavi, II-CAI (2025–2026).
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};
