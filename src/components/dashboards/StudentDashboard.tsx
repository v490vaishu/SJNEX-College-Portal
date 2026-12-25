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
  Mail,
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
import { ChangeEmailModal } from '../common/ChangeEmailModal';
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
  const [emailModalOpen, setEmailModalOpen] = useState(false);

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
          <div className="rounded-2xl bg-[linear-gradient(135deg,#2048B5_0%,#167DA8_55%,#087A45_100%)] p-6 sm:p-7 text-white shadow-md border border-white/20 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#F2C94C]">
                Student Grievance Portal
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1">
                Student Dashboard
              </h2>
              <p className="text-sm text-white/90 mt-1">
                {profile?.rollNumber ? `${profile.rollNumber} · ` : ''}
                {profile?.department || 'SJCET Yemmiganur'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('raise')}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#DDA800] text-[#2B2000] text-sm font-bold shadow-sm hover:bg-white hover:-translate-y-0.5 transition-all duration-150 cursor-pointer whitespace-nowrap self-start sm:self-auto"
            >
              <PlusCircle className="w-4 h-4 text-[#2B2000]" />
              Raise New Complaint
            </button>
          </div>

          {/* Four Colourful Medium-Tone Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="relative overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#2048B5_0%,#2F5ED4_100%)] text-white shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-white/90">
                  Total Complaints
                </p>
                <span className="w-10 h-10 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                  <FolderKanban className="w-5 h-5" />
                </span>
              </div>
              <p className="text-4xl font-extrabold text-white mt-3 tabular-nums">
                {counts.total}
              </p>
              <p className="text-xs font-medium text-white/85 mt-1.5">
                Logged under your student account
              </p>
            </div>

            <div className="relative overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#087A45_0%,#0E9657_100%)] text-white shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-white/90">
                  Solved Complaints
                </p>
                <span className="w-10 h-10 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </span>
              </div>
              <p className="text-4xl font-extrabold text-white mt-3 tabular-nums">
                {counts.solved}
              </p>
              <p className="text-xs font-medium text-white/85 mt-1.5">
                Completed with recorded resolution
              </p>
            </div>

            <div className="relative overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#C49A00_0%,#DDA800_100%)] text-[#2B2000] shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-[#382A00]">
                  Pending Complaints
                </p>
                <span className="w-10 h-10 rounded-xl bg-[#2B2000]/12 text-[#2B2000] flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5" />
                </span>
              </div>
              <p className="text-4xl font-extrabold text-[#2B2000] mt-3 tabular-nums">
                {counts.pending}
              </p>
              <p className="text-xs font-medium text-[#382A00]/90 mt-1.5">
                Awaiting review or approval
              </p>
            </div>

            <div className="relative overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#C85C16_0%,#DE7224_100%)] text-white shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-white/90">
                  In Process Complaints
                </p>
                <span className="w-10 h-10 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                  <RefreshCw className="w-5 h-5" />
                </span>
              </div>
              <p className="text-4xl font-extrabold text-white mt-3 tabular-nums">
                {counts.inProcess}
              </p>
              <p className="text-xs font-medium text-white/85 mt-1.5">
                Actively being resolved on campus
              </p>
            </div>
          </div>

          {awaitingConfirmationTickets.length > 0 && (
            <div className="rounded-2xl bg-[linear-gradient(135deg,#C49A00_0%,#DDA800_100%)] border border-[#8A6C00]/45 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md text-[#2B2000]">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/45 border border-white/60 text-[#2B2000] flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-extrabold text-[#1E1600]">
                    Resolution Confirmation Requested ({awaitingConfirmationTickets.length})
                  </p>
                  <p className="text-xs text-[#2B2000]/95 mt-0.5 font-medium">
                    Ticket{' '}
                    <span className="font-mono font-bold text-[#1E1600]">
                      {awaitingConfirmationTickets[0].ticketNumber}
                    </span>{' '}
                    has been marked Solved. Please confirm whether your complaint has been resolved successfully.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openTicketTracking(awaitingConfirmationTickets[0].complaintId)}
                className="px-4 py-2.5 rounded-xl bg-[#087A45] text-[#2B2000] text-xs font-bold hover:bg-[#2048B5] shadow-xs transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
              >
                Confirm or Reopen Now
              </button>
            </div>
          )}

          {/* Recent Complaints */}
          <div className="bg-white border border-[#167DA8]/25 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-[#D4E0F0]/85 flex items-center justify-between gap-4 bg-[#167DA8]/6">
              <div>
                <h3 className="text-base font-bold text-[#2048B5]">Recent Complaints</h3>
                <p className="text-xs text-[#334155] mt-0.5">
                  Click any ticket to inspect its live workflow timeline.
                </p>
              </div>
              {complaints.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('my-complaints')}
                  className="text-xs font-bold text-[#2048B5] hover:text-[#087A45] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  View All <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {loadingData ? (
              <div className="p-6 space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-12 bg-[#D4E0F0] rounded-xl animate-pulse" />
                ))}
              </div>
            ) : complaints.length === 0 ? (
              <div className="p-10 text-center">
                <div className="w-12 h-12 rounded-2xl bg-[#167DA8]/15 text-[#2048B5] flex items-center justify-center mx-auto mb-3">
                  <FileText className="w-6 h-6" />
                </div>
                <p className="text-sm font-bold text-[#1E293B]">No complaints submitted yet</p>
                <p className="text-xs text-[#475569] mt-1 max-w-md mx-auto">
                  When you raise a campus issue, BrightMove assigns a unique ticket number and protects your identity from Branch HODs/Coordinators and the Principal automatically.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('raise')}
                  className="mt-4 px-5 py-2.5 rounded-xl bg-[linear-gradient(135deg,#2048B5,#C85C16)] text-white text-xs font-semibold hover:opacity-92 shadow-sm transition-all cursor-pointer"
                >
                  Raise Your First Complaint
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#D4E0F0]/85 bg-[#EBF1F9] text-xs font-semibold text-[#334155]">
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
                      <tr key={c.complaintId} className="hover:bg-[#167DA8]/6 transition-colors">
                        <td className="py-3.5 px-4 font-mono text-xs font-bold text-[#087A45] whitespace-nowrap">
                          {c.ticketNumber}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-[#1E293B] max-w-xs truncate">
                          {c.title}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#334155] whitespace-nowrap">{c.category}</td>
                        <td className="py-3.5 px-4 text-xs font-mono tabular-nums text-[#475569] whitespace-nowrap">
                          {formatShortDate(c.createdAt)}
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusBadge status={c.status} />
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => openTicketTracking(c.complaintId)}
                            className="px-3.5 py-1.5 rounded-lg border border-[#2048B5]/25 bg-[#2048B5]/6 text-xs font-semibold text-[#087A45] hover:bg-[#2048B5] hover:text-white transition-all cursor-pointer whitespace-nowrap"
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
          <div className="relative overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#2048B5_0%,#2048B5_42%,#2048B5_100%)] p-6 sm:p-7 text-white shadow-md border border-[#2048B5]/35">
            <div className="pointer-events-none absolute -right-10 -top-10 w-36 h-36 rounded-full bg-[#167DA8]/20" />
            <p className="relative text-xs font-bold uppercase tracking-wider text-[#F2C94C]">
              Confidential Grievance Submission
            </p>
            <h2 className="relative text-2xl sm:text-3xl font-extrabold tracking-tight mt-1">
              Raise a Complaint
            </h2>
            <p className="relative text-sm text-white/92 mt-1.5 max-w-2xl">
              Your name, roll number, and email are stored separately and visible only to SJCET Management.
            </p>
          </div>

          {submittedTicket && (
            <div className="bg-gradient-to-br from-[#087A45]/14 to-white border border-[#087A45]/45 rounded-2xl p-6 shadow-sm">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-[#087A45] text-[#2B2000] flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <h3 className="text-base font-bold text-[#065E35]">Complaint Submitted Successfully</h3>
                  <p className="text-sm text-[#1E293B] mt-1">
                    Your grievance has been routed to the respective Branch HOD/Coordinator with sequential ticket number:
                  </p>
                  <p className="mt-2.5 inline-block px-4 py-1.5 rounded-xl bg-[#2048B5]/8 text-[#087A45] font-mono text-base font-bold tracking-wide border border-[#2048B5]/25">
                    {submittedTicket.ticketNumber}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => openTicketTracking(submittedTicket.complaintId)}
                      className="px-4 py-2 rounded-xl bg-[#087A45] text-[#2B2000] text-xs font-bold hover:bg-[#2048B5] shadow-xs transition-all cursor-pointer"
                    >
                      Track This Complaint
                    </button>
                    <button
                      type="button"
                      onClick={() => setSubmittedTicket(null)}
                      className="px-4 py-2 rounded-xl border border-[#2048B5]/25 bg-white text-xs font-semibold text-[#087A45] hover:bg-[#2048B5]/6 cursor-pointer"
                    >
                      Submit Another
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="rounded-2xl overflow-hidden border border-[#167DA8]/30 bg-white shadow-sm">
            <div className="h-1.5 w-full bg-[linear-gradient(to_right,#2048B5,#167DA8,#087A45,#C49A00,#C85C16,#C9233A)]" />
            <div className="p-5 sm:p-8 bg-[#EBF1F9]/65">
              {submitError && (
                <div className="mb-5 p-3.5 rounded-xl bg-[#C9233A]/10 text-[#9B182B] text-xs font-semibold flex items-start gap-2 shadow-xs border border-[#C9233A]/30">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#C9233A]" />
                  <span>{submitError}</span>
                </div>
              )}

              <form onSubmit={handleRaiseSubmit} className="space-y-5">
                {/* Blue #2048B5 Card: Complaint Title */}
                <div className="rounded-2xl bg-[linear-gradient(135deg,#2048B5_0%,#2F5ED4_100%)] border border-white/25 p-4 sm:p-5 shadow-md">
                  <label className="block text-xs font-extrabold uppercase tracking-wide text-white mb-2">
                    Complaint Title <span className="text-[#F2C94C]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    minLength={BLUEPRINT_LIMITS.title.min}
                    maxLength={BLUEPRINT_LIMITS.title.max}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Drinking water cooler not working on Block B 2nd Floor"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-white border border-white/70 text-[#1E293B] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#DDA800] focus:border-[#DDA800]"
                  />
                </div>

                {/* Red #C9233A & Orange #C85C16 Cards: Category + Location */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="rounded-2xl bg-[linear-gradient(135deg,#C9233A_0%,#DF344C_100%)] border border-white/25 p-4 sm:p-5 shadow-md">
                    <label className="block text-xs font-extrabold uppercase tracking-wide text-white mb-2">
                      Complaint Category <span className="text-[#F2C94C]">*</span>
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-white/70 bg-white text-[#1E293B] font-medium focus:outline-none focus:ring-2 focus:ring-[#DDA800] focus:border-[#DDA800]"
                    >
                      {COMPLAINT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="rounded-2xl bg-[linear-gradient(135deg,#C85C16_0%,#DE7224_100%)] border border-white/25 p-4 sm:p-5 shadow-md">
                    <label className="block text-xs font-extrabold uppercase tracking-wide text-white mb-2">
                      Department or Location <span className="text-[#F2C94C]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      minLength={BLUEPRINT_LIMITS.location.min}
                      maxLength={BLUEPRINT_LIMITS.location.max}
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="e.g., CAI Block, Room 204 / Boys Hostel Wing A"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-white border border-white/70 text-[#1E293B] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#DDA800] focus:border-[#DDA800]"
                    />
                  </div>
                </div>

                {/* Sky Blue #167DA8 Card: Detailed Description */}
                <div className="rounded-2xl bg-[linear-gradient(135deg,#167DA8_0%,#2196C4_100%)] border border-white/25 p-4 sm:p-5 shadow-md">
                  <label className="block text-xs font-extrabold uppercase tracking-wide text-white mb-2">
                    Detailed Description <span className="text-[#F2C94C]">*</span>
                  </label>
                  <textarea
                    required
                    rows={5}
                    minLength={BLUEPRINT_LIMITS.description.min}
                    maxLength={BLUEPRINT_LIMITS.description.max}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe the issue clearly, when it started, and how it affects students. Avoid writing your name or roll number here to preserve anonymity during HOD and Principal review."
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-white border border-white/70 text-[#1E293B] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#DDA800] focus:border-[#DDA800]"
                  />
                  <p className="text-[11px] font-bold text-[#F2C94C] mt-1.5 tabular-nums">
                    {description.length} / {BLUEPRINT_LIMITS.description.max} characters (min {BLUEPRINT_LIMITS.description.min})
                  </p>
                </div>

                {/* Green #087A45 Card: Optional Evidence Notes */}
                <div className="rounded-2xl bg-[linear-gradient(135deg,#087A45_0%,#0E9657_100%)] border border-white/25 p-4 sm:p-5 shadow-md">
                  <label className="block text-xs font-extrabold uppercase tracking-wide text-white mb-2">
                    Optional Evidence Notes
                  </label>
                  <textarea
                    rows={3}
                    maxLength={BLUEPRINT_LIMITS.evidenceNotes.max}
                    value={evidenceNotes}
                    onChange={(e) => setEvidenceNotes(e.target.value)}
                    placeholder="Optional: Equipment serial/asset tag, bus route number, lab workstation number, or exact time of observation."
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-white border border-white/70 text-[#1E293B] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#DDA800] focus:border-[#DDA800]"
                  />
                </div>

                {/* Yellow #C49A00 Card: Optional Evidence Picture */}
                <div className="rounded-2xl bg-[linear-gradient(135deg,#C49A00_0%,#DDA800_100%)] border border-[#8A6C00]/40 p-4 sm:p-5 shadow-md">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <label className="block text-xs font-extrabold uppercase tracking-wide text-[#1E1600]">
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
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#2048B5]/25 bg-white text-xs font-semibold text-[#087A45] hover:bg-[#2048B5]/6 transition-colors cursor-pointer"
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
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#C9233A] text-xs font-semibold text-white hover:bg-[#B01E33] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Remove
                        </button>
                      </div>
                    )}
                  </div>

                  {raisePhotoErr && (
                    <div className="mb-2.5 p-3 rounded-xl bg-white border border-[#C9233A]/50 text-xs font-semibold text-[#9B182B] flex items-start gap-2 shadow-xs">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#C9233A]" />
                      <span>{raisePhotoErr}</span>
                    </div>
                  )}

                  {raisePhoto ? (
                    <div className="rounded-xl overflow-hidden border border-[#C49A00]/60 bg-white">
                      <img
                        src={raisePhoto.photoDataUrl}
                        alt="Selected complaint evidence preview"
                        className="w-full max-h-64 object-cover"
                      />
                      <div className="px-3.5 py-2 bg-white border-t border-[#D4E0F0] flex items-center justify-between gap-2 text-xs text-[#334155]">
                        <span className="truncate font-medium">{raisePhoto.fileName}</span>
                        <span className="text-[#065E35] font-semibold shrink-0">Ready to attach</span>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={raisePhotoBusy}
                      onClick={() => raisePhotoInputRef.current?.click()}
                      className="w-full p-5 rounded-xl border border-dashed border-[#6E5500]/55 hover:border-[#2048B5] bg-white hover:bg-[#FBF1C4]/45 transition-all flex flex-col items-center justify-center gap-2 text-center cursor-pointer disabled:opacity-60 shadow-xs"
                    >
                      <span className="w-11 h-11 rounded-xl bg-[#DDA800]/40 border border-[#C49A00]/60 text-[#2B2000] flex items-center justify-center">
                        {raisePhotoBusy ? (
                          <RefreshCw className="w-5 h-5 animate-spin" />
                        ) : (
                          <ImageIcon className="w-5 h-5" />
                        )}
                      </span>
                      <span className="text-sm font-bold text-[#1E293B]">
                        {raisePhotoBusy ? 'Compressing photo...' : 'Upload Evidence Picture'}
                      </span>
                      <span className="text-[11px] font-medium text-[#334155]">
                        Photos are resized automatically · Camera/GPS details removed · Avoid including your face or ID card
                      </span>
                    </button>
                  )}

                  <div className="mt-3 p-3 rounded-xl bg-white/85 border border-[#C49A00]/45 flex items-start gap-2 text-xs text-[#1E293B]">
                    <Info className="w-4 h-4 text-[#167DA8] shrink-0 mt-0.5" />
                    <span>
                      Evidence photos are visible to assigned staff so they can inspect the issue quickly. You can also upload, change, or remove the photo anytime from Track Complaint while the ticket is open.
                    </span>
                  </div>
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-7 py-3 rounded-xl bg-[linear-gradient(135deg,#2048B5,#C85C16)] text-white text-sm font-bold hover:opacity-92 shadow-sm hover:shadow-md transition-all cursor-pointer disabled:opacity-60"
                  >
                    {submitting ? 'Generating Ticket...' : 'Submit Complaint'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('dashboard')}
                    className="px-5 py-3 rounded-xl border border-[#B8CCE6] bg-white text-sm font-semibold text-[#1E293B] hover:bg-[#D4E0F0] cursor-pointer"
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
              <h2 className="text-2xl font-extrabold text-[#2048B5]">My Complaints</h2>
              <p className="text-sm text-[#334155] mt-0.5 tabular-nums">
                {filteredComplaints.length} of {complaints.length} complaints shown
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('raise')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[linear-gradient(135deg,#2048B5,#C85C16)] text-white text-xs font-semibold hover:opacity-92 shadow-sm transition-colors cursor-pointer self-start"
            >
              <PlusCircle className="w-4 h-4" />
              Raise Complaint
            </button>
          </div>

          <div className="bg-white border border-[#167DA8]/25 rounded-2xl p-4 shadow-sm flex flex-col md:flex-row gap-3 md:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={listSearch}
                onChange={(e) => setListSearch(e.target.value)}
                placeholder="Search by ticket number, title, category, or location..."
                className="w-full pl-10 pr-3.5 py-2 text-sm rounded-xl border border-[#D4E0F0] focus:outline-none focus:ring-2 focus:ring-[#2048B5]/25 focus:border-[#2048B5]"
              />
            </div>

            <div className="flex flex-wrap gap-1.5 bg-[#167DA8]/10 p-1 rounded-xl">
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
                      ? tab.id === 'pending'
                        ? 'bg-[#DDA800] text-[#2B2000] shadow-xs'
                        : tab.id === 'in_process'
                          ? 'bg-[#C85C16] text-[#2B2000] shadow-xs'
                          : tab.id === 'solved'
                            ? 'bg-[#087A45] text-[#2B2000] shadow-xs'
                            : 'bg-[#2048B5] text-white shadow-xs'
                      : 'text-[#1E293B] hover:text-[#2048B5]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#167DA8]/25 rounded-2xl shadow-sm overflow-hidden">
            {filteredComplaints.length === 0 ? (
              <div className="p-12 text-center">
                <p className="text-sm font-bold text-[#1E293B]">No matching complaints found</p>
                <p className="text-xs text-[#475569] mt-1">
                  Try clearing your search filter or submit a new campus complaint.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#D4E0F0]/85 bg-[#EBF1F9] text-xs font-semibold text-[#334155]">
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
                      <tr key={c.complaintId} className="hover:bg-[#167DA8]/6 transition-colors">
                        <td className="py-3.5 px-4 font-mono text-xs font-bold text-[#087A45] whitespace-nowrap">
                          {c.ticketNumber}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-[#1E293B]">{c.title}</td>
                        <td className="py-3.5 px-4 text-xs text-[#334155] whitespace-nowrap">
                          {c.category}
                        </td>
                        <td className="py-3.5 px-4 text-xs font-mono tabular-nums text-[#475569] whitespace-nowrap">
                          {formatShortDate(c.createdAt)}
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusBadge status={c.status} />
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => openTicketTracking(c.complaintId)}
                            className="px-3.5 py-1.5 rounded-lg bg-[#2048B5]/90 text-white text-xs font-semibold hover:bg-[#087A45] shadow-xs transition-colors cursor-pointer whitespace-nowrap"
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
            <h2 className="text-2xl font-extrabold text-[#2048B5]">Track Complaint</h2>
            <p className="text-sm text-[#334155] mt-0.5">
              Live vertical workflow timeline displaying only actual recorded stages for your complaint.
            </p>
          </div>

          <div className="bg-white border border-[#167DA8]/25 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={trackSearch}
                onChange={(e) => setTrackSearch(e.target.value)}
                placeholder="Enter ticket number..."
                className="w-full pl-10 pr-3.5 py-2.5 text-sm font-mono rounded-xl border border-[#D4E0F0] focus:outline-none focus:ring-2 focus:ring-[#2048B5]/25 focus:border-[#2048B5]"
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
              className="px-3.5 py-2.5 text-sm rounded-xl border border-[#D4E0F0] bg-white sm:w-72 focus:outline-none focus:ring-2 focus:ring-[#2048B5]/25 focus:border-[#2048B5]"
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
            <div className="bg-white border border-[#167DA8]/25 rounded-2xl p-12 text-center shadow-sm">
              <div className="w-12 h-12 rounded-2xl bg-[#167DA8]/15 text-[#2048B5] flex items-center justify-center mx-auto mb-3">
                <Route className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-[#1E293B]">No complaint selected</p>
              <p className="text-xs text-[#475569] mt-1">
                Submit a complaint first to track its step-by-step resolution history here.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Prominent Latest Update & Live Status Overview Card */}
              <div className="bg-white border border-[#2048B5]/20 rounded-2xl overflow-hidden shadow-sm">
                <div className="h-1 w-full bg-[linear-gradient(to_right,#2048B5,#167DA8,#2048B5)]" />
                <div className="p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-sm font-bold text-[#087A45]">
                      {activeTrackedComplaint.ticketNumber}
                    </p>
                    <h3 className="text-xl font-extrabold text-[#1E293B] mt-0.5">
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
                      <div className="rounded-xl bg-[#167DA8]/10 border border-[#167DA8]/30 p-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#9A430D]">
                          Assigned Level
                        </p>
                        <p className="text-sm font-extrabold text-[#1E293B] mt-1">
                          {assignedLevelLabel(activeTrackedComplaint)}
                        </p>
                      </div>

                      <div className="rounded-xl bg-[#EBF1F9] border border-[#D4E0F0]/85 p-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#334155]">
                          HOD Acknowledgement
                        </p>
                        <p
                          className={`text-sm font-extrabold mt-1 ${
                            hodAcked ? 'text-[#065E35]' : 'text-[#9A430D]'
                          }`}
                        >
                          {hodAcked ? 'Acknowledged' : 'Pending Review'}
                        </p>
                        {hodAckAt && (
                          <p className="text-[10px] font-mono text-[#475569] mt-0.5">
                            {formatShortDate(hodAckAt)}
                          </p>
                        )}
                      </div>

                      <div className="rounded-xl bg-[#2048B5]/7 border border-[#2048B5]/22 p-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#9A430D]">
                          Workflow Routing
                        </p>
                        <p className="text-sm font-extrabold mt-1 text-[#1E293B]">
                          {activeTrackedComplaint.forwardedToManagement
                            ? 'At Management'
                            : fwdPrincipal
                              ? 'Forwarded to Principal'
                              : 'At Branch HOD/Coordinator'}
                        </p>
                      </div>

                      <div className="rounded-xl bg-[#EBF1F9] border border-[#D4E0F0]/85 p-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#334155]">
                          Submitted On
                        </p>
                        <p className="text-xs font-mono font-bold text-[#1E293B] mt-1.5">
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
                  <div className="rounded-xl bg-[linear-gradient(135deg,#2048B5,#2048B5_58%,#167DA8)] border border-[#167DA8]/40 p-4 text-white">
                    <p className="text-xs font-bold uppercase tracking-wide text-[#F2C94C]">
                      Latest Update / Remarks
                    </p>
                    <p className="text-sm font-medium text-white/95 mt-1 leading-relaxed">
                      {activeTrackedComplaint.resolutionDetails ||
                        activeTrackedComplaint.latestRemarks ||
                        activeTimeline[activeTimeline.length - 1]?.note}
                    </p>
                  </div>
                )}
                </div>
              </div>

              {confirmErr && (
                <div className="p-3.5 rounded-xl bg-[#C9233A]/10 border border-[#C9233A]/30 text-xs text-[#9B182B] font-semibold flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#C9233A]" />
                  <span>{confirmErr}</span>
                </div>
              )}
              {confirmMsg && (
                <div className="p-3.5 rounded-xl bg-[#087A45]/12 border border-[#087A45]/35 text-xs text-[#065E35] font-semibold flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#087A45]" />
                  <span>{confirmMsg}</span>
                </div>
              )}

              {/* Student Resolution Confirmation Section */}
              {isAwaitingStudentConfirmation(activeTrackedComplaint) && (
                <div className="bg-white border-2 border-[#087A45] rounded-2xl p-6 shadow-sm space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#087A45] text-[#2B2000] flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-[#065E35]">
                        Student Resolution Confirmation
                      </p>
                      <h3 className="text-lg font-extrabold text-[#1E293B] mt-0.5">
                        Has your complaint been resolved successfully?
                      </h3>
                      <p className="text-xs text-[#334155] mt-1">
                        If the issue persists, selecting unresolved will reopen this exact same ticket ({activeTrackedComplaint.ticketNumber}) and preserve all existing resolution history.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <button
                      type="button"
                      disabled={confirmBusy}
                      onClick={() => void handleConfirmResolved(activeTrackedComplaint)}
                      className="w-full sm:w-auto px-5 py-3 rounded-xl bg-[#087A45] text-[#2B2000] text-sm font-bold hover:bg-[#2048B5] shadow-xs transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {confirmBusy ? 'Recording...' : 'Complaint successfully resolved.'}
                    </button>

                    <div className="pt-3 border-t border-[#D4E0F0]/85 space-y-2.5">
                      <label className="block text-xs font-semibold text-[#1E293B]">
                        Optional note if still unresolved (same Ticket ID will be reopened)
                      </label>
                      <textarea
                        rows={2}
                        maxLength={BLUEPRINT_LIMITS.reopenNote.max}
                        value={reopenNote}
                        onChange={(e) => setReopenNote(e.target.value)}
                        placeholder="Describe what is still unresolved so the responsible HOD/authority can review again..."
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#D4E0F0] focus:outline-none focus:ring-2 focus:ring-[#C85C16]/30 focus:border-[#C85C16]"
                      />
                      <button
                        type="button"
                        disabled={confirmBusy}
                        onClick={() => void handleReopenComplaint(activeTrackedComplaint)}
                        className="w-full sm:w-auto px-5 py-3 rounded-xl bg-[#C85C16] text-[#2B2000] text-sm font-bold hover:bg-[#167DA8] shadow-xs transition-colors cursor-pointer disabled:opacity-60"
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
                <div className="bg-[#087A45]/12 border border-[#087A45]/40 rounded-2xl p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="w-5 h-5 text-[#065E35] shrink-0" />
                    <div>
                      <p className="text-sm font-bold text-[#18378E]">
                        Student Confirmed Resolution
                      </p>
                      <p className="text-xs text-[#065E35]">
                        Confirmed on {formatTimestamp(activeTrackedComplaint.studentConfirmedAt)}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status="Student Confirmed" />
                </div>
              )}

              {Number(activeTrackedComplaint.reopenCount || 0) > 0 &&
                !isStudentConfirmedStatus(activeTrackedComplaint.status) && (
                  <div className="bg-[#DDA800]/22 border border-[#D4E0F0]/75 rounded-2xl p-4 text-xs text-[#18378E]">
                    <p className="font-bold">
                      Reopened by Student ({activeTrackedComplaint.reopenCount}x) — Same Ticket ID Preserved
                    </p>
                    {activeTrackedComplaint.studentReopenNote && (
                      <p className="mt-1">Note: {activeTrackedComplaint.studentReopenNote}</p>
                    )}
                  </div>
                )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-5 bg-white border border-[#D4E0F0]/85 rounded-2xl p-6 shadow-sm space-y-4">
                  <div className="text-xs text-[#475569] flex flex-wrap gap-2">
                    <span className="font-semibold text-[#1E293B]">
                      {activeTrackedComplaint.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{activeTrackedComplaint.location}</span>
                  </div>

                  <div className="pt-3 border-t border-[#D4E0F0]">
                    <p className="text-xs font-semibold text-[#475569] mb-1">Complaint Description</p>
                    <p className="text-sm text-[#1E293B] leading-relaxed whitespace-pre-wrap">
                      {activeTrackedComplaint.description}
                    </p>
                  </div>

                  {activeTrackedComplaint.evidenceNotes && (
                    <div className="pt-3 border-t border-[#D4E0F0]">
                      <p className="text-xs font-semibold text-[#475569] mb-1">Evidence Notes</p>
                      <p className="text-sm text-[#1E293B] leading-relaxed">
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
                    <div className="p-4 rounded-xl bg-[#2048B5]/8 border border-[#2048B5]/25 space-y-2">
                      <p className="text-xs font-bold text-[#9A430D]">
                        Forwarding &amp; Review Summary
                      </p>
                      {(activeTrackedComplaint.forwardedToPrincipal ??
                        activeTrackedComplaint.forwardedToAdmin2) && (
                        <p className="text-xs text-[#1E293B] leading-relaxed">
                          <strong>Branch HOD/Coordinator → Principal:</strong>{' '}
                          {activeTrackedComplaint.principalForwardReason ||
                            activeTrackedComplaint.forwardingReason ||
                            activeTrackedComplaint.forwardingNote}
                        </p>
                      )}
                      {activeTrackedComplaint.principalReplyToHod && (
                        <p className="text-xs text-[#1E293B] leading-relaxed">
                          <strong>Principal Instructions to HOD:</strong>{' '}
                          {activeTrackedComplaint.principalReplyToHod}
                        </p>
                      )}
                      {activeTrackedComplaint.forwardedToManagement && (
                        <p className="text-xs text-[#1E293B] leading-relaxed">
                          <strong>Principal → Management:</strong>{' '}
                          {activeTrackedComplaint.managementForwardReason ||
                            activeTrackedComplaint.managementForwardRemarks}
                        </p>
                      )}
                      {activeTrackedComplaint.managementReplyToPrincipal && (
                        <p className="text-xs text-[#1E293B] leading-relaxed">
                          <strong>Management Response:</strong>{' '}
                          {activeTrackedComplaint.managementReplyToPrincipal}
                        </p>
                      )}
                    </div>
                  )}

                  {activeTrackedComplaint.resolutionDetails && (
                    <div className="p-4 rounded-xl bg-[#087A45]/12 border border-[#087A45]/35 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-bold text-[#065E35]">Resolution Details</p>
                        {activeTrackedComplaint.resolvedByRole && (
                          <span className="text-[11px] font-semibold text-[#18378E] bg-[#087A45]/20 px-2 py-0.5 rounded-full">
                            Resolved by {roleLabel(activeTrackedComplaint.resolvedByRole)}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-[#1E293B] leading-relaxed">
                        {activeTrackedComplaint.resolutionDetails}
                      </p>
                      {activeTrackedComplaint.resolvedAt && (
                        <p className="text-[11px] font-mono text-[#065E35]">
                          Resolved on {formatTimestamp(activeTrackedComplaint.resolvedAt)}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-7 bg-white border border-[#167DA8]/25 rounded-2xl p-6 shadow-sm">
                  <h3 className="text-base font-bold text-[#2048B5] mb-1">
                    Complete Activity Timeline
                  </h3>
                  <p className="text-xs text-[#475569] mb-5">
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
            <h2 className="text-2xl font-extrabold text-[#2048B5]">My Student Profile</h2>
            <p className="text-sm text-[#334155] mt-0.5">
              Stored privately in Firestore. Accessible only by you and SJCET Management.
            </p>
          </div>

          <div className="bg-white border border-[#167DA8]/25 rounded-2xl overflow-hidden shadow-sm">
            <div className="h-1 w-full bg-[linear-gradient(to_right,#2048B5,#167DA8,#2048B5)]" />
            <div className="p-6 sm:p-8">
            <div className="mb-5 p-4 rounded-xl bg-[linear-gradient(135deg,#2048B5,#2048B5_58%,#167DA8)] text-white border border-[#167DA8]/40 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[#F2C94C] shrink-0 mt-0.5" />
              <div className="text-xs leading-relaxed">
                <p className="font-bold text-[#F2C94C]">Confidentiality Guarantee</p>
                <p className="text-white/92 mt-0.5">
                  Branch HODs/Coordinators and the Principal cannot access this profile, your profile picture, or link your name/roll number to your complaints. BrightMove never collects phone numbers.
                </p>
              </div>
            </div>

            {/* Student Profile Picture (Upload / Change / Remove) */}
            <div className="mb-6 pb-6 border-b border-[#D4E0F0]">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="relative shrink-0">
                  {profilePhotoUrl ? (
                    <img
                      src={profilePhotoUrl}
                      alt={profile?.fullName || 'Student profile picture'}
                      className="w-20 h-20 rounded-2xl object-cover border-2 border-[#167DA8]/60 shadow-sm"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-2xl bg-[linear-gradient(135deg,#2048B5,#167DA8)] text-[#F2C94C] flex items-center justify-center shadow-sm">
                      <UserCircle className="w-10 h-10" />
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-bold text-[#1E293B]">Student Profile Picture</h3>
                  <p className="text-xs text-[#475569] mt-0.5 leading-relaxed">
                    Visible only to you and college Management. Upload, change, or remove your photo anytime.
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
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[linear-gradient(135deg,#2048B5,#C85C16)] text-white text-xs font-semibold hover:opacity-92 shadow-xs transition-colors cursor-pointer disabled:opacity-60"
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
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#C9233A]/30 bg-[#C9233A]/8 text-[#9B182B] text-xs font-semibold hover:bg-[#C9233A] hover:text-white transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remove Picture
                      </button>
                    )}
                  </div>

                  {photoErr && (
                    <div className="mt-2.5 p-2.5 rounded-xl bg-[#C9233A]/10 border border-[#C9233A]/30 text-xs text-[#9B182B]">
                      {photoErr}
                    </div>
                  )}
                  {photoMsg && (
                    <div className="mt-2.5 p-2.5 rounded-xl bg-[#087A45]/12 border border-[#087A45]/35 text-xs text-[#065E35]">
                      {photoMsg}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {profileErr && (
              <div className="mb-4 p-3.5 rounded-xl bg-[#C9233A]/10 border border-[#C9233A]/30 text-xs text-[#9B182B]">
                {profileErr}
              </div>
            )}
            {profileMsg && (
              <div className="mb-4 p-3.5 rounded-xl bg-[#087A45]/12 border border-[#087A45]/35 text-xs text-[#065E35]">
                {profileMsg}
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                    Login Email (Verified · Read-Only)
                  </label>
                  <input
                    type="email"
                    disabled
                    value={profile?.email || user?.email || ''}
                    className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl border border-[#D4E0F0] bg-[#EBF1F9] text-[#475569]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                    College Email (<span className="font-mono">@sjcet.ac.in</span>)
                  </label>
                  <input
                    type="email"
                    required
                    value={editCollegeEmail}
                    onChange={(e) => setEditCollegeEmail(e.target.value)}
                    placeholder="25g31a3105@sjcet.ac.in"
                    className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl border border-[#D4E0F0] focus:outline-none focus:ring-2 focus:ring-[#2048B5]/25 focus:border-[#2048B5]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#1E293B] mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#D4E0F0] focus:outline-none focus:ring-2 focus:ring-[#2048B5]/25 focus:border-[#2048B5]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1E293B] mb-1">Roll Number</label>
                  <input
                    type="text"
                    required
                    value={editRoll}
                    onChange={(e) => setEditRoll(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl border border-[#D4E0F0] focus:outline-none focus:ring-2 focus:ring-[#2048B5]/25 focus:border-[#2048B5]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E293B] mb-1">Department</label>
                <select
                  value={editDept}
                  onChange={(e) => setEditDept(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#D4E0F0] bg-white focus:outline-none focus:ring-2 focus:ring-[#2048B5]/25 focus:border-[#2048B5]"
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
                  <label className="block text-xs font-semibold text-[#1E293B] mb-1">Academic Year</label>
                  <select
                    value={editYear}
                    onChange={(e) => setEditYear(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#D4E0F0] bg-white focus:outline-none focus:ring-2 focus:ring-[#2048B5]/25 focus:border-[#2048B5]"
                  >
                    {ACADEMIC_YEARS.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1E293B] mb-1">Section</label>
                  <select
                    value={editSec}
                    onChange={(e) => setEditSec(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#D4E0F0] bg-white focus:outline-none focus:ring-2 focus:ring-[#2048B5]/25 focus:border-[#2048B5]"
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
                className="px-5 py-2.5 rounded-xl bg-[linear-gradient(135deg,#2048B5,#C85C16)] text-white text-sm font-semibold hover:opacity-92 shadow-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                {savingProfile ? 'Saving Changes...' : 'Save Profile Changes'}
              </button>
            </form>
            </div>
          </div>

          <div className="bg-white border border-[#2048B5]/25 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#2048B5]/12 text-[#2048B5] border border-[#2048B5]/25 flex items-center justify-center shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#1E293B]">Password &amp; Account Security</h3>
                <p className="text-xs text-[#334155] mt-0.5 leading-relaxed">
                  {hasPasswordProvider
                    ? 'Update your BrightMove login password anytime using your current password or a reset email.'
                    : 'Signed in with Google. You can also set a direct BrightMove portal password anytime.'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setEmailModalOpen(true)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#167DA8]/40 text-[#0F5F82] text-xs font-semibold hover:bg-[#167DA8] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <Mail className="w-3.5 h-3.5" />
                Change Email
              </button>
              <button
                type="button"
                onClick={() => setPasswordModalOpen(true)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#2048B5]/40 text-[#2048B5] text-xs font-semibold hover:bg-[#2048B5] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <KeyRound className="w-3.5 h-3.5" />
                {hasPasswordProvider ? 'Change Password' : 'Set Portal Password'}
              </button>
            </div>
          </div>

          <div className="bg-white border border-[#087A45]/30 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#087A45]/14 text-[#065E35] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#1E293B]">
                  Privacy Policy &amp; Terms Acceptance Record
                </h3>
                <p className="text-xs text-[#334155] mt-0.5 leading-relaxed">
                  {profile?.privacyPolicyAccepted && profile?.termsAccepted ? (
                    <>
                      Accepted on{' '}
                      <span className="font-mono text-[#1E293B]">
                        {formatTimestamp(profile.policyAcceptedAt)}
                      </span>{' '}
                      · Version{' '}
                      <span className="font-mono text-[#1E293B]">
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
                className="px-3.5 py-2 rounded-xl border border-[#2048B5]/25 text-xs font-semibold text-[#087A45] hover:bg-[#2048B5]/6 transition-colors cursor-pointer whitespace-nowrap"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => openLegalPage('terms', 'Back to Student Portal')}
                className="px-3.5 py-2 rounded-xl border border-[#2048B5]/25 text-xs font-semibold text-[#2048B5] hover:bg-[#2048B5]/6 transition-colors cursor-pointer whitespace-nowrap"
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
            <h2 className="text-2xl font-extrabold text-[#2048B5]">Help & Support</h2>
            <p className="text-sm text-[#334155] mt-0.5">
              Guidance for Students of St. Johns College of Engineering &amp; Technology (Autonomous)
            </p>
          </div>

          <div className="bg-white border border-[#167DA8]/25 rounded-2xl shadow-sm overflow-hidden">
            <div className="h-1 w-full bg-[linear-gradient(to_right,#2048B5,#167DA8,#2048B5,#D4E0F0,#C85C16,#087A45)]" />
            <div className="divide-y divide-slate-100">
            {[
              {
                q: 'Who can see my personal details when I file a complaint?',
                a: 'Only authorized college Management can view your name, roll number, college email, department, academic year, and section. Branch HODs, the Others Coordinator, and the Principal never see your personal details.',
              },
              {
                q: 'How does the ticket number work?',
                a: 'Every submitted complaint receives a unique sequential ticket number so no two complaints share the same ID.',
              },
              {
                q: 'How are complaints routed and confirmed?',
                a: 'Each complaint goes directly to the concerned Branch HOD or Others Coordinator, who can resolve it or forward it to the Principal (and Management if needed). Once marked Solved, you can confirm the resolution or reopen the same ticket ID if it still needs attention.',
              },
              {
                q: 'Can students upload, change, and remove pictures?',
                a: 'Yes. You can upload, change, or remove your Profile Picture anytime in My Profile (visible only to you and Management), and add, update, or remove an Evidence Picture on open complaints. Photos are resized automatically on your device.',
              },
            ].map((faq) => (
              <div key={faq.q} className="p-6">
                <h3 className="text-sm font-bold text-[#2048B5]">{faq.q}</h3>
                <p className="text-sm text-[#334155] mt-1.5 leading-relaxed">{faq.a}</p>
              </div>
            ))}
            </div>
          </div>
        </div>
      )}

      <ChangePasswordModal open={passwordModalOpen} onClose={() => setPasswordModalOpen(false)} />
      <ChangeEmailModal open={emailModalOpen} onClose={() => setEmailModalOpen(false)} />
    </DashboardShell>
  );
};
