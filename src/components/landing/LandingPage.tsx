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

interface LandingPageProps {
  onOpenAuth: (portal: 'student' | 'staff', mode?: 'login' | 'register') => void;
}

const WORKFLOW_TABS = [
  {
    id: 'main',
    label: 'Main Approval Workflow',
    summary: 'Used when resolution requires budget allocation, policy sign-off, or executive authorization.',
    steps: [
      { actor: 'Student', detail: 'Submits complaint and receives unique ticket (SJNEX-2026-XXXX).' },
      { actor: 'Admin 1', detail: 'Reviews privacy-safe details and forwards to Admin 2 with note.' },
      { actor: 'Admin 2', detail: 'Evaluates scope and submits formal Approval Request to Management.' },
      { actor: 'Management', detail: 'Approves or rejects with recorded decision notes (not auto-solved).' },
      { actor: 'Admin 2', detail: 'Forwards Management decision back to Admin 1 for execution.' },
      { actor: 'Admin 1', detail: 'Completes resolution, records proof notes, and marks ticket Solved.' },
      { actor: 'Student', detail: 'Receives real-time notification and reviews final resolution timeline.' },
    ],
  },
  {
    id: 'directA',
    label: 'Direct Workflow A (Admin 1)',
    summary: 'Routine campus issues resolved immediately by Admin 1 without unnecessary escalation.',
    steps: [
      { actor: 'Student', detail: 'Logs classroom, water, electrical, or sanitation issue.' },
      { actor: 'Admin 1', detail: 'Moves ticket to In Process and resolves issue directly.' },
      { actor: 'System Alerts', detail: 'Automatically notifies Student, Admin 2, and Management.' },
    ],
  },
  {
    id: 'directB',
    label: 'Direct Workflow B (Admin 2)',
    summary: 'Department-level or facility escalations within Admin 2 authority without Management approval.',
    steps: [
      { actor: 'Student', detail: 'Submits complaint and tracks live ticket status.' },
      { actor: 'Admin 1', detail: 'Performs intake review and forwards to Admin 2.' },
      { actor: 'Admin 2', detail: 'Executes direct resolution within authorized responsibility.' },
      { actor: 'System Alerts', detail: 'Notifies Student, Admin 1, and Management with audit record.' },
    ],
  },
] as const;

export const LandingPage: React.FC<LandingPageProps> = ({ onOpenAuth }) => {
  const { openLegalPage } = useLegalNavigation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [activeWorkflow, setActiveWorkflow] = useState<'main' | 'directA' | 'directB'>('main');
  const [showGuideModal, setShowGuideModal] = useState(false);

  const selectedWorkflow = WORKFLOW_TABS.find((w) => w.id === activeWorkflow) ?? WORKFLOW_TABS[0];

  return (
    <div id="home" className="min-h-screen bg-[#F1F5F9] text-[#0F172A] flex flex-col">
      {/* Strict 3-Zone Institutional Top Navigation */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-2xs">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a href="#home" className="flex items-center gap-3 whitespace-nowrap shrink-0">
            <CollegeLogo size="sm" />
            <span className="text-lg font-extrabold tracking-tight text-[#172554]">SJNEX</span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-semibold text-slate-600">
            <a href="#home" className="hover:text-[#2563EB] transition-colors whitespace-nowrap shrink-0">
              Home
            </a>
            <a href="#about" className="hover:text-[#2563EB] transition-colors whitespace-nowrap shrink-0">
              About SJNEX
            </a>
            <a href="#how-it-works" className="hover:text-[#2563EB] transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#contact" className="hover:text-[#2563EB] transition-colors whitespace-nowrap shrink-0">
              Contact / Help
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth('student', 'login')}
              className="px-5 py-2 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#172554] shadow-xs transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0"
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              className="md:hidden p-2 rounded-xl border border-slate-200 text-[#172554] hover:bg-[#F1F5F9] cursor-pointer"
              aria-label="Toggle menu"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileNavOpen && (
          <div className="md:hidden bg-white border-t border-slate-200 px-4 py-4 space-y-1.5">
            {[
              { href: '#home', label: 'Home' },
              { href: '#about', label: 'About SJNEX' },
              { href: '#how-it-works', label: 'How It Works' },
              { href: '#contact', label: 'Contact / Help' },
            ].map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileNavOpen(false)}
                className="block px-3.5 py-2.5 rounded-xl text-sm font-semibold text-[#172554] hover:bg-[#F1F5F9]"
              >
                {link.label}
              </a>
            ))}
          </div>
        )}
      </header>

      {/* Hero Section — Selective Deep Navy to Royal Blue Institutional Gradient */}
      <section className="bg-gradient-to-br from-[#172554] via-[#1E3A8A] to-[#2563EB] text-white">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-bold text-[#FEF3C7] tracking-wide mb-3">
                St. John&apos;s College of Engineering and Technology · Yemmiganur
              </p>
              <h1 className="text-3xl sm:text-4xl lg:text-[46px] font-extrabold tracking-tight leading-[1.12] text-white">
                Smart College Complaint Management
              </h1>
              <p className="mt-5 text-base sm:text-lg text-blue-100 leading-relaxed max-w-xl font-medium">
                A Transparent, Secure and Accountable Complaint Resolution System.
              </p>
              <p className="mt-3 text-sm text-blue-100/85 leading-relaxed max-w-xl">
                Built for SJCET students, operational administrators, and college management with strict role-isolated student privacy, transactional ticket numbering, and real-time status tracking.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => onOpenAuth('student', 'register')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#FEF3C7] text-[#172554] text-sm font-bold hover:bg-white shadow-sm hover:-translate-y-0.5 transition-all duration-150 cursor-pointer whitespace-nowrap"
                >
                  Get Started
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('student', 'login')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white/12 border border-white/25 text-white text-sm font-semibold hover:bg-white/20 transition-all duration-150 cursor-pointer whitespace-nowrap"
                >
                  <Search className="w-4 h-4" />
                  Track Complaint
                </button>
              </div>

              <div className="mt-8 pt-6 border-t border-white/15 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-blue-100">
                <span>Role-Enforced Privacy</span>
                <span aria-hidden="true">·</span>
                <span>Sequential SJNEX Tickets</span>
                <span aria-hidden="true">·</span>
                <span>Real-Time Firestore Alerts</span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onOpenAuth('staff', 'login')}
                  className="text-[#FEF3C7] hover:underline font-bold cursor-pointer"
                >
                  Staff &amp; Management Login
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 flex">
              <div className="relative w-full rounded-2xl overflow-hidden border border-white/20 bg-[#172554] shadow-2xl min-h-[280px] lg:min-h-[390px]">
                <CollegeCampusImage className="w-full h-full lg:h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#172554]/90 via-[#172554]/25 to-transparent" />
                <div className="absolute bottom-0 inset-x-0 p-5 sm:p-6 flex items-end justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <CollegeLogo size="md" className="shadow-md" />
                    <div>
                      <p className="text-sm font-bold text-white">SJCET Campus Portal</p>
                      <p className="text-xs text-blue-100">Yemmiganur, Andhra Pradesh · Estd. 2001</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Institutional Trust Strip */}
      <section className="bg-white border-b border-slate-200/80 shadow-2xs">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <p className="text-xl font-extrabold text-[#2563EB] tabular-nums">4 Portals</p>
            <p className="text-xs text-slate-500 mt-0.5">Dedicated Student, Admin 1, Admin 2 &amp; Management views</p>
          </div>
          <div>
            <p className="text-xl font-extrabold text-[#0F766E] tabular-nums">10 Categories</p>
            <p className="text-xs text-slate-500 mt-0.5">Classroom, Lab, Hostel, Water, Transport &amp; Campus facilities</p>
          </div>
          <div>
            <p className="text-xl font-extrabold text-[#7C3AED] tabular-nums">Zero PII Leak</p>
            <p className="text-xs text-slate-500 mt-0.5">Database-enforced student identity isolation from Admin staff</p>
          </div>
          <div>
            <p className="text-xl font-extrabold text-[#172554] tabular-nums">₹0 Budget</p>
            <p className="text-xs text-slate-500 mt-0.5">Spark free-tier Firebase Auth &amp; Firestore architecture</p>
          </div>
        </div>
      </section>

      {/* How SJNEX Works — Interactive Workflow Paths */}
      <section id="how-it-works" className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16 w-full">
        <div className="max-w-2xl mb-8">
          <p className="text-xs font-bold text-[#2563EB] mb-1.5">Structured Resolution Paths</p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#172554]">How SJNEX Works</h2>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            Every grievance follows a documented institutional workflow. Routine complaints resolve directly without delay, while major escalations pass through formal Management approval before final execution.
          </p>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-sm p-5 sm:p-8">
          <div className="flex flex-wrap gap-2 pb-6 border-b border-slate-200/80">
            {WORKFLOW_TABS.map((tab) => {
              const active = tab.id === activeWorkflow;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveWorkflow(tab.id)}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#172554] text-white shadow-xs'
                      : 'bg-[#F1F5F9] text-slate-700 hover:bg-slate-200/70'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <p className="text-sm text-slate-600 mt-5 mb-6">{selectedWorkflow.summary}</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {selectedWorkflow.steps.map((step, idx) => {
              const actorAccent =
                step.actor === 'Student'
                  ? 'text-[#2563EB]'
                  : step.actor === 'Admin 1'
                    ? 'text-[#0F766E]'
                    : step.actor === 'Admin 2'
                      ? 'text-[#7C3AED]'
                      : 'text-[#172554]';
              return (
                <div
                  key={`${selectedWorkflow.id}-${idx}`}
                  className="bg-[#F1F5F9]/80 border border-slate-200/80 rounded-xl p-4 flex flex-col justify-between hover:bg-white hover:shadow-xs transition-all duration-150"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span className={`text-xs font-mono font-bold tabular-nums ${actorAccent}`}>
                        Step {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="text-xs font-bold text-[#172554]">{step.actor}</span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{step.detail}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Four Institutional Role Descriptions — Matching Each Dashboard's Distinct Identity */}
      <section id="about" className="bg-white border-y border-slate-200/80 py-16">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-bold text-[#2563EB] mb-1.5">Role-Based Governance</p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#172554]">
              Four Dedicated Institutional Dashboards
            </h2>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Each participant signs into a visually distinct, authorized workspace tailored to their operational duties and enforced by Firestore security rules.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Student: Royal Blue & Sky Blue */}
            <div className="bg-[#F1F5F9]/75 border border-blue-200/70 rounded-2xl p-6 flex flex-col justify-between hover:bg-white hover:shadow-md hover:-translate-y-0.5 transition-all duration-200">
              <div>
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#2563EB] to-[#0284C7] text-white flex items-center justify-center shadow-xs mb-4">
                  <Users className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-[#172554]">01. Student Portal</h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                  Raise campus grievances with automatic sequential ticket generation, view real-time notifications, and follow a live vertical resolution timeline.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenAuth('student', 'login')}
                className="mt-5 text-xs font-bold text-[#2563EB] hover:text-[#172554] inline-flex items-center gap-1 cursor-pointer"
              >
                Open Student Login <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Admin 1: Deep Navy & Teal */}
            <div className="bg-[#F1F5F9]/75 border border-teal-200/70 rounded-2xl p-6 flex flex-col justify-between hover:bg-white hover:shadow-md hover:-translate-y-0.5 transition-all duration-200">
              <div>
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#172554] to-[#0F766E] text-white flex items-center justify-center shadow-xs mb-4">
                  <ClipboardCheck className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-[#172554]">02. Admin 1 Console</h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                  First-level intake and operations desk. Resolves routine complaints directly or forwards escalated cases to Admin 2 without ever seeing student personal identity.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenAuth('staff', 'login')}
                className="mt-5 text-xs font-bold text-[#0F766E] hover:text-[#172554] inline-flex items-center gap-1 cursor-pointer"
              >
                Staff Portal Access <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Admin 2: Purple & Royal Blue */}
            <div className="bg-[#F1F5F9]/75 border border-purple-200/70 rounded-2xl p-6 flex flex-col justify-between hover:bg-white hover:shadow-md hover:-translate-y-0.5 transition-all duration-200">
              <div>
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#7C3AED] to-[#2563EB] text-white flex items-center justify-center shadow-xs mb-4">
                  <Building2 className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-[#172554]">03. Admin 2 Console</h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                  Handles forwarded issues, resolves matters within department authority, submits formal Management approval requests, and relays approved directives back to Admin 1.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenAuth('staff', 'login')}
                className="mt-5 text-xs font-bold text-[#7C3AED] hover:text-[#172554] inline-flex items-center gap-1 cursor-pointer"
              >
                Staff Portal Access <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Management: Deep Navy & Soft Gold */}
            <div className="bg-gradient-to-br from-[#172554] via-[#1E3A8A] to-[#172554] text-white border border-amber-300/30 rounded-2xl p-6 flex flex-col justify-between shadow-md hover:-translate-y-0.5 transition-all duration-200">
              <div>
                <div className="w-11 h-11 rounded-xl bg-[#FEF3C7] text-[#172554] flex items-center justify-center shadow-xs mb-4">
                  <BarChart3 className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-white">04. Management Suite</h3>
                <p className="text-sm text-blue-100/90 mt-2 leading-relaxed">
                  Executive governance console with live analytics, exclusive student identity lookup, approval decisions, immutable audit logs, soft-removal control, and staff provisioning.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenAuth('staff', 'login')}
                className="mt-5 text-xs font-bold text-[#FEF3C7] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                Management Sign In <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Key Features & Privacy Security Architecture */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5">
            <p className="text-xs font-bold text-[#0F766E] mb-1.5">Privacy &amp; Security Architecture</p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#172554]">
              Database-Enforced Student Confidentiality
            </h2>
            <p className="text-sm text-slate-600 mt-3 leading-relaxed">
              Privacy in SJNEX is never a cosmetic frontend toggle. Student identity records are stored in separate collections (<span className="font-mono text-xs text-[#172554]">users</span> and <span className="font-mono text-xs text-[#172554]">complaintPrivateLinks</span>) locked by Cloud Firestore Security Rules so Admin 1 and Admin 2 receive <span className="font-mono text-xs text-[#172554]">PERMISSION_DENIED</span> on any direct identity lookup.
            </p>
            <div className="mt-6 space-y-3">
              {[
                'Zero phone number collection anywhere in the platform.',
                'Students can never self-register or escalate to Admin or Management roles.',
                'Soft-delete only via Management with mandatory reason and immutable audit log.',
                'Transactional yearly ticket counter prevents duplicate ticket IDs.',
              ].map((item) => (
                <div key={item} className="flex items-start gap-2.5 text-sm text-slate-700">
                  <CheckCircle2 className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => openLegalPage('privacy', 'Back to Home')}
                className="px-4 py-2 rounded-xl border border-[#2563EB]/30 bg-white text-xs font-semibold text-[#2563EB] hover:bg-[#2563EB] hover:text-white shadow-2xs transition-colors cursor-pointer"
              >
                Read Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => openLegalPage('terms', 'Back to Home')}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#172554] hover:bg-[#F1F5F9] shadow-2xs transition-colors cursor-pointer"
              >
                Read Terms &amp; Conditions
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:shadow-md transition-shadow">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center mb-3.5">
                <Lock className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-[#172554]">Split Identity Storage</h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                Complaint documents store only ticket number, category, location, description, and workflow state. Identity mapping stays isolated for Management.
              </p>
            </div>
            <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:shadow-md transition-shadow">
              <div className="w-10 h-10 rounded-xl bg-teal-50 text-[#0F766E] flex items-center justify-center mb-3.5">
                <FileCheck2 className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-[#172554]">Sequential Ticket Ledger</h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                Atomic Firestore transactions generate sequential identifiers like <span className="font-mono text-[#172554] font-semibold">SJNEX-2026-0001</span> with zero collisions.
              </p>
            </div>
            <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:shadow-md transition-shadow">
              <div className="w-10 h-10 rounded-xl bg-purple-50 text-[#7C3AED] flex items-center justify-center mb-3.5">
                <Bell className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-[#172554]">Real-Time Role Alerts</h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                Every workflow handoff pushes instant role-scoped Firestore notifications with unread counters and full timestamped history.
              </p>
            </div>
            <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:shadow-md transition-shadow">
              <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] text-amber-800 flex items-center justify-center mb-3.5">
                <Shield className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-[#172554]">Strict ₹0 Free-Tier Design</h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                Operates entirely on Firebase Spark tier (<span className="font-mono text-[#172554]">{FIREBASE_PROJECT_ID}</span>). Paid Storage uploads and paid Cloud Functions email triggers stay disabled and transparently logged.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Contact / Help & Setup Guide Trigger */}
      <section id="contact" className="bg-white border-t border-slate-200/80 py-14">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <p className="text-xs font-bold text-[#2563EB] mb-1">Contact &amp; Institutional Support</p>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#172554]">
              Need Help Accessing Your SJNEX Portal?
            </h2>
            <p className="text-sm text-slate-600 mt-1.5 max-w-2xl">
              St. John&apos;s College of Engineering and Technology (SJCET), Yerrakota, Yemmiganur, Kurnool District, Andhra Pradesh, India. For staff provisioning or account recovery, contact the SJCET Management Office.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setShowGuideModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-[#172554] hover:bg-[#F1F5F9] transition-colors cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4 text-[#2563EB]" />
              Firebase &amp; Setup Guide
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('student', 'login')}
              className="px-5 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#172554] shadow-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              Open Portal Login
            </button>
          </div>
        </div>
      </section>

      {/* Institutional Footer */}
      <footer className="bg-[#172554] text-slate-300 border-t border-white/10 mt-auto">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <CollegeLogo size="sm" />
              <div>
                <p className="text-sm font-bold text-white">
                  SJNEX – Smart College Complaint Management &amp; Resolution System.
                </p>
                <p className="text-xs text-blue-100/80 mt-0.5">
                  St. John&apos;s College of Engineering and Technology, Yemmiganur.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
              <button
                type="button"
                onClick={() => openLegalPage('privacy', 'Back to Home')}
                className="text-blue-100 hover:text-[#FEF3C7] underline-offset-4 hover:underline transition-colors cursor-pointer"
              >
                Privacy Policy
              </button>
              <span className="text-white/25" aria-hidden="true">
                |
              </span>
              <button
                type="button"
                onClick={() => openLegalPage('terms', 'Back to Home')}
                className="text-blue-100 hover:text-[#FEF3C7] underline-offset-4 hover:underline transition-colors cursor-pointer"
              >
                Terms &amp; Conditions
              </button>
            </div>
          </div>
          <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
            <p className="text-slate-300/80">
              Confidentiality Enforced via Cloud Firestore Security Rules · Strict ₹0 Free-Tier Portal
            </p>
            <p className="text-[#FEF3C7] font-semibold">
              Developed by B. Vaishnavi, II-CAI (2025–2026).
            </p>
          </div>
        </div>
      </footer>

      {/* 14-Step Firebase Setup & ₹0 Governance Guide Modal */}
      {showGuideModal && (
        <div className="fixed inset-0 z-50 bg-[#0B1F3A]/65 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8F0] rounded-xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-6 py-4 bg-[#0B1F3A] text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">SJNEX Firebase & Application Setup Guide</h3>
                <p className="text-xs text-[#F5E6B3]">
                  Connected Project: {FIREBASE_PROJECT_ID} · Strict ₹0 Free-Tier Policy
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
                aria-label="Close guide"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-3 text-xs sm:text-sm text-[#172B4D]">
              {[
                'Step 1: Verified existing Firebase project sjnex-1a8b9 without creating a second project or upgrading to Blaze.',
                'Step 2: Connected Cloud Firestore via firebase-applet-config.json with explicit database ID and startup connectivity validation.',
                'Step 3: Firebase Authentication configured for Email/Password (ensure Email/Password sign-in is enabled in Firebase Console → Authentication → Sign-in method) and Google Sign-In.',
                'Step 4: All 10 collections modeled in firebase-blueprint.json: users, userRoles, complaints, complaintHistory, complaintPrivateLinks, counters, approvalRequests, notifications, auditLogs, emailLogs.',
                'Step 5: Deployed hardened Firestore Security Rules via free-tier DeployRules workflow and verified with @firebase/eslint-plugin-security-rules.',
                'Step 6: Single-field equality queries prevent missing composite index errors; optional composite indexes are documented in firestore.indexes.json.',
                'Step 7: Initial Management account is securely bootstrapped for verified email v490vaishu@gmail.com.',
                'Step 8: Provision Admin 1 and Admin 2 accounts directly inside Management Dashboard → Staff & Roles.',
                'Step 9: Test Student registration with College Email, verify email via link, and confirm student-only role assignment.',
                'Step 10: Sign into Student, Admin 1, Admin 2, and Management portals separately to verify role-specific sidebars and permissions.',
                'Step 11: Test Direct Workflow A, Direct Workflow B, and the full Main Approval Workflow (Student → Admin 1 → Admin 2 → Management → Admin 2 → Admin 1 → Solved).',
                'Step 12: Verify Admin 1 and Admin 2 are denied access to users and complaintPrivateLinks by Firestore rules.',
                'Step 13: Confirm real-time Firestore notification bell updates and unread counts across all four dashboards.',
                'Step 14: Paid-billing features intentionally disabled under ₹0 policy: Firebase Storage binary photo uploads (replaced with structured Evidence Notes) and paid Cloud Functions SMTP email dispatch (recorded transparently in emailLogs as pending_free_tier).',
              ].map((line) => (
                <div key={line} className="p-3 rounded-lg bg-[#F4F7FB] border border-[#E2E8F0] leading-relaxed">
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
