import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutDashboard,
  Inbox,
  FolderOpen,
  Clock,
  RefreshCw,
  CheckCircle2,
  Send,
  Bell,
  History,
  Search,
  ShieldCheck,
  AlertCircle,
  ArrowLeft,
  FolderKanban,
  MessageSquare,
} from 'lucide-react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../firebase/config';
import { useAuth } from '../../context/AuthContext';
import {
  BLUEPRINT_LIMITS,
  ComplaintHistoryItem,
  ComplaintRecord,
  HOD_ROLE_META,
  HodRoleType,
  NotificationRecord,
  formatShortDate,
  formatTimestamp,
  isAwaitingStudentConfirmation,
  isPendingStatus,
  isResolvedStatus,
  isStudentConfirmedStatus,
  isTerminalStatus,
  tsToMillis,
} from '../../types/sjnex';
import {
  acknowledgeComplaintByHod,
  forwardComplaintToPrincipal,
  markAllNotificationsRead,
  recordHodViewed,
  resolveComplaintDirectly,
  toggleNotificationRead,
  updateComplaintStatus,
} from '../../services/complaintService';
import {
  DashboardShell,
  NotificationsView,
  SidebarNavItem,
  StatusBadge,
  WorkflowTimeline,
} from '../common/BrandAssets';
import { ComplaintPhotoCard } from '../common/ComplaintPhotoCard';

type HodTab =
  | 'dashboard'
  | 'new'
  | 'all'
  | 'pending'
  | 'in-process'
  | 'solved'
  | 'forwarded'
  | 'notifications'
  | 'history';

interface HodDashboardProps {
  hodRole: HodRoleType;
}

export const HodDashboard: React.FC<HodDashboardProps> = ({ hodRole }) => {
  const { profile, logout } = useAuth();
  const meta = HOD_ROLE_META[hodRole];

  const [activeTab, setActiveTab] = useState<HodTab>('dashboard');
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [selectedComplaintId, setSelectedComplaintId] = useState<string | null>(null);
  const [selectedTimeline, setSelectedTimeline] = useState<ComplaintHistoryItem[]>([]);
  const [loadingTimeline, setLoadingTimeline] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [ackRemarks, setAckRemarks] = useState('');
  const [statusChoice, setStatusChoice] = useState<'Pending' | 'In Process'>('In Process');
  const [statusRemarks, setStatusRemarks] = useState('');
  const [resolutionText, setResolutionText] = useState('');
  const [forwardReason, setForwardReason] = useState('');
  const [forwardNote, setForwardNote] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Privacy-safe & category-isolated real-time subscription (single equality filter for Spark plan)
  useEffect(() => {
    const complaintsQ = query(
      collection(db, 'complaints'),
      where('category', '==', meta.category),
      limit(250)
    );
    const unsubComplaints = onSnapshot(
      complaintsQ,
      (snap) => {
        const rows = snap.docs
          .map((d) => d.data() as ComplaintRecord)
          .filter((c) => !c.isRemoved)
          .sort((a, b) => tsToMillis(b.createdAt) - tsToMillis(a.createdAt));
        setComplaints(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'complaints')
    );

    const notifQ = query(
      collection(db, 'notifications'),
      where('targetRole', '==', hodRole),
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
      unsubNotifs();
    };
  }, [hodRole, meta.category]);

  useEffect(() => {
    if (!selectedComplaintId) {
      setSelectedTimeline([]);
      return;
    }
    setLoadingTimeline(true);
    const histQ = query(
      collection(db, 'complaintHistory'),
      where('complaintId', '==', selectedComplaintId),
      limit(60)
    );
    const unsub = onSnapshot(
      histQ,
      (snap) => {
        const rows = snap.docs
          .map((d) => d.data() as ComplaintHistoryItem)
          .filter((h) => h.stage !== 'Removed')
          .sort((a, b) => tsToMillis(a.createdAt) - tsToMillis(b.createdAt));
        setSelectedTimeline(rows);
        setLoadingTimeline(false);
      },
      (err) => {
        setLoadingTimeline(false);
        console.warn('Unable to load complaint timeline:', err);
        setActionError(
          'Unable to load workflow timeline. Please ensure your session is active and retry.'
        );
      }
    );
    return unsub;
  }, [selectedComplaintId]);

  const counts = useMemo(() => {
    const total = complaints.length;
    const newCount = complaints.filter(
      (c) =>
        !isTerminalStatus(c.status) &&
        !isAwaitingStudentConfirmation(c) &&
        (!c.hodAcknowledged || c.status === 'Reopened / Pending')
    ).length;
    const pending = complaints.filter((c) => isPendingStatus(c.status)).length;
    const inProcess = complaints.filter((c) => c.status === 'In Process').length;
    const solved = complaints.filter((c) => isResolvedStatus(c.status)).length;
    const forwarded = complaints.filter((c) => c.forwardedToPrincipal === true).length;
    return { total, newCount, pending, inProcess, solved, forwarded };
  }, [complaints]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const selectedComplaint = useMemo(
    () => complaints.find((c) => c.complaintId === selectedComplaintId) ?? null,
    [complaints, selectedComplaintId]
  );

  const recordedViewIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (
      selectedComplaint &&
      selectedComplaint.hodViewed !== true &&
      !isTerminalStatus(selectedComplaint.status) &&
      !recordedViewIdsRef.current.has(selectedComplaint.complaintId)
    ) {
      recordedViewIdsRef.current.add(selectedComplaint.complaintId);
      void recordHodViewed(selectedComplaint, hodRole).catch((err) => {
        console.warn('Unable to record HOD view timestamp:', err);
      });
    }
  }, [selectedComplaint, hodRole]);

  const openComplaintDetail = (complaintId: string) => {
    setSelectedComplaintId(complaintId);
    setAckRemarks('');
    setStatusChoice('In Process');
    setStatusRemarks('');
    setResolutionText('');
    setForwardReason('');
    setForwardNote('');
    setActionError(null);
    setActionSuccess(null);
  };

  const getFilteredList = (tab: HodTab): ComplaintRecord[] => {
    let base = complaints;
    if (tab === 'new') {
      base = complaints.filter(
        (c) =>
          !isTerminalStatus(c.status) &&
          !isAwaitingStudentConfirmation(c) &&
          (!c.hodAcknowledged || c.status === 'Reopened / Pending')
      );
    } else if (tab === 'pending') {
      base = complaints.filter((c) => isPendingStatus(c.status));
    } else if (tab === 'in-process') {
      base = complaints.filter((c) => c.status === 'In Process');
    } else if (tab === 'solved') {
      base = complaints.filter((c) => isResolvedStatus(c.status));
    } else if (tab === 'forwarded') {
      base = complaints.filter((c) => c.forwardedToPrincipal === true);
    }

    if (!searchQuery.trim()) return base;
    const q = searchQuery.toLowerCase();
    return base.filter(
      (c) =>
        c.ticketNumber.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.location.toLowerCase().includes(q)
    );
  };

  const handleAcknowledge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedComplaint) return;
    setActionBusy(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      await acknowledgeComplaintByHod(selectedComplaint, hodRole, ackRemarks);
      setAckRemarks('');
      setActionSuccess(
        `Complaint acknowledged by ${meta.label}. Notification sent to Student.`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to acknowledge complaint.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleStatusUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedComplaint) return;
    setActionBusy(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      await updateComplaintStatus(selectedComplaint, hodRole, statusChoice, statusRemarks);
      setStatusRemarks('');
      setActionSuccess(
        `Complaint status updated to ${statusChoice}. Notification sent to Student.`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update status.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleMarkSolved = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedComplaint) return;
    setActionBusy(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      await resolveComplaintDirectly(selectedComplaint, hodRole, resolutionText);
      setResolutionText('');
      setActionSuccess(
        'Complaint marked as Solved. The student has been notified to confirm resolution or request reopening.'
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to mark complaint Solved.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleForwardToPrincipal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedComplaint) return;
    setActionBusy(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      await forwardComplaintToPrincipal(
        selectedComplaint,
        hodRole,
        forwardReason,
        forwardNote
      );
      setForwardReason('');
      setForwardNote('');
      setActionSuccess(
        'Complaint forwarded to the Principal with your mandatory reason. Notifications dispatched.'
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to forward complaint.');
    } finally {
      setActionBusy(false);
    }
  };

  const navItems: SidebarNavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    {
      id: 'new',
      label: 'Action Required',
      icon: <Inbox className="w-4 h-4" />,
      badgeCount: counts.newCount,
    },
    { id: 'all', label: `${meta.category} Complaints`, icon: <FolderOpen className="w-4 h-4" /> },
    { id: 'pending', label: 'Pending / Reopened', icon: <Clock className="w-4 h-4" /> },
    { id: 'in-process', label: 'In Process', icon: <RefreshCw className="w-4 h-4" /> },
    { id: 'solved', label: 'Solved & Confirmed', icon: <CheckCircle2 className="w-4 h-4" /> },
    { id: 'forwarded', label: 'Forwarded to Principal', icon: <Send className="w-4 h-4" /> },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: <Bell className="w-4 h-4" />,
      badgeCount: unreadCount,
    },
    { id: 'history', label: 'Branch History', icon: <History className="w-4 h-4" /> },
  ];

  const renderTable = (rows: ComplaintRecord[], emptyMessage: string) => (
    <div className="bg-white border border-slate-200/80 rounded-2xl shadow-sm overflow-hidden">
      {rows.length === 0 ? (
        <div className="p-12 text-center">
          <div className="w-12 h-12 rounded-2xl bg-teal-50 text-[#0F766E] flex items-center justify-center mx-auto mb-3">
            <Inbox className="w-6 h-6" />
          </div>
          <p className="text-sm font-bold text-[#172554]">{emptyMessage}</p>
          <p className="text-xs text-slate-500 mt-1">
            Only {meta.category} category complaints are shown in this branch portal.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 bg-[#F1F5F9]/80 text-xs font-semibold text-slate-500">
                <th className="py-3.5 px-4">Ticket Number</th>
                <th className="py-3.5 px-4">Complaint Title</th>
                <th className="py-3.5 px-4">Location</th>
                <th className="py-3.5 px-4">Submitted Date</th>
                <th className="py-3.5 px-4">Current Status</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {rows.map((c) => (
                <tr key={c.complaintId} className="hover:bg-teal-50/40 transition-colors">
                  <td className="py-3.5 px-4 font-mono text-xs font-bold text-[#0F766E] whitespace-nowrap">
                    {c.ticketNumber}
                  </td>
                  <td className="py-3.5 px-4 font-semibold text-[#172554] max-w-xs truncate">
                    {c.title}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-700 max-w-[180px] truncate">
                    {c.location}
                  </td>
                  <td className="py-3.5 px-4 text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                    {formatShortDate(c.createdAt)}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge status={c.status} />
                      {c.status === 'Reopened / Pending' ? (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                          Reopened #{c.reopenCount || 1}
                        </span>
                      ) : c.forwardedToPrincipal ? (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-50 text-[#7C3AED] border border-purple-200">
                          Principal Notified
                        </span>
                      ) : c.hodAcknowledged ? (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Acknowledged
                        </span>
                      ) : !isTerminalStatus(c.status) ? (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                          Needs Ack
                        </span>
                      ) : null}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => openComplaintDetail(c.complaintId)}
                      className="px-3.5 py-1.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#172554] shadow-xs transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Inspect &amp; Act
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  const renderDetailView = (c: ComplaintRecord) => {
    const isTerminal = isTerminalStatus(c.status);
    const awaitingConfirm = isAwaitingStudentConfirmation(c);
    const isWithPrincipalOrMgmt =
      c.forwardedToPrincipal === true &&
      (c.currentHandlerRole === 'principal' || c.currentHandlerRole === 'management') &&
      c.status !== 'Reopened / Pending';
    const canHodAct = !isTerminal && !awaitingConfirm && !isWithPrincipalOrMgmt;
    const isReopened =
      c.status === 'Reopened / Pending' || c.studentConfirmationStatus === 'Reopened';

    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => setSelectedComplaintId(null)}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F766E] hover:text-[#172554] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to {meta.category} Complaints
        </button>

        <div className="bg-gradient-to-r from-[#172554] to-[#0F766E] text-white rounded-2xl p-4 shadow-sm flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-white/10 text-[#FEF3C7] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <p className="text-xs text-teal-50 leading-relaxed">
            <strong className="text-[#FEF3C7]">Privacy-Enforced {meta.label} View:</strong> Student personal identity (name, roll number, email) is strictly isolated by Firestore Security Rules and never exposed in this console.
          </p>
        </div>

        {actionError && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}
        {actionSuccess && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{actionSuccess}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-sm font-bold text-[#0F766E]">{c.ticketNumber}</p>
                  <h2 className="text-xl font-extrabold text-[#172554] mt-1">{c.title}</h2>
                </div>
                <StatusBadge status={c.status} />
              </div>

              <div className="flex flex-wrap gap-3 text-xs text-slate-500">
                <span>
                  Category: <strong className="text-[#172554]">{c.category}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Location: <strong className="text-[#172554]">{c.location}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{formatTimestamp(c.createdAt)}</span>
              </div>

              {isReopened && (
                <div className="p-4 rounded-xl bg-amber-50 border-2 border-amber-300 space-y-1">
                  <p className="text-xs font-extrabold text-amber-900">
                    Reopened by Student (Attempt #{c.reopenCount || 1})
                  </p>
                  <p className="text-xs text-amber-900/90 leading-relaxed">
                    Student reported: &ldquo;{c.studentReopenNote || 'Complaint still not yet resolved. Please look into it.'}&rdquo;
                  </p>
                  <p className="text-[11px] text-amber-800 font-medium">
                    Same Ticket ID {c.ticketNumber} remains active until resolved and confirmed by the student.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/80 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                    HOD Viewed
                  </p>
                  <p className="text-xs font-bold text-[#172554] mt-1">
                    {c.hodViewed ? `Yes · ${formatShortDate(c.hodViewedAt)}` : 'Recording View...'}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/80 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                    Acknowledgement
                  </p>
                  <p
                    className={`text-xs font-bold mt-1 ${
                      c.hodAcknowledged ? 'text-emerald-700' : 'text-orange-600'
                    }`}
                  >
                    {c.hodAcknowledged
                      ? `Acknowledged · ${formatShortDate(c.hodAcknowledgedAt)}`
                      : 'Pending Acknowledgement'}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/80 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                    Principal Escalation
                  </p>
                  <p
                    className={`text-xs font-bold mt-1 ${
                      c.forwardedToPrincipal ? 'text-[#7C3AED]' : 'text-slate-700'
                    }`}
                  >
                    {c.forwardedToPrincipal ? 'Forwarded to Principal' : 'Branch Level Review'}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100">
                <h3 className="text-xs font-semibold text-slate-500 mb-1.5">
                  Full Complaint Description
                </h3>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                  {c.description}
                </p>
              </div>

              {c.evidenceNotes && (
                <div className="pt-3 border-t border-slate-100">
                  <h3 className="text-xs font-semibold text-slate-500 mb-1.5">Evidence Notes</h3>
                  <p className="text-sm text-slate-700 leading-relaxed">{c.evidenceNotes}</p>
                </div>
              )}

              <ComplaintPhotoCard complaintId={c.complaintId} />

              {c.principalReplyToHod && (
                <div className="p-4 rounded-xl bg-purple-50 border border-purple-200 space-y-1">
                  <p className="text-xs font-bold text-[#5B21B6] flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5" />
                    Principal Reply &amp; Instructions
                  </p>
                  <p className="text-sm text-slate-700 leading-relaxed">{c.principalReplyToHod}</p>
                </div>
              )}

              {c.managementReplyToPrincipal && (
                <div className="p-4 rounded-xl bg-[#FEF3C7]/70 border border-amber-300/70 space-y-1">
                  <p className="text-xs font-bold text-[#172554]">
                    Management Response ({c.approvalStatus})
                  </p>
                  <p className="text-sm text-slate-700">{c.managementReplyToPrincipal}</p>
                </div>
              )}

              {c.resolutionDetails && (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1">
                  <p className="text-xs font-bold text-emerald-700">Recorded Resolution</p>
                  <p className="text-sm text-slate-700">{c.resolutionDetails}</p>
                  {isStudentConfirmedStatus(c.status) && c.studentConfirmedAt && (
                    <p className="text-[11px] font-mono text-emerald-800 pt-1">
                      Student confirmed on {formatTimestamp(c.studentConfirmedAt)}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm">
              <h3 className="text-base font-bold text-[#172554] mb-4">Workflow Timeline</h3>
              <WorkflowTimeline events={selectedTimeline} loading={loadingTimeline} />
            </div>
          </div>

          <div className="lg:col-span-5 space-y-5">
            {isTerminal ? (
              <div className="bg-white border border-emerald-200 rounded-2xl p-6 shadow-sm space-y-1.5">
                <h3 className="text-base font-bold text-emerald-800">
                  {isStudentConfirmedStatus(c.status)
                    ? 'Closed — Confirmed by Student'
                    : 'Ticket Closed'}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {isStudentConfirmedStatus(c.status)
                    ? 'The student selected "Complaint successfully resolved." The complete resolution history is preserved.'
                    : `This complaint has reached status "${c.status}" and is closed.`}
                </p>
              </div>
            ) : awaitingConfirm ? (
              <div className="bg-teal-50 border-2 border-teal-200 rounded-2xl p-6 shadow-sm space-y-2">
                <h3 className="text-base font-bold text-[#0F766E]">
                  Marked Solved — Awaiting Student Confirmation
                </h3>
                <p className="text-sm text-slate-700 leading-relaxed">
                  The student has been asked whether the issue was resolved successfully. If they report it unresolved, this same ticket will reopen automatically into your queue.
                </p>
              </div>
            ) : !canHodAct ? (
              <div className="bg-white border-2 border-purple-200 rounded-2xl p-6 shadow-sm space-y-2">
                <h3 className="text-base font-bold text-[#172554]">
                  Forwarded to Principal for Review
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Reason recorded: &ldquo;{c.principalForwardReason}&rdquo;. When the Principal sends instructions back to {meta.label}, your action controls will re-enable here.
                </p>
              </div>
            ) : (
              <>
                {(!c.hodAcknowledged || isReopened) && (
                  <div className="bg-gradient-to-br from-teal-50/80 to-white border-2 border-[#0F766E]/40 rounded-2xl p-6 shadow-sm space-y-3">
                    <div>
                      <h3 className="text-base font-bold text-[#172554]">
                        Step 1: Acknowledge Complaint
                      </h3>
                      <p className="text-xs text-slate-600 mt-1">
                        Confirm review of this {meta.category} issue and notify the student.
                      </p>
                    </div>
                    <form onSubmit={handleAcknowledge} className="space-y-3">
                      <input
                        type="text"
                        value={ackRemarks}
                        onChange={(e) => setAckRemarks(e.target.value)}
                        placeholder="Optional acknowledgement remarks (e.g., Inspected lab / classroom)"
                        className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-white border border-teal-200 focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
                      />
                      <button
                        type="submit"
                        disabled={actionBusy}
                        className="w-full py-2.5 px-4 rounded-xl bg-[#0F766E] text-white text-sm font-bold hover:bg-[#115E59] shadow-sm transition-colors cursor-pointer disabled:opacity-60"
                      >
                        {actionBusy ? 'Acknowledging...' : 'Acknowledge Complaint'}
                      </button>
                    </form>
                  </div>
                )}

                <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm space-y-3">
                  <div>
                    <h3 className="text-base font-bold text-[#172554]">Update Status &amp; Remarks</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Set status to Pending or In Process with remarks and notify the student.
                    </p>
                  </div>
                  <form onSubmit={handleStatusUpdate} className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      {(['Pending', 'In Process'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setStatusChoice(st)}
                          className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                            statusChoice === st
                              ? st === 'In Process'
                                ? 'bg-[#2563EB] text-white border-[#2563EB]'
                                : 'bg-orange-600 text-white border-orange-600'
                              : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      required
                      value={statusRemarks}
                      onChange={(e) => setStatusRemarks(e.target.value)}
                      placeholder="Enter remarks explaining current progress..."
                      className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                    />
                    <button
                      type="submit"
                      disabled={actionBusy}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#1D4ED8] shadow-xs transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {actionBusy ? 'Updating...' : `Save Status as ${statusChoice}`}
                    </button>
                  </form>
                </div>

                <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm space-y-3">
                  <div>
                    <h3 className="text-base font-bold text-[#172554]">Mark as Solved</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Records your resolution details and prompts the student to confirm resolution.
                    </p>
                  </div>
                  <form onSubmit={handleMarkSolved} className="space-y-3">
                    <textarea
                      required
                      rows={3}
                      minLength={BLUEPRINT_LIMITS.resolutionDetails.min}
                      maxLength={BLUEPRINT_LIMITS.resolutionDetails.max}
                      value={resolutionText}
                      onChange={(e) => setResolutionText(e.target.value)}
                      placeholder="Describe the action taken to resolve this complaint (min 10 chars)..."
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                    />
                    <button
                      type="submit"
                      disabled={actionBusy}
                      className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 shadow-sm transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {actionBusy ? 'Saving...' : 'Mark as Solved'}
                    </button>
                  </form>
                </div>

                <div className="bg-white border border-purple-200/90 rounded-2xl p-6 shadow-sm space-y-3">
                  <div>
                    <h3 className="text-base font-bold text-[#172554]">Forward to Principal</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Escalate this issue to the Principal with a mandatory institutional reason.
                    </p>
                  </div>
                  <form onSubmit={handleForwardToPrincipal} className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#172554] mb-1">
                        Mandatory Forwarding Reason <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        minLength={BLUEPRINT_LIMITS.forwardingReason.min}
                        maxLength={BLUEPRINT_LIMITS.forwardingReason.max}
                        value={forwardReason}
                        onChange={(e) => setForwardReason(e.target.value)}
                        placeholder="e.g., Requires cross-department sanction / Principal approval"
                        className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30 focus:border-[#7C3AED]"
                      />
                    </div>
                    <textarea
                      rows={2}
                      maxLength={BLUEPRINT_LIMITS.forwardingNote.max}
                      value={forwardNote}
                      onChange={(e) => setForwardNote(e.target.value)}
                      placeholder="Optional additional context or preliminary inspection findings..."
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30 focus:border-[#7C3AED]"
                    />
                    <button
                      type="submit"
                      disabled={actionBusy}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#7C3AED] text-white text-sm font-semibold hover:bg-[#6D28D9] shadow-sm transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {actionBusy ? 'Forwarding...' : 'Forward to Principal'}
                    </button>
                  </form>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <DashboardShell
      role={hodRole}
      portalTitle={`${meta.label} Portal`}
      welcomeSubtitle={`${meta.department}`}
      userName={profile?.fullName || meta.label}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={(id) => {
        setSelectedComplaintId(null);
        setActionError(null);
        setActionSuccess(null);
        setActiveTab(id as HodTab);
      }}
      unreadNotifications={unreadCount}
      onOpenNotifications={() => {
        setSelectedComplaintId(null);
        setActiveTab('notifications');
      }}
      onLogout={() => void logout()}
    >
      {selectedComplaint ? (
        renderDetailView(selectedComplaint)
      ) : activeTab === 'notifications' ? (
        <NotificationsView
          notifications={notifications}
          onToggleRead={toggleNotificationRead}
          onMarkAllRead={() =>
            markAllNotificationsRead(
              notifications.filter((n) => !n.isRead).map((n) => n.notificationId)
            )
          }
          onSelectComplaintId={(id) => openComplaintDetail(id)}
        />
      ) : (
        <div className="space-y-6">
          <div className="rounded-2xl bg-gradient-to-r from-[#172554] via-[#133A5E] to-[#0F766E] p-6 text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-teal-200">
                {meta.category} Category · Single-Authority Branch Console
              </p>
              <h2 className="text-2xl font-extrabold tracking-tight mt-1">
                {activeTab === 'dashboard'
                  ? `${meta.label} Dashboard`
                  : activeTab === 'new'
                    ? 'Action Required (Unacknowledged / Reopened)'
                    : activeTab === 'pending'
                      ? 'Pending & Reopened Complaints'
                      : activeTab === 'in-process'
                        ? 'In Process Complaints'
                        : activeTab === 'solved'
                          ? 'Solved & Confirmed Complaints'
                          : activeTab === 'forwarded'
                            ? 'Forwarded to Principal'
                            : activeTab === 'history'
                              ? `${meta.category} Branch History`
                              : `All ${meta.category} Complaints`}
              </h2>
              <p className="text-xs sm:text-sm text-teal-100 mt-1">
                Authorized exclusively for {meta.category} category complaints · Zero student PII exposed
              </p>
            </div>
            <div className="relative w-full sm:w-72 shrink-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ticket, title, location..."
                className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white text-[#172554] placeholder:text-slate-400 rounded-xl border border-white/20 shadow-sm focus:outline-none focus:ring-2 focus:ring-teal-300"
              />
            </div>
          </div>

          {activeTab === 'dashboard' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#172554] via-[#133A5E] to-[#0F766E] p-5 sm:p-6 text-white shadow-md border border-teal-400/30">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-teal-100">
                    Total {meta.shortLabel}
                  </p>
                  <span className="w-10 h-10 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                    <FolderKanban className="w-5 h-5" />
                  </span>
                </div>
                <p className="text-3xl font-extrabold text-white mt-3 tabular-nums">
                  {counts.total}
                </p>
                <p className="text-xs text-teal-100/90 mt-1">Assigned to {meta.label}</p>
              </div>

              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#C2410C] via-[#EA580C] to-[#F97316] p-5 sm:p-6 text-white shadow-md border border-orange-300/40">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-orange-50">
                    Pending / Reopened
                  </p>
                  <span className="w-10 h-10 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5" />
                  </span>
                </div>
                <p className="text-3xl font-extrabold text-white mt-3 tabular-nums">
                  {counts.pending}
                </p>
                <p className="text-xs text-orange-50/90 mt-1">Awaiting review or action</p>
              </div>

              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#1E3A8A] via-[#2563EB] to-[#0284C7] p-5 sm:p-6 text-white shadow-md border border-blue-300/40">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-blue-50">
                    In Process
                  </p>
                  <span className="w-10 h-10 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                    <RefreshCw className="w-5 h-5" />
                  </span>
                </div>
                <p className="text-3xl font-extrabold text-white mt-3 tabular-nums">
                  {counts.inProcess}
                </p>
                <p className="text-xs text-blue-50/90 mt-1">Currently under work</p>
              </div>

              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#065F46] via-[#059669] to-[#10B981] p-5 sm:p-6 text-white shadow-md border border-emerald-300/40">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-50">
                    Solved &amp; Confirmed
                  </p>
                  <span className="w-10 h-10 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5" />
                  </span>
                </div>
                <p className="text-3xl font-extrabold text-white mt-3 tabular-nums">
                  {counts.solved}
                </p>
                <p className="text-xs text-emerald-50/90 mt-1">
                  {counts.forwarded} forwarded to Principal
                </p>
              </div>
            </div>
          )}

          {renderTable(
            getFilteredList(activeTab),
            activeTab === 'new'
              ? `No pending unacknowledged or reopened complaints in ${meta.category}.`
              : `No complaints found in ${meta.category}.`
          )}
        </div>
      )}
    </DashboardShell>
  );
};
