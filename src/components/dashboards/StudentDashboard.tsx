import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  PlusCircle,
  FileText,
  Route,
  Bell,
  UserCircle,
  HelpCircle,
  CheckCircle2,
  Clock,
  RefreshCw,
  FolderKanban,
  Search,
  AlertCircle,
  Info,
  ShieldCheck,
  ArrowRight,
  KeyRound,
  Camera,
  Image as ImageIcon,
  Trash2,
} from 'lucide-react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../firebase/config';
import { useAuth } from '../../context/AuthContext';
import { useLegalNavigation } from '../../context/LegalContext';
import {
  ACADEMIC_YEARS,
  BLUEPRINT_LIMITS,
  COMPLAINT_CATEGORIES,
  LEGAL_POLICY_VERSION,
  ComplaintCategory,
  ComplaintHistoryItem,
  ComplaintRecord,
  DEPARTMENTS,
  NotificationRecord,
  SECTIONS,
  assignedLevelLabel,
  formatShortDate,
  formatTimestamp,
  isAwaitingStudentConfirmation,
  isClosedForEvidence,
  isPendingStatus,
  isResolvedStatus,
  isStudentConfirmedStatus,
  isValidCollegeEmail,
  normalizeCollegeEmail,
  roleLabel,
  tsToMillis,
} from '../../types/sjnex';
import {
  confirmComplaintResolution,
  markAllNotificationsRead,
  reopenComplaintByStudent,
  submitComplaint,
  toggleNotificationRead,
  updateStudentProfile,
} from '../../services/complaintService';
import {
  PreparedPhoto,
  compressComplaintPhoto,
  compressProfilePhoto,
  fetchUserPhoto,
  removeUserPhoto,
  saveUserPhoto,
} from '../../services/photoService';
import {
  DashboardShell,
  NotificationsView,
  SidebarNavItem,
  StatusBadge,
  WorkflowTimeline,
} from '../common/BrandAssets';
import { ChangePasswordModal } from '../common/ChangePasswordModal';
import { ComplaintPhotoCard } from '../common/ComplaintPhotoCard';

type StudentTab =
  | 'dashboard'
  | 'raise'
  | 'my-complaints'
  | 'track'
  | 'notifications'
  | 'profile'
  | 'help';

export const StudentDashboard: React.FC = () => {
  const { user, profile, refreshProfile, hasPasswordProvider, logout } = useAuth();
  const { openLegalPage } = useLegalNavigation();
  const uid = user?.uid ?? '';
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);

  const [activeTab, setActiveTab] = useState<StudentTab>('dashboard');
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [historyItems, setHistoryItems] = useState<ComplaintHistoryItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  const [selectedComplaintId, setSelectedComplaintId] = useState<string>('');
  const [trackSearch, setTrackSearch] = useState('');
  const [listSearch, setListSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'in_process' | 'solved'>('all');

  // Raise Complaint form state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ComplaintCategory>('Civil');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [evidenceNotes, setEvidenceNotes] = useState('');
  const [raisePhoto, setRaisePhoto] = useState<PreparedPhoto | null>(null);
  const [raisePhotoBusy, setRaisePhotoBusy] = useState(false);
  const [raisePhotoErr, setRaisePhotoErr] = useState<string | null>(null);

  // Student resolution confirmation state
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmErr, setConfirmErr] = useState<string | null>(null);
  const [confirmMsg, setConfirmMsg] = useState<string | null>(null);
  const [reopenNote, setReopenNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedTicket, setSubmittedTicket] = useState<{
    complaintId: string;
    ticketNumber: string;
  } | null>(null);

  // Profile edit & profile photo state
  const [editName, setEditName] = useState(profile?.fullName || '');
  const [editCollegeEmail, setEditCollegeEmail] = useState(profile?.collegeEmail || '');
  const [editRoll, setEditRoll] = useState(profile?.rollNumber || '');
  const [editDept, setEditDept] = useState(profile?.department || DEPARTMENTS[0]);
  const [editYear, setEditYear] = useState(profile?.academicYear || ACADEMIC_YEARS[0]);
  const [editSec, setEditSec] = useState(profile?.section || SECTIONS[0]);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  const [profilePhotoUrl, setProfilePhotoUrl] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoMsg, setPhotoMsg] = useState<string | null>(null);
  const [photoErr, setPhotoErr] = useState<string | null>(null);
  const profilePhotoInputRef = React.useRef<HTMLInputElement | null>(null);
  const raisePhotoInputRef = React.useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (profile) {
      setEditName(profile.fullName || '');
      setEditCollegeEmail(profile.collegeEmail || '');
      setEditRoll(profile.rollNumber || '');
      setEditDept(profile.department || DEPARTMENTS[0]);
      setEditYear(profile.academicYear || ACADEMIC_YEARS[0]);
      setEditSec(profile.section || SECTIONS[0]);
    }
  }, [profile]);

  useEffect(() => {
    if (!uid) {
      setProfilePhotoUrl(null);
      return;
    }
    let active = true;
    void fetchUserPhoto(uid).then((rec) => {
      if (active) {
        setProfilePhotoUrl(rec?.photoDataUrl ?? null);
      }
    });
    return () => {
      active = false;
    };
  }, [uid]);

  // Real-time Firestore subscriptions (strictly scoped to studentUid / targetUid)
  useEffect(() => {
    if (!uid) return;
    setLoadingData(true);

    const complaintsQ = query(
      collection(db, 'complaints'),
      where('studentUid', '==', uid),
      limit(150)
    );
    const unsubComplaints = onSnapshot(
      complaintsQ,
      (snap) => {
        const rows = snap.docs
          .map((d) => d.data() as ComplaintRecord)
          .filter((c) => !c.isRemoved)
          .sort((a, b) => tsToMillis(b.createdAt) - tsToMillis(a.createdAt));
        setComplaints(rows);
        setLoadingData(false);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'complaints')
    );

    const historyQ = query(
      collection(db, 'complaintHistory'),
      where('studentUid', '==', uid),
      limit(300)
    );
    const unsubHistory = onSnapshot(
      historyQ,
      (snap) => {
        const rows = snap.docs
          .map((d) => d.data() as ComplaintHistoryItem)
          .filter((h) => h.stage !== 'Removed')
          .sort((a, b) => tsToMillis(a.createdAt) - tsToMillis(b.createdAt));
        setHistoryItems(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'complaintHistory')
    );

    const notifQ = query(
      collection(db, 'notifications'),
      where('targetUid', '==', uid),
      limit(100)
    );
    const unsubNotifs = onSnapshot(
      notifQ,
      (snap) => {
        const rows = snap.docs
          .map((d) => d.data() as NotificationRecord)
          .sort((a, b) => tsToMillis(b.createdAt) - tsToMillis(a.createdAt));
        setNotifications(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
    );

    return () => {
      unsubComplaints();
      unsubHistory();
      unsubNotifs();
    };
  }, [uid]);

  const counts = useMemo(() => {
    const total = complaints.length;
    const solved = complaints.filter((c) => isResolvedStatus(c.status)).length;
    const inProcess = complaints.filter((c) => c.status === 'In Process').length;
    const pending = complaints.filter((c) => isPendingStatus(c.status)).length;
    return { total, solved, inProcess, pending };
  }, [complaints]);

  const awaitingConfirmationTickets = useMemo(
    () => complaints.filter((c) => isAwaitingStudentConfirmation(c)),
    [complaints]
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const filteredComplaints = useMemo(() => {
    return complaints.filter((c) => {
      if (statusFilter === 'solved' && !isResolvedStatus(c.status)) return false;
      if (statusFilter === 'in_process' && c.status !== 'In Process') return false;
      if (statusFilter === 'pending' && !isPendingStatus(c.status)) return false;
      if (listSearch.trim()) {
        const q = listSearch.toLowerCase();
        return (
          c.ticketNumber.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q) ||
          c.category.toLowerCase().includes(q) ||
          c.location.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [complaints, statusFilter, listSearch]);

  const activeTrackedComplaint = useMemo(() => {
    if (trackSearch.trim()) {
      const exact = complaints.find(
        (c) => c.ticketNumber.toLowerCase() === trackSearch.trim().toLowerCase()
      );
      if (exact) return exact;
    }
    if (selectedComplaintId) {
      const found = complaints.find((c) => c.complaintId === selectedComplaintId);
      if (found) return found;
    }
    return complaints[0] ?? null;
  }, [complaints, selectedComplaintId, trackSearch]);

  const activeTimeline = useMemo(() => {
    if (!activeTrackedComplaint) return [];
    return historyItems.filter((h) => h.complaintId === activeTrackedComplaint.complaintId);
  }, [historyItems, activeTrackedComplaint]);

  const handleRaisePhotoPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setRaisePhotoErr(null);
    setRaisePhotoBusy(true);
    try {
      const prepared = await compressComplaintPhoto(file);
      setRaisePhoto(prepared);
    } catch (err) {
      setRaisePhotoErr(err instanceof Error ? err.message : 'Unable to process image.');
    } finally {
      setRaisePhotoBusy(false);
    }
  };

  const handleProfilePhotoPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !uid) return;
    setPhotoErr(null);
    setPhotoMsg(null);
    setPhotoBusy(true);
    try {
      const prepared = await compressProfilePhoto(file);
      const saved = await saveUserPhoto(uid, prepared);
      setProfilePhotoUrl(saved.photoDataUrl);
      setPhotoMsg(profilePhotoUrl ? 'Profile picture changed successfully.' : 'Profile picture uploaded successfully.');
    } catch (err) {
      setPhotoErr(err instanceof Error ? err.message : 'Unable to upload profile picture.');
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleRemoveProfilePhoto = async () => {
    if (!uid) return;
    setPhotoErr(null);
    setPhotoMsg(null);
    setPhotoBusy(true);
    try {
      await removeUserPhoto(uid);
      setProfilePhotoUrl(null);
      setPhotoMsg('Profile picture removed.');
    } catch (err) {
      setPhotoErr(err instanceof Error ? err.message : 'Unable to remove profile picture.');
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleRaiseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSubmitError(null);
    setSubmittedTicket(null);
    setSubmitting(true);
    try {
      const result = await submitComplaint(profile, {
        title,
        category,
        location,
        description,
        evidenceNotes,
        evidencePhoto: raisePhoto,
      });
      setSubmittedTicket(result);
      setSelectedComplaintId(result.complaintId);
      setTitle('');
      setLocation('');
      setDescription('');
      setEvidenceNotes('');
      setRaisePhoto(null);
      setRaisePhotoErr(null);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to submit complaint.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uid) return;
    setProfileMsg(null);
    setProfileErr(null);
    const cleanCollege = normalizeCollegeEmail(editCollegeEmail);
    if (!isValidCollegeEmail(cleanCollege)) {
      setProfileErr('College Email must be a valid @sjcet.ac.in address (e.g., 25g31a3105@sjcet.ac.in).');
      return;
    }
    setSavingProfile(true);
    try {
      await updateStudentProfile(uid, {
        fullName: editName,
        collegeEmail: cleanCollege,
        rollNumber: editRoll,
        department: editDept,
        academicYear: editYear,
        section: editSec,
      });
      await refreshProfile();
      setProfileMsg('Profile updated successfully.');
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const navItems: SidebarNavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'raise', label: 'Raise Complaint', icon: <PlusCircle className="w-4 h-4" /> },
    { id: 'my-complaints', label: 'My Complaints', icon: <FileText className="w-4 h-4" /> },
    { id: 'track', label: 'Track Complaint', icon: <Route className="w-4 h-4" /> },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: <Bell className="w-4 h-4" />,
      badgeCount: unreadCount,
    },
    { id: 'profile', label: 'My Profile', icon: <UserCircle className="w-4 h-4" /> },
    { id: 'help', label: 'Help & Support', icon: <HelpCircle className="w-4 h-4" /> },
  ];

  const openTicketTracking = (complaintId: string) => {
    setSelectedComplaintId(complaintId);
    setTrackSearch('');
    setConfirmErr(null);
    setConfirmMsg(null);
    setReopenNote('');
    setActiveTab('track');
  };

  const handleConfirmResolved = async (complaint: ComplaintRecord) => {
    setConfirmBusy(true);
    setConfirmErr(null);
    setConfirmMsg(null);
    try {
      await confirmComplaintResolution(complaint);
      setConfirmMsg(
        `Ticket ${complaint.ticketNumber} is now marked Student Confirmed and closed successfully.`
      );
    } catch (err) {
      setConfirmErr(err instanceof Error ? err.message : 'Unable to confirm complaint resolution.');
    } finally {
      setConfirmBusy(false);
    }
  };

  const handleReopenComplaint = async (complaint: ComplaintRecord) => {
    setConfirmBusy(true);
    setConfirmErr(null);
    setConfirmMsg(null);
    try {
      await reopenComplaintByStudent(complaint, reopenNote);
      setReopenNote('');
      setConfirmMsg(
        `Same Ticket ${complaint.ticketNumber} has been reopened as "Reopened / Pending" and routed back to the responsible authority with all prior history preserved.`
      );
    } catch (err) {
      setConfirmErr(err instanceof Error ? err.message : 'Unable to reopen complaint.');
    } finally {
      setConfirmBusy(false);
    }
  };

  return (
    <DashboardShell
      role="student"
      portalTitle="Student Portal"
      welcomeSubtitle="Welcome, Student"
      userName={profile?.fullName || user?.displayName || 'Student'}
      userAvatarUrl={profilePhotoUrl}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={(id) => setActiveTab(id as StudentTab)}
      unreadNotifications={unreadCount}
      onOpenNotifications={() => setActiveTab('notifications')}
      onOpenProfile={() => setActiveTab('profile')}
      onLogout={() => void logout()}
    >
      {/* 1. DASHBOARD OVERVIEW */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          <div className="rounded-2xl bg-gradient-to-r from-[#172554] via-[#2563EB] to-[#0284C7] p-6 sm:p-7 text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#BAE6FD]">
                Student Grievance Portal
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1">
                Student Dashboard
              </h2>
              <p className="text-sm text-sky-100 mt-1">
                {profile?.rollNumber ? `${profile.rollNumber} · ` : ''}
                {profile?.department || 'SJCET Yemmiganur'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('raise')}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white text-[#172554] text-sm font-bold shadow-sm hover:bg-[#FEF3C7] hover:-translate-y-0.5 transition-all duration-150 cursor-pointer whitespace-nowrap self-start sm:self-auto"
            >
              <PlusCircle className="w-4 h-4 text-[#2563EB]" />
              Raise New Complaint
            </button>
          </div>

          {/* Four Large Colourful Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#172554] via-[#1E3A8A] to-[#1D4ED8] p-5 sm:p-6 text-white shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-200 border border-blue-400/30">
              <div className="pointer-events-none absolute -right-6 -top-6 w-24 h-24 rounded-full bg-white/10" />
              <div className="relative flex items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-blue-100">
                  Total Complaints
                </p>
                <span className="w-11 h-11 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                  <FolderKanban className="w-5 h-5" />
                </span>
              </div>
              <p className="relative text-4xl font-extrabold text-white mt-3 tabular-nums">
                {counts.total}
              </p>
              <p className="relative text-xs font-medium text-blue-100 mt-1.5">
                Logged under your student account
              </p>
            </div>

            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#075985] via-[#0284C7] to-[#0EA5E9] p-5 sm:p-6 text-white shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-200 border border-sky-300/40">
              <div className="pointer-events-none absolute -right-6 -top-6 w-24 h-24 rounded-full bg-white/15" />
              <div className="relative flex items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-sky-50">
                  Solved Complaints
                </p>
                <span className="w-11 h-11 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </span>
              </div>
              <p className="relative text-4xl font-extrabold text-white mt-3 tabular-nums">
                {counts.solved}
              </p>
              <p className="relative text-xs font-medium text-sky-50 mt-1.5">
                Completed with recorded resolution
              </p>
            </div>

            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#C2410C] via-[#EA580C] to-[#F97316] p-5 sm:p-6 text-white shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-200 border border-orange-300/40">
              <div className="pointer-events-none absolute -right-6 -top-6 w-24 h-24 rounded-full bg-white/15" />
              <div className="relative flex items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-orange-50">
                  Pending Complaints
                </p>
                <span className="w-11 h-11 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5" />
                </span>
              </div>
              <p className="relative text-4xl font-extrabold text-white mt-3 tabular-nums">
                {counts.pending}
              </p>
              <p className="relative text-xs font-medium text-orange-50 mt-1.5">
                Awaiting review or approval
              </p>
            </div>

            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#9D174D] via-[#DB2777] to-[#EC4899] p-5 sm:p-6 text-white shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-200 border border-pink-300/40">
              <div className="pointer-events-none absolute -right-6 -top-6 w-24 h-24 rounded-full bg-white/15" />
              <div className="relative flex items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-pink-50">
                  In Process Complaints
                </p>
                <span className="w-11 h-11 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                  <RefreshCw className="w-5 h-5" />
                </span>
              </div>
              <p className="relative text-4xl font-extrabold text-white mt-3 tabular-nums">
                {counts.inProcess}
              </p>
              <p className="relative text-xs font-medium text-pink-50 mt-1.5">
                Actively being resolved on campus
              </p>
            </div>
          </div>

          {awaitingConfirmationTickets.length > 0 && (
            <div className="rounded-2xl bg-amber-50 border border-amber-300 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#172554]">
                    Resolution Confirmation Requested ({awaitingConfirmationTickets.length})
                  </p>
                  <p className="text-xs text-slate-700 mt-0.5">
                    Ticket{' '}
                    <span className="font-mono font-bold text-[#2563EB]">
                      {awaitingConfirmationTickets[0].ticketNumber}
                    </span>{' '}
                    has been marked Solved. Please confirm whether your complaint has been resolved successfully.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openTicketTracking(awaitingConfirmationTickets[0].complaintId)}
                className="px-4 py-2.5 rounded-xl bg-[#172554] text-white text-xs font-bold hover:bg-[#2563EB] transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
              >
                Confirm or Reopen Now
              </button>
            </div>
          )}

          {/* Recent Complaints */}
          <div className="bg-white border border-slate-200/80 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200/80 flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-[#172554]">Recent Complaints</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Click any ticket to inspect its live workflow timeline.
                </p>
              </div>
              {complaints.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('my-complaints')}
                  className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  View All <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {loadingData ? (
              <div className="p-6 space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-12 bg-slate-100 rounded-xl animate-pulse" />
                ))}
              </div>
            ) : complaints.length === 0 ? (
              <div className="p-10 text-center">
                <div className="w-12 h-12 rounded-2xl bg-sky-50 text-[#0284C7] flex items-center justify-center mx-auto mb-3">
                  <FileText className="w-6 h-6" />
                </div>
                <p className="text-sm font-bold text-[#172554]">No complaints submitted yet</p>
                <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                  When you raise a campus issue, BrightMove assigns a unique ticket number and protects your identity from Branch HODs/Coordinators and the Principal automatically.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('raise')}
                  className="mt-4 px-5 py-2.5 rounded-xl bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] shadow-sm transition-all cursor-pointer"
                >
                  Raise Your First Complaint
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200/80 bg-[#F1F5F9]/80 text-xs font-semibold text-slate-500">
                      <th className="py-3.5 px-4">Ticket Number</th>
                      <th className="py-3.5 px-4">Complaint Title</th>
                      <th className="py-3.5 px-4">Category</th>
                      <th className="py-3.5 px-4">Date</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {complaints.slice(0, 6).map((c) => (
                      <tr key={c.complaintId} className="hover:bg-sky-50/40 transition-colors">
                        <td className="py-3.5 px-4 font-mono text-xs font-bold text-[#2563EB] whitespace-nowrap">
                          {c.ticketNumber}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-[#172554] max-w-xs truncate">
                          {c.title}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">{c.category}</td>
                        <td className="py-3.5 px-4 text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                          {formatShortDate(c.createdAt)}
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusBadge status={c.status} />
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => openTicketTracking(c.complaintId)}
                            className="px-3.5 py-1.5 rounded-lg border border-[#2563EB]/25 bg-[#2563EB]/5 text-xs font-semibold text-[#2563EB] hover:bg-[#2563EB] hover:text-white transition-all cursor-pointer whitespace-nowrap"
                          >
                            View Details
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. RAISE COMPLAINT */}
      {activeTab === 'raise' && (
        <div className="max-w-3xl space-y-6">
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#172554] via-[#DB2777] to-[#EA580C] p-6 sm:p-7 text-white shadow-lg">
            <div className="pointer-events-none absolute -right-10 -top-10 w-36 h-36 rounded-full bg-white/10" />
            <div className="pointer-events-none absolute right-20 -bottom-10 w-24 h-24 rounded-full bg-[#FACC15]/25" />
            <p className="relative text-xs font-bold uppercase tracking-wider text-[#FEF08A]">
              Confidential Grievance Submission
            </p>
            <h2 className="relative text-2xl sm:text-3xl font-extrabold tracking-tight mt-1">
              Raise a Complaint
            </h2>
            <p className="relative text-sm text-white/90 mt-1.5 max-w-2xl">
              Your name, roll number, and email are stored separately and visible only to SJCET Management.
            </p>
          </div>

          {submittedTicket && (
            <div className="bg-gradient-to-br from-emerald-50 via-white to-sky-50 border-2 border-emerald-300 rounded-2xl p-6 shadow-md">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <h3 className="text-base font-bold text-[#172554]">Complaint Submitted Successfully</h3>
                  <p className="text-sm text-slate-600 mt-1">
                    Your grievance has been routed to the respective Branch HOD/Coordinator with sequential ticket number:
                  </p>
                  <p className="mt-2.5 inline-block px-4 py-1.5 rounded-xl bg-[#172554] text-[#FEF08A] font-mono text-base font-bold tracking-wide shadow-sm">
                    {submittedTicket.ticketNumber}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => openTicketTracking(submittedTicket.complaintId)}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#172554] to-[#0284C7] text-white text-xs font-semibold hover:opacity-95 shadow-sm transition-all cursor-pointer"
                    >
                      Track This Complaint
                    </button>
                    <button
                      type="button"
                      onClick={() => setSubmittedTicket(null)}
                      className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-[#172554] hover:bg-slate-50 cursor-pointer"
                    >
                      Submit Another
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="rounded-2xl overflow-hidden border-2 border-[#38BDF8]/60 bg-white shadow-lg">
            <div className="h-2 w-full bg-gradient-to-r from-[#172554] via-[#EC4899] via-[#F97316] via-[#FACC15] to-[#0EA5E9]" />
            <div className="p-5 sm:p-8 bg-gradient-to-b from-white via-[#F8FAFC] to-[#EFF6FF]/40">
              {submitError && (
                <div className="mb-5 p-3.5 rounded-xl bg-red-600 text-white text-xs font-medium flex items-start gap-2 shadow-sm">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{submitError}</span>
                </div>
              )}

              <form onSubmit={handleRaiseSubmit} className="space-y-5">
                {/* Dark Blue Box: Complaint Title */}
                <div className="rounded-2xl bg-gradient-to-br from-[#EFF6FF] to-[#DBEAFE]/80 border-2 border-[#60A5FA]/70 p-4 sm:p-5 shadow-xs">
                  <label className="block text-xs font-extrabold uppercase tracking-wide text-[#172554] mb-2">
                    Complaint Title <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    minLength={BLUEPRINT_LIMITS.title.min}
                    maxLength={BLUEPRINT_LIMITS.title.max}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Drinking water cooler not working on Block B 2nd Floor"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-white border border-[#93C5FD] text-[#172554] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/40 focus:border-[#1D4ED8]"
                  />
                </div>

                {/* Pink & Orange Boxes: Category + Location */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="rounded-2xl bg-gradient-to-br from-[#FDF2F8] to-[#FCE7F3] border-2 border-[#F472B6]/70 p-4 sm:p-5 shadow-xs">
                    <label className="block text-xs font-extrabold uppercase tracking-wide text-[#9D174D] mb-2">
                      Complaint Category <span className="text-red-600">*</span>
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#F472B6] bg-white text-[#172554] font-medium focus:outline-none focus:ring-2 focus:ring-[#DB2777]/35 focus:border-[#DB2777]"
                    >
                      {COMPLAINT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="rounded-2xl bg-gradient-to-br from-[#FFF7ED] to-[#FFEDD5] border-2 border-[#FB923C]/75 p-4 sm:p-5 shadow-xs">
                    <label className="block text-xs font-extrabold uppercase tracking-wide text-[#9A3412] mb-2">
                      Department or Location <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      minLength={BLUEPRINT_LIMITS.location.min}
                      maxLength={BLUEPRINT_LIMITS.location.max}
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="e.g., CAI Block, Room 204 / Boys Hostel Wing A"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-white border border-[#FDBA74] text-[#172554] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/35 focus:border-[#EA580C]"
                    />
                  </div>
                </div>

                {/* Yellow Box: Detailed Description */}
                <div className="rounded-2xl bg-gradient-to-br from-[#FEFCE8] to-[#FEF08A]/70 border-2 border-[#FACC15] p-4 sm:p-5 shadow-xs">
                  <label className="block text-xs font-extrabold uppercase tracking-wide text-[#854D0E] mb-2">
                    Detailed Description <span className="text-red-600">*</span>
                  </label>
                  <textarea
                    required
                    rows={5}
                    minLength={BLUEPRINT_LIMITS.description.min}
                    maxLength={BLUEPRINT_LIMITS.description.max}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe the issue clearly, when it started, and how it affects students. Avoid writing your name or roll number here to preserve anonymity during HOD and Principal review."
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-white border border-[#EAB308]/80 text-[#172554] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#CA8A04]/35 focus:border-[#CA8A04]"
                  />
                  <p className="text-[11px] font-semibold text-[#854D0E] mt-1.5 tabular-nums">
                    {description.length} / {BLUEPRINT_LIMITS.description.max} characters (min {BLUEPRINT_LIMITS.description.min})
                  </p>
                </div>

                {/* Red / Rose Box: Optional Evidence Notes */}
                <div className="rounded-2xl bg-gradient-to-br from-[#FEF2F2] to-[#FEE2E2]/90 border-2 border-[#F87171]/75 p-4 sm:p-5 shadow-xs">
                  <label className="block text-xs font-extrabold uppercase tracking-wide text-[#991B1B] mb-2">
                    Optional Evidence Notes
                  </label>
                  <textarea
                    rows={3}
                    maxLength={BLUEPRINT_LIMITS.evidenceNotes.max}
                    value={evidenceNotes}
                    onChange={(e) => setEvidenceNotes(e.target.value)}
                    placeholder="Optional: Equipment serial/asset tag, bus route number, lab workstation number, or exact time of observation."
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-white border border-[#FCA5A5] text-[#172554] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#DC2626]/35 focus:border-[#DC2626]"
                  />
                </div>

                {/* Sky Blue Box: Optional Evidence Picture */}
                <div className="rounded-2xl bg-gradient-to-br from-[#F0F9FF] to-[#E0F2FE] border-2 border-[#38BDF8] p-4 sm:p-5 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <label className="block text-xs font-extrabold uppercase tracking-wide text-[#075985]">
                      Optional Evidence Picture (JPG / PNG / WebP)
                    </label>
                    <input
                      ref={raisePhotoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleRaisePhotoPick}
                      className="hidden"
                    />
                    {raisePhoto && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={raisePhotoBusy}
                          onClick={() => raisePhotoInputRef.current?.click()}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#2563EB]/30 bg-white text-xs font-semibold text-[#2563EB] hover:bg-[#2563EB] hover:text-white transition-colors cursor-pointer"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          Change Picture
                        </button>
                        <button
                          type="button"
                          disabled={raisePhotoBusy}
                          onClick={() => {
                            setRaisePhoto(null);
                            setRaisePhotoErr(null);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-700 hover:bg-rose-600 hover:text-white transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Remove
                        </button>
                      </div>
                    )}
                  </div>

                  {raisePhotoErr && (
                    <div className="mb-2.5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{raisePhotoErr}</span>
                    </div>
                  )}

                  {raisePhoto ? (
                    <div className="rounded-xl overflow-hidden border border-[#38BDF8] bg-white">
                      <img
                        src={raisePhoto.photoDataUrl}
                        alt="Selected complaint evidence preview"
                        className="w-full max-h-64 object-cover"
                      />
                      <div className="px-3.5 py-2 bg-white border-t border-sky-200 flex items-center justify-between gap-2 text-xs text-slate-600">
                        <span className="truncate font-medium">{raisePhoto.fileName}</span>
                        <span className="text-emerald-700 font-semibold shrink-0">Ready to attach</span>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={raisePhotoBusy}
                      onClick={() => raisePhotoInputRef.current?.click()}
                      className="w-full p-5 rounded-xl border-2 border-dashed border-[#0284C7] hover:border-[#1D4ED8] bg-gradient-to-br from-[#DBEAFE] via-[#E0F2FE] to-[#BAE6FD]/80 hover:from-[#BFDBFE] hover:to-[#7DD3FC]/70 transition-all shadow-2xs flex flex-col items-center justify-center gap-2 text-center cursor-pointer disabled:opacity-60"
                    >
                      <span className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#1D4ED8] to-[#0284C7] text-white shadow-sm flex items-center justify-center">
                        {raisePhotoBusy ? (
                          <RefreshCw className="w-5 h-5 animate-spin" />
                        ) : (
                          <ImageIcon className="w-5 h-5" />
                        )}
                      </span>
                      <span className="text-sm font-bold text-[#172554]">
                        {raisePhotoBusy ? 'Compressing photo...' : 'Upload Evidence Picture'}
                      </span>
                      <span className="text-[11px] font-medium text-[#075985]">
                        Auto-compressed for ₹0 free tier · Camera/GPS metadata stripped automatically · Avoid including your face or ID card
                      </span>
                    </button>
                  )}

                  <div className="mt-3 p-3 rounded-xl bg-white/90 border border-sky-200 flex items-start gap-2 text-xs text-[#0C4A6E]">
                    <Info className="w-4 h-4 text-[#0284C7] shrink-0 mt-0.5" />
                    <span>
                      Evidence photos are visible to assigned staff so they can inspect the issue quickly. You can also upload, change, or remove the photo anytime from Track Complaint while the ticket is open.
                    </span>
                  </div>
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-7 py-3 rounded-xl bg-gradient-to-r from-[#172554] via-[#2563EB] to-[#0284C7] text-white text-sm font-bold hover:opacity-95 shadow-md hover:shadow-lg transition-all cursor-pointer disabled:opacity-60"
                  >
                    {submitting ? 'Generating Ticket...' : 'Submit Complaint'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('dashboard')}
                    className="px-5 py-3 rounded-xl border-2 border-slate-200 bg-white text-sm font-semibold text-[#172554] hover:bg-slate-100 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* 3. MY COMPLAINTS */}
      {activeTab === 'my-complaints' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-extrabold text-[#172554]">My Complaints</h2>
              <p className="text-sm text-slate-500 mt-0.5 tabular-nums">
                {filteredComplaints.length} of {complaints.length} complaints shown
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('raise')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] shadow-sm transition-colors cursor-pointer self-start"
            >
              <PlusCircle className="w-4 h-4" />
              Raise Complaint
            </button>
          </div>

          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm flex flex-col md:flex-row gap-3 md:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={listSearch}
                onChange={(e) => setListSearch(e.target.value)}
                placeholder="Search by ticket number, title, category, or location..."
                className="w-full pl-10 pr-3.5 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
              />
            </div>

            <div className="flex flex-wrap gap-1.5 bg-[#F1F5F9] p-1 rounded-xl">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'pending', label: 'Pending' },
                  { id: 'in_process', label: 'In Process' },
                  { id: 'solved', label: 'Solved' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    statusFilter === tab.id
                      ? 'bg-[#2563EB] text-white shadow-sm'
                      : 'text-slate-600 hover:text-[#172554]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200/80 rounded-2xl shadow-sm overflow-hidden">
            {filteredComplaints.length === 0 ? (
              <div className="p-12 text-center">
                <p className="text-sm font-bold text-[#172554]">No matching complaints found</p>
                <p className="text-xs text-slate-500 mt-1">
                  Try clearing your search filter or submit a new campus complaint.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200/80 bg-[#F1F5F9]/80 text-xs font-semibold text-slate-500">
                      <th className="py-3.5 px-4">Ticket Number</th>
                      <th className="py-3.5 px-4">Complaint Title</th>
                      <th className="py-3.5 px-4">Category</th>
                      <th className="py-3.5 px-4">Date</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4 text-right">View Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredComplaints.map((c) => (
                      <tr key={c.complaintId} className="hover:bg-sky-50/40 transition-colors">
                        <td className="py-3.5 px-4 font-mono text-xs font-bold text-[#2563EB] whitespace-nowrap">
                          {c.ticketNumber}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-[#172554]">{c.title}</td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                          {c.category}
                        </td>
                        <td className="py-3.5 px-4 text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                          {formatShortDate(c.createdAt)}
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusBadge status={c.status} />
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => openTicketTracking(c.complaintId)}
                            className="px-3.5 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] shadow-xs transition-colors cursor-pointer whitespace-nowrap"
                          >
                            Track Timeline
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. TRACK COMPLAINT */}
      {activeTab === 'track' && (
        <div className="space-y-6">
          <div>
            <h2 className="text-2xl font-extrabold text-[#172554]">Track Complaint</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Live vertical workflow timeline displaying only actual recorded stages for your complaint.
            </p>
          </div>

          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={trackSearch}
                onChange={(e) => setTrackSearch(e.target.value)}
                placeholder="Enter ticket number..."
                className="w-full pl-10 pr-3.5 py-2.5 text-sm font-mono rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
              />
            </div>
            <select
              value={activeTrackedComplaint?.complaintId ?? ''}
              onChange={(e) => {
                setSelectedComplaintId(e.target.value);
                setTrackSearch('');
                setConfirmErr(null);
                setConfirmMsg(null);
                setReopenNote('');
              }}
              className="px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-white sm:w-72 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
            >
              {complaints.length === 0 ? (
                <option value="">No tickets available</option>
              ) : (
                complaints.map((c) => (
                  <option key={c.complaintId} value={c.complaintId}>
                    {c.ticketNumber} — {c.title.slice(0, 32)}
                  </option>
                ))
              )}
            </select>
          </div>

          {!activeTrackedComplaint ? (
            <div className="bg-white border border-slate-200/80 rounded-2xl p-12 text-center shadow-sm">
              <div className="w-12 h-12 rounded-2xl bg-sky-50 text-[#0284C7] flex items-center justify-center mx-auto mb-3">
                <Route className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-[#172554]">No complaint selected</p>
              <p className="text-xs text-slate-500 mt-1">
                Submit a complaint first to track its step-by-step resolution history here.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Prominent Latest Update & Live Status Overview Card */}
              <div className="bg-white border-2 border-[#2563EB]/20 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-sm font-bold text-[#2563EB]">
                      {activeTrackedComplaint.ticketNumber}
                    </p>
                    <h3 className="text-xl font-extrabold text-[#172554] mt-0.5">
                      {activeTrackedComplaint.title}
                    </h3>
                  </div>
                  <StatusBadge status={activeTrackedComplaint.status} />
                </div>

                {/* Live Tracking Overview Grid */}
                {(() => {
                  const hodAcked = Boolean(
                    activeTrackedComplaint.hodAcknowledged ?? activeTrackedComplaint.adminAcknowledged
                  );
                  const hodAckAt =
                    activeTrackedComplaint.hodAcknowledgedAt ??
                    activeTrackedComplaint.adminAcknowledgedAt;
                  const fwdPrincipal = Boolean(
                    activeTrackedComplaint.forwardedToPrincipal ??
                      activeTrackedComplaint.forwardedToAdmin2
                  );
                  return (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/80 p-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          Assigned Level
                        </p>
                        <p className="text-sm font-extrabold text-[#172554] mt-1">
                          {assignedLevelLabel(activeTrackedComplaint)}
                        </p>
                      </div>

                      <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/80 p-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          HOD Acknowledgement
                        </p>
                        <p
                          className={`text-sm font-extrabold mt-1 ${
                            hodAcked ? 'text-emerald-700' : 'text-orange-600'
                          }`}
                        >
                          {hodAcked ? 'Acknowledged' : 'Pending Review'}
                        </p>
                        {hodAckAt && (
                          <p className="text-[10px] font-mono text-slate-500 mt-0.5">
                            {formatShortDate(hodAckAt)}
                          </p>
                        )}
                      </div>

                      <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/80 p-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          Workflow Routing
                        </p>
                        <p className="text-sm font-extrabold mt-1 text-slate-700">
                          {activeTrackedComplaint.forwardedToManagement
                            ? 'At Management'
                            : fwdPrincipal
                              ? 'Forwarded to Principal'
                              : 'At Branch HOD/Coordinator'}
                        </p>
                      </div>

                      <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/80 p-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          Submitted On
                        </p>
                        <p className="text-xs font-mono font-bold text-[#172554] mt-1.5">
                          {formatTimestamp(activeTrackedComplaint.createdAt)}
                        </p>
                      </div>
                    </div>
                  );
                })()}

                {/* Latest Update / Remarks Highlight */}
                {(activeTrackedComplaint.latestRemarks ||
                  activeTrackedComplaint.resolutionDetails ||
                  activeTimeline.length > 0) && (
                  <div className="rounded-xl bg-gradient-to-r from-[#EFF6FF] to-[#F0F9FF] border border-blue-200/90 p-4">
                    <p className="text-xs font-extrabold uppercase tracking-wide text-[#1D4ED8]">
                      Latest Update / Remarks
                    </p>
                    <p className="text-sm font-medium text-[#172554] mt-1 leading-relaxed">
                      {activeTrackedComplaint.resolutionDetails ||
                        activeTrackedComplaint.latestRemarks ||
                        activeTimeline[activeTimeline.length - 1]?.note}
                    </p>
                  </div>
                )}
              </div>

              {confirmErr && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{confirmErr}</span>
                </div>
              )}
              {confirmMsg && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                  <span>{confirmMsg}</span>
                </div>
              )}

              {/* Student Resolution Confirmation Section */}
              {isAwaitingStudentConfirmation(activeTrackedComplaint) && (
                <div className="bg-white border-2 border-emerald-400 rounded-2xl p-6 shadow-sm space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                        Student Resolution Confirmation
                      </p>
                      <h3 className="text-lg font-extrabold text-[#172554] mt-0.5">
                        Has your complaint been resolved successfully?
                      </h3>
                      <p className="text-xs text-slate-600 mt-1">
                        If the issue persists, selecting unresolved will reopen this exact same ticket ({activeTrackedComplaint.ticketNumber}) and preserve all existing resolution history.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <button
                      type="button"
                      disabled={confirmBusy}
                      onClick={() => void handleConfirmResolved(activeTrackedComplaint)}
                      className="w-full sm:w-auto px-5 py-3 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 shadow-xs transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {confirmBusy ? 'Recording...' : 'Complaint successfully resolved.'}
                    </button>

                    <div className="pt-3 border-t border-slate-200/80 space-y-2.5">
                      <label className="block text-xs font-semibold text-[#172554]">
                        Optional note if still unresolved (same Ticket ID will be reopened)
                      </label>
                      <textarea
                        rows={2}
                        maxLength={BLUEPRINT_LIMITS.reopenNote.max}
                        value={reopenNote}
                        onChange={(e) => setReopenNote(e.target.value)}
                        placeholder="Describe what is still unresolved so the responsible HOD/authority can review again..."
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
                      />
                      <button
                        type="button"
                        disabled={confirmBusy}
                        onClick={() => void handleReopenComplaint(activeTrackedComplaint)}
                        className="w-full sm:w-auto px-5 py-3 rounded-xl bg-orange-600 text-white text-sm font-bold hover:bg-orange-700 shadow-xs transition-colors cursor-pointer disabled:opacity-60"
                      >
                        {confirmBusy
                          ? 'Reopening Ticket...'
                          : 'Complaint still not yet resolved. Please look into it.'}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {isStudentConfirmedStatus(activeTrackedComplaint.status) && (
                <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                    <div>
                      <p className="text-sm font-bold text-emerald-900">
                        Student Confirmed Resolution
                      </p>
                      <p className="text-xs text-emerald-800">
                        Confirmed on {formatTimestamp(activeTrackedComplaint.studentConfirmedAt)}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status="Student Confirmed" />
                </div>
              )}

              {Number(activeTrackedComplaint.reopenCount || 0) > 0 &&
                !isStudentConfirmedStatus(activeTrackedComplaint.status) && (
                  <div className="bg-orange-50 border border-orange-200 rounded-2xl p-4 text-xs text-orange-900">
                    <p className="font-bold">
                      Reopened by Student ({activeTrackedComplaint.reopenCount}x) — Same Ticket ID Preserved
                    </p>
                    {activeTrackedComplaint.studentReopenNote && (
                      <p className="mt-1">Note: {activeTrackedComplaint.studentReopenNote}</p>
                    )}
                  </div>
                )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-5 bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm space-y-4">
                  <div className="text-xs text-slate-500 flex flex-wrap gap-2">
                    <span className="font-semibold text-[#172554]">
                      {activeTrackedComplaint.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{activeTrackedComplaint.location}</span>
                  </div>

                  <div className="pt-3 border-t border-slate-100">
                    <p className="text-xs font-semibold text-slate-500 mb-1">Complaint Description</p>
                    <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                      {activeTrackedComplaint.description}
                    </p>
                  </div>

                  {activeTrackedComplaint.evidenceNotes && (
                    <div className="pt-3 border-t border-slate-100">
                      <p className="text-xs font-semibold text-slate-500 mb-1">Evidence Notes</p>
                      <p className="text-sm text-slate-700 leading-relaxed">
                        {activeTrackedComplaint.evidenceNotes}
                      </p>
                    </div>
                  )}

                  <ComplaintPhotoCard
                    complaintId={activeTrackedComplaint.complaintId}
                    canManage={!isClosedForEvidence(activeTrackedComplaint.status)}
                  />

                  {/* Forwarding & Authority Communication Summary */}
                  {((activeTrackedComplaint.forwardedToPrincipal ??
                    activeTrackedComplaint.forwardedToAdmin2) ||
                    activeTrackedComplaint.principalReplyToHod ||
                    activeTrackedComplaint.forwardedToManagement ||
                    activeTrackedComplaint.managementReplyToPrincipal) && (
                    <div className="p-4 rounded-xl bg-purple-50/70 border border-purple-200/80 space-y-2">
                      <p className="text-xs font-bold text-[#7C3AED]">
                        Forwarding &amp; Review Summary
                      </p>
                      {(activeTrackedComplaint.forwardedToPrincipal ??
                        activeTrackedComplaint.forwardedToAdmin2) && (
                        <p className="text-xs text-slate-700 leading-relaxed">
                          <strong>Branch HOD/Coordinator → Principal:</strong>{' '}
                          {activeTrackedComplaint.principalForwardReason ||
                            activeTrackedComplaint.forwardingReason ||
                            activeTrackedComplaint.forwardingNote}
                        </p>
                      )}
                      {activeTrackedComplaint.principalReplyToHod && (
                        <p className="text-xs text-slate-700 leading-relaxed">
                          <strong>Principal Instructions to HOD:</strong>{' '}
                          {activeTrackedComplaint.principalReplyToHod}
                        </p>
                      )}
                      {activeTrackedComplaint.forwardedToManagement && (
                        <p className="text-xs text-slate-700 leading-relaxed">
                          <strong>Principal → Management:</strong>{' '}
                          {activeTrackedComplaint.managementForwardReason ||
                            activeTrackedComplaint.managementForwardRemarks}
                        </p>
                      )}
                      {activeTrackedComplaint.managementReplyToPrincipal && (
                        <p className="text-xs text-slate-700 leading-relaxed">
                          <strong>Management Response:</strong>{' '}
                          {activeTrackedComplaint.managementReplyToPrincipal}
                        </p>
                      )}
                    </div>
                  )}

                  {activeTrackedComplaint.resolutionDetails && (
                    <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-bold text-emerald-700">Resolution Details</p>
                        {activeTrackedComplaint.resolvedByRole && (
                          <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-md">
                            Resolved by {roleLabel(activeTrackedComplaint.resolvedByRole)}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-slate-700 leading-relaxed">
                        {activeTrackedComplaint.resolutionDetails}
                      </p>
                      {activeTrackedComplaint.resolvedAt && (
                        <p className="text-[11px] font-mono text-emerald-700/80">
                          Resolved on {formatTimestamp(activeTrackedComplaint.resolvedAt)}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm">
                  <h3 className="text-base font-bold text-[#172554] mb-1">
                    Complete Activity Timeline
                  </h3>
                  <p className="text-xs text-slate-500 mb-5">
                    Chronological, tamper-proof record of every stage executed on this ticket.
                  </p>
                  <WorkflowTimeline events={activeTimeline} />
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 5. NOTIFICATIONS */}
      {activeTab === 'notifications' && (
        <NotificationsView
          notifications={notifications}
          onToggleRead={toggleNotificationRead}
          onMarkAllRead={() =>
            markAllNotificationsRead(
              notifications.filter((n) => !n.isRead).map((n) => n.notificationId)
            )
          }
          onSelectComplaintId={openTicketTracking}
        />
      )}

      {/* 6. MY PROFILE */}
      {activeTab === 'profile' && (
        <div className="max-w-2xl space-y-6">
          <div>
            <h2 className="text-2xl font-extrabold text-[#172554]">My Student Profile</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Stored privately in Firestore. Accessible only by you and SJCET Management.
            </p>
          </div>

          <div className="bg-white border border-slate-200/80 rounded-2xl p-6 sm:p-8 shadow-sm">
            <div className="mb-5 p-4 rounded-xl bg-gradient-to-r from-[#172554] to-[#2563EB] text-white flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[#FEF3C7] shrink-0 mt-0.5" />
              <div className="text-xs leading-relaxed">
                <p className="font-bold text-[#FEF3C7]">Confidentiality Guarantee</p>
                <p className="text-sky-100 mt-0.5">
                  Branch HODs/Coordinators and the Principal cannot access this profile, your profile picture, or link your name/roll number to your complaints. BrightMove never collects phone numbers.
                </p>
              </div>
            </div>

            {/* Student Profile Picture (Upload / Change / Remove) */}
            <div className="mb-6 pb-6 border-b border-slate-100">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="relative shrink-0">
                  {profilePhotoUrl ? (
                    <img
                      src={profilePhotoUrl}
                      alt={profile?.fullName || 'Student profile picture'}
                      className="w-20 h-20 rounded-2xl object-cover border-2 border-[#2563EB]/30 shadow-sm"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#0284C7] text-white flex items-center justify-center shadow-sm">
                      <UserCircle className="w-10 h-10" />
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-bold text-[#172554]">Student Profile Picture</h3>
                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                    Visible only to you and SJCET Management. Upload, change, or remove your photo anytime (₹0 Spark tier).
                  </p>

                  <input
                    ref={profilePhotoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleProfilePhotoPick}
                    className="hidden"
                  />

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={photoBusy}
                      onClick={() => profilePhotoInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] shadow-xs transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {photoBusy ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Camera className="w-3.5 h-3.5" />
                      )}
                      {profilePhotoUrl ? 'Change Picture' : 'Upload Picture'}
                    </button>

                    {profilePhotoUrl && (
                      <button
                        type="button"
                        disabled={photoBusy}
                        onClick={() => void handleRemoveProfilePhoto()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-600 hover:text-white transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remove Picture
                      </button>
                    )}
                  </div>

                  {photoErr && (
                    <div className="mt-2.5 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                      {photoErr}
                    </div>
                  )}
                  {photoMsg && (
                    <div className="mt-2.5 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-700">
                      {photoMsg}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {profileErr && (
              <div className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                {profileErr}
              </div>
            )}
            {profileMsg && (
              <div className="mb-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-700">
                {profileMsg}
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#172554] mb-1">
                    Login Email (Verified · Read-Only)
                  </label>
                  <input
                    type="email"
                    disabled
                    value={profile?.email || user?.email || ''}
                    className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl border border-slate-200 bg-[#F1F5F9] text-slate-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172554] mb-1">
                    College Email (<span className="font-mono">@sjcet.ac.in</span>)
                  </label>
                  <input
                    type="email"
                    required
                    value={editCollegeEmail}
                    onChange={(e) => setEditCollegeEmail(e.target.value)}
                    placeholder="25g31a3105@sjcet.ac.in"
                    className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#172554] mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172554] mb-1">Roll Number</label>
                  <input
                    type="text"
                    required
                    value={editRoll}
                    onChange={(e) => setEditRoll(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172554] mb-1">Department</label>
                <select
                  value={editDept}
                  onChange={(e) => setEditDept(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                >
                  {editDept && !(DEPARTMENTS as readonly string[]).includes(editDept) && (
                    <option value={editDept}>{editDept}</option>
                  )}
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#172554] mb-1">Academic Year</label>
                  <select
                    value={editYear}
                    onChange={(e) => setEditYear(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                  >
                    {ACADEMIC_YEARS.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172554] mb-1">Section</label>
                  <select
                    value={editSec}
                    onChange={(e) => setEditSec(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                  >
                    {SECTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={savingProfile}
                className="px-5 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#1D4ED8] shadow-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                {savingProfile ? 'Saving Changes...' : 'Save Profile Changes'}
              </button>
            </form>
          </div>

          <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#172554] text-[#FEF3C7] flex items-center justify-center shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#172554]">Password &amp; Account Security</h3>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                  {hasPasswordProvider
                    ? 'Update your BrightMove login password anytime using your current password or a reset email.'
                    : 'Signed in with Google. You can also set a direct BrightMove portal password anytime.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPasswordModalOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#2563EB] text-[#2563EB] text-xs font-semibold hover:bg-[#2563EB] hover:text-white transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              <KeyRound className="w-3.5 h-3.5" />
              {hasPasswordProvider ? 'Change Password' : 'Set Portal Password'}
            </button>
          </div>

          <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#172554]">
                  Privacy Policy &amp; Terms Acceptance Record
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                  {profile?.privacyPolicyAccepted && profile?.termsAccepted ? (
                    <>
                      Accepted on{' '}
                      <span className="font-mono text-[#172554]">
                        {formatTimestamp(profile.policyAcceptedAt)}
                      </span>{' '}
                      · Version{' '}
                      <span className="font-mono text-[#172554]">
                        {profile.policyVersion || LEGAL_POLICY_VERSION}
                      </span>
                    </>
                  ) : (
                    'Policy acceptance status is verified during student registration.'
                  )}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => openLegalPage('privacy', 'Back to Student Portal')}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-[#2563EB] hover:bg-sky-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => openLegalPage('terms', 'Back to Student Portal')}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-[#172554] hover:bg-[#F1F5F9] transition-colors cursor-pointer whitespace-nowrap"
              >
                Terms &amp; Conditions
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. HELP & SUPPORT */}
      {activeTab === 'help' && (
        <div className="max-w-3xl space-y-6">
          <div>
            <h2 className="text-2xl font-extrabold text-[#172554]">Help & Support</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Guidance for St. John's College of Engineering and Technology (SJCET) Students
            </p>
          </div>

          <div className="bg-white border border-slate-200/80 rounded-2xl shadow-sm divide-y divide-slate-100">
            {[
              {
                q: 'Who can see my personal details when I file a complaint?',
                a: 'Only SJCET Management can view your name, roll number, college email, department, academic year, and section. Branch HODs/Coordinators and the Principal are blocked at the Firestore Security Rules level from reading student identity records.',
              },
              {
                q: 'How does the ticket number work?',
                a: 'Every submitted complaint generates a unique sequential identifier using a Firestore transaction counter so no two complaints share a ticket number.',
              },
              {
                q: 'How are complaints routed and confirmed?',
                a: 'Each complaint goes directly to the respective Branch HOD/Coordinator, who can resolve it or forward it to the Principal (and Management if required). Once marked Solved, you can either confirm successful resolution or reopen the exact same ticket ID if it still needs attention.',
              },
              {
                q: 'Can students upload, change, and remove pictures?',
                a: 'Yes! Students can upload, change, or remove their Profile Picture anytime in My Profile (strictly visible only to you and SJCET Management), and can also upload, change, or remove an Evidence Picture on open complaints. Photos are automatically compressed on your device to keep BrightMove 100% free on the ₹0 Firebase Spark tier.',
              },
            ].map((faq) => (
              <div key={faq.q} className="p-6">
                <h3 className="text-sm font-bold text-[#172554]">{faq.q}</h3>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <ChangePasswordModal open={passwordModalOpen} onClose={() => setPasswordModalOpen(false)} />
    </DashboardShell>
  );
};
