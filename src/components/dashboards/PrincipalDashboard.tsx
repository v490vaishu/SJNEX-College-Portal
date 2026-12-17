import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Inbox,
  FileCheck2,
  Clock,
  RefreshCw,
  CheckCircle2,
  Bell,
  Search,
  ShieldCheck,
  AlertCircle,
  ArrowLeft,
  MessageSquare,
  Send,
  Filter,
} from 'lucide-react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../firebase/config';
import { useAuth } from '../../context/AuthContext';
import {
  ApprovalRequestRecord,
  BLUEPRINT_LIMITS,
  COMPLAINT_CATEGORIES,
  ComplaintHistoryItem,
  ComplaintRecord,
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
  acknowledgeComplaintByPrincipal,
  forwardComplaintToManagement,
  markAllNotificationsRead,
  replyToHodFromPrincipal,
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

type PrincipalTab =
  | 'dashboard'
  | 'forwarded'
  | 'pending'
  | 'in-process'
  | 'management-tracking'
  | 'solved'
  | 'notifications';

export const PrincipalDashboard: React.FC = () => {
  const { profile, logout } = useAuth();

  const [activeTab, setActiveTab] = useState<PrincipalTab>('dashboard');
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [approvals, setApprovals] = useState<ApprovalRequestRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [selectedComplaintId, setSelectedComplaintId] = useState<string | null>(null);
  const [selectedTimeline, setSelectedTimeline] = useState<ComplaintHistoryItem[]>([]);
  const [loadingTimeline, setLoadingTimeline] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [ackRemarks, setAckRemarks] = useState('');
  const [hodReplyText, setHodReplyText] = useState('');
  const [statusChoice, setStatusChoice] = useState<'Pending' | 'In Process'>('In Process');
  const [statusRemarks, setStatusRemarks] = useState('');
  const [resolutionText, setResolutionText] = useState('');
  const [mgmtReason, setMgmtReason] = useState('');
  const [mgmtRemarks, setMgmtRemarks] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Strictly scoped to HOD-forwarded complaints only (`forwardedToPrincipal == true`)
  useEffect(() => {
    const complaintsQ = query(
      collection(db, 'complaints'),
      where('forwardedToPrincipal', '==', true),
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

    const approvalsQ = query(collection(db, 'approvalRequests'), limit(150));
    const unsubApprovals = onSnapshot(
      approvalsQ,
      (snap) => {
        setApprovals(
          snap.docs
            .map((d) => d.data() as ApprovalRequestRecord)
            .sort((a, b) => tsToMillis(b.createdAt) - tsToMillis(a.createdAt))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'approvalRequests')
    );

    const notifQ = query(
      collection(db, 'notifications'),
      where('targetRole', '==', 'principal'),
      limit(100)
    );
    const unsubNotifs = onSnapshot(
      notifQ,
      (snap) => {
        setNotifications(
          snap.docs
            .map((d) => d.data() as NotificationRecord)
            .sort((a, b) => tsToMillis(b.createdAt) - tsToMillis(a.createdAt))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
    );

    return () => {
      unsubComplaints();
      unsubApprovals();
      unsubNotifs();
    };
  }, []);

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
        setActionError('Unable to load workflow timeline. Please verify your active session.');
      }
    );
    return unsub;
  }, [selectedComplaintId]);

  const counts = useMemo(() => {
    const total = complaints.length;
    const awaitingAck = complaints.filter(
      (c) => !c.principalAcknowledged && !isTerminalStatus(c.status)
    ).length;
    const pending = complaints.filter((c) => isPendingStatus(c.status)).length;
    const inProcess = complaints.filter((c) => c.status === 'In Process').length;
    const mgmtActive = complaints.filter((c) => c.forwardedToManagement === true).length;
    const solved = complaints.filter((c) => isResolvedStatus(c.status)).length;
    return { total, awaitingAck, pending, inProcess, mgmtActive, solved };
  }, [complaints]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const selectedComplaint = useMemo(
    () => complaints.find((c) => c.complaintId === selectedComplaintId) ?? null,
    [complaints, selectedComplaintId]
  );

  const openComplaintDetail = (complaintId: string) => {
    setSelectedComplaintId(complaintId);
    setAckRemarks('');
    setHodReplyText('');
    setStatusChoice('In Process');
    setStatusRemarks('');
    setResolutionText('');
    setMgmtReason('');
    setMgmtRemarks('');
    setActionError(null);
    setActionSuccess(null);
  };

  const getFilteredComplaints = (tab: PrincipalTab): ComplaintRecord[] => {
    let base = complaints;
    if (tab === 'pending') {
      base = complaints.filter((c) => isPendingStatus(c.status));
    } else if (tab === 'in-process') {
      base = complaints.filter((c) => c.status === 'In Process');
    } else if (tab === 'management-tracking') {
      base = complaints.filter((c) => c.forwardedToManagement === true);
    } else if (tab === 'solved') {
      base = complaints.filter((c) => isResolvedStatus(c.status));
    }

    if (categoryFilter !== 'All') {
      base = base.filter((c) => c.category === categoryFilter);
    }

    if (!searchQuery.trim()) return base;
    const q = searchQuery.toLowerCase();
    return base.filter(
      (c) =>
        c.ticketNumber.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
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
      await acknowledgeComplaintByPrincipal(selectedComplaint, ackRemarks);
      setAckRemarks('');
      setActionSuccess('Complaint acknowledged by Principal. Notification sent to Student.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to acknowledge complaint.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleReplyToHod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedComplaint) return;
    setActionBusy(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      await replyToHodFromPrincipal(selectedComplaint, hodReplyText);
      setHodReplyText('');
      setActionSuccess(
        'Instructions sent back to the responsible Branch HOD/Coordinator. Notifications dispatched.'
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to send instructions to HOD.');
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
      await updateComplaintStatus(selectedComplaint, 'principal', statusChoice, statusRemarks);
      setStatusRemarks('');
      setActionSuccess(`Status updated to ${statusChoice}. Student notified.`);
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
      await resolveComplaintDirectly(selectedComplaint, 'principal', resolutionText);
      setResolutionText('');
      setActionSuccess(
        'Complaint marked as Solved by Principal. Student prompted to confirm resolution.'
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to resolve complaint.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleForwardToManagement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedComplaint) return;
    setActionBusy(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      const code = await forwardComplaintToManagement(
        selectedComplaint,
        mgmtReason,
        mgmtRemarks
      );
      setMgmtReason('');
      setMgmtRemarks('');
      setActionSuccess(
        `Matter forwarded to Management (${code}). Track Management responses under Management Tracking.`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to forward to Management.');
    } finally {
      setActionBusy(false);
    }
  };

  const navItems: SidebarNavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    {
      id: 'forwarded',
      label: 'HOD-Forwarded Queue',
      icon: <Inbox className="w-4 h-4" />,
      badgeCount: counts.awaitingAck,
    },
    { id: 'pending', label: 'Pending / Reopened', icon: <Clock className="w-4 h-4" /> },
    { id: 'in-process', label: 'In Process', icon: <RefreshCw className="w-4 h-4" /> },
    {
      id: 'management-tracking',
      label: 'Management Responses',
      icon: <FileCheck2 className="w-4 h-4" />,
      badgeCount: counts.mgmtActive,
    },
    { id: 'solved', label: 'Solved & Confirmed', icon: <CheckCircle2 className="w-4 h-4" /> },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: <Bell className="w-4 h-4" />,
      badgeCount: unreadCount,
    },
  ];

  const renderTable = (rows: ComplaintRecord[]) => (
    <div className="bg-white border border-slate-200/80 rounded-2xl shadow-sm overflow-hidden">
      {rows.length === 0 ? (
        <div className="p-12 text-center">
          <div className="w-12 h-12 rounded-2xl bg-purple-50 text-[#7C3AED] flex items-center justify-center mx-auto mb-3">
            <Inbox className="w-6 h-6" />
          </div>
          <p className="text-sm font-bold text-[#172554]">No forwarded complaints match this view</p>
          <p className="text-xs text-slate-500 mt-1">
            The Principal Console displays only complaints explicitly forwarded by Branch HODs/Coordinators.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 bg-[#F1F5F9]/80 text-xs font-semibold text-slate-500">
                <th className="py-3.5 px-4">Ticket Number</th>
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4">Title</th>
                <th className="py-3.5 px-4">Forwarded On</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Management Status</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {rows.map((c) => (
                <tr key={c.complaintId} className="hover:bg-purple-50/40 transition-colors">
                  <td className="py-3.5 px-4 font-mono text-xs font-bold text-[#5B21B6] whitespace-nowrap">
                    {c.ticketNumber}
                  </td>
                  <td className="py-3.5 px-4 text-xs font-semibold text-[#172554] whitespace-nowrap">
                    {c.category}
                  </td>
                  <td className="py-3.5 px-4 font-semibold text-[#172554] max-w-xs truncate">
                    {c.title}
                  </td>
                  <td className="py-3.5 px-4 text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                    {formatShortDate(c.principalForwardedAt || c.createdAt)}
                  </td>
                  <td className="py-3.5 px-4">
                    <StatusBadge status={c.status} />
                  </td>
                  <td className="py-3.5 px-4 text-xs">
                    {c.forwardedToManagement ? (
                      <StatusBadge
                        status={c.approvalStatus === 'None' ? 'Pending' : c.approvalStatus}
                      />
                    ) : (
                      <span className="text-slate-400">Not Escalated</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => openComplaintDetail(c.complaintId)}
                      className="px-3.5 py-1.5 rounded-lg bg-[#5B21B6] text-white text-xs font-semibold hover:bg-[#172554] shadow-xs transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Review &amp; Act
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
    const canAct = !isTerminal && !awaitingConfirm;
    const relatedApproval = approvals.find((a) => a.complaintId === c.complaintId);

    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => setSelectedComplaintId(null)}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#5B21B6] hover:text-[#172554] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Principal Queue
        </button>

        <div className="bg-gradient-to-r from-[#2E1065] via-[#5B21B6] to-[#1D4ED8] text-white rounded-2xl p-4 shadow-sm flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-white/15 text-[#FEF3C7] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <p className="text-xs text-purple-100 leading-relaxed">
            <strong className="text-[#FEF3C7]">Privacy-Enforced Principal View:</strong> Only HOD-forwarded complaints are visible here. Student identity details (name, roll number, email) are strictly blocked by Firestore Security Rules.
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
                  <p className="font-mono text-sm font-bold text-[#5B21B6]">{c.ticketNumber}</p>
                  <h2 className="text-xl font-extrabold text-[#172554] mt-1">{c.title}</h2>
                </div>
                <StatusBadge status={c.status} />
              </div>

              <div className="flex flex-wrap gap-3 text-xs text-slate-500">
                <span>
                  Branch / Category: <strong className="text-[#172554]">{c.category}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Location: <strong className="text-[#172554]">{c.location}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{formatTimestamp(c.createdAt)}</span>
              </div>

              <div className="p-4 rounded-xl bg-purple-50/75 border border-purple-200 space-y-1">
                <p className="text-xs font-bold text-[#5B21B6]">
                  HOD Forwarding Reason &amp; Notes
                </p>
                <p className="text-sm text-slate-700">
                  {c.principalForwardReason || c.forwardingNote || 'Forwarded by Branch HOD.'}
                </p>
                {c.principalForwardNote &&
                  c.principalForwardNote !== c.principalForwardReason && (
                    <p className="text-xs text-slate-600 pt-0.5">{c.principalForwardNote}</p>
                  )}
              </div>

              <div className="pt-3 border-t border-slate-100">
                <h3 className="text-xs font-semibold text-slate-500 mb-1.5">
                  Complaint Description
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

              {(c.forwardedToManagement || relatedApproval) && (
                <div className="p-4 rounded-xl bg-[#FEF3C7]/70 border border-amber-300/80 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#172554]">
                      Management Escalation &amp; Response Tracking
                    </p>
                    <StatusBadge
                      status={c.approvalStatus === 'None' ? 'Pending' : c.approvalStatus}
                    />
                  </div>
                  {relatedApproval && (
                    <p className="text-xs font-mono text-slate-600">
                      Reference: {relatedApproval.approvalCode}
                    </p>
                  )}
                  {(c.managementReplyToPrincipal || c.managementDecisionNotes) ? (
                    <p className="text-sm text-[#172554] bg-white/80 rounded-lg p-3 border border-amber-200">
                      <strong>Management Response:</strong>{' '}
                      {c.managementReplyToPrincipal || c.managementDecisionNotes}
                    </p>
                  ) : (
                    <p className="text-xs text-amber-900">
                      Awaiting response / decision from Management.
                    </p>
                  )}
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
              <h3 className="text-base font-bold text-[#172554] mb-4">Complete Timeline</h3>
              <WorkflowTimeline events={selectedTimeline} loading={loadingTimeline} />
            </div>
          </div>

          <div className="lg:col-span-5 space-y-5">
            {isTerminal ? (
              <div className="bg-white border border-emerald-200 rounded-2xl p-6 shadow-sm space-y-1.5">
                <h3 className="text-base font-bold text-emerald-800">
                  {isStudentConfirmedStatus(c.status)
                    ? 'Closed — Student Confirmed'
                    : 'Ticket Closed'}
                </h3>
                <p className="text-sm text-slate-600">
                  This matter is in terminal state ({c.status}).
                </p>
              </div>
            ) : awaitingConfirm ? (
              <div className="bg-teal-50 border-2 border-teal-200 rounded-2xl p-6 shadow-sm space-y-2">
                <h3 className="text-base font-bold text-[#0F766E]">
                  Marked Solved — Awaiting Student Confirmation
                </h3>
                <p className="text-sm text-slate-700 leading-relaxed">
                  The student has been notified to confirm resolution or reopen this complaint.
                </p>
              </div>
            ) : (
              canAct && (
                <>
                  {!c.principalAcknowledged && (
                    <div className="bg-gradient-to-br from-purple-50 to-white border-2 border-[#7C3AED]/35 rounded-2xl p-6 shadow-sm space-y-3">
                      <h3 className="text-base font-bold text-[#172554]">
                        Acknowledge Forwarded Complaint
                      </h3>
                      <form onSubmit={handleAcknowledge} className="space-y-3">
                        <input
                          type="text"
                          value={ackRemarks}
                          onChange={(e) => setAckRemarks(e.target.value)}
                          placeholder="Optional acknowledgement remarks..."
                          className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-white border border-purple-200 focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
                        />
                        <button
                          type="submit"
                          disabled={actionBusy}
                          className="w-full py-2.5 px-4 rounded-xl bg-[#5B21B6] text-white text-sm font-bold hover:bg-[#4C1D95] shadow-sm cursor-pointer disabled:opacity-60"
                        >
                          {actionBusy ? 'Acknowledging...' : 'Acknowledge Receipt'}
                        </button>
                      </form>
                    </div>
                  )}

                  <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm space-y-3">
                    <div>
                      <h3 className="text-base font-bold text-[#172554] flex items-center gap-2">
                        <MessageSquare className="w-4 h-4 text-[#5B21B6]" />
                        Reply &amp; Instructions to {c.category} HOD
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Issue guidance or instructions back to the responsible Branch HOD while keeping tracking active here.
                      </p>
                    </div>
                    <form onSubmit={handleReplyToHod} className="space-y-3">
                      <textarea
                        required
                        rows={3}
                        minLength={BLUEPRINT_LIMITS.replyNote.min}
                        maxLength={BLUEPRINT_LIMITS.replyNote.max}
                        value={hodReplyText}
                        onChange={(e) => setHodReplyText(e.target.value)}
                        placeholder="Enter instructions or reply for the Branch HOD/Coordinator..."
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#5B21B6]/30"
                      />
                      <button
                        type="submit"
                        disabled={actionBusy}
                        className="w-full py-2.5 px-4 rounded-xl bg-[#5B21B6] text-white text-sm font-semibold hover:bg-[#4C1D95] shadow-xs cursor-pointer disabled:opacity-60"
                      >
                        {actionBusy ? 'Sending...' : 'Send Reply & Instructions to HOD'}
                      </button>
                    </form>
                  </div>

                  <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm space-y-3">
                    <h3 className="text-base font-bold text-[#172554]">Update Status &amp; Remarks</h3>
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
                        placeholder="Enter remarks explaining Principal update..."
                        className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
                      />
                      <button
                        type="submit"
                        disabled={actionBusy}
                        className="w-full py-2.5 px-4 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#1D4ED8] shadow-xs cursor-pointer disabled:opacity-60"
                      >
                        {actionBusy ? 'Updating...' : `Save Status as ${statusChoice}`}
                      </button>
                    </form>
                  </div>

                  <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm space-y-3">
                    <h3 className="text-base font-bold text-[#172554]">
                      Resolve Complaint Directly
                    </h3>
                    <form onSubmit={handleMarkSolved} className="space-y-3">
                      <textarea
                        required
                        rows={3}
                        minLength={BLUEPRINT_LIMITS.resolutionDetails.min}
                        maxLength={BLUEPRINT_LIMITS.resolutionDetails.max}
                        value={resolutionText}
                        onChange={(e) => setResolutionText(e.target.value)}
                        placeholder="Enter resolution summary (min 10 chars)..."
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                      />
                      <button
                        type="submit"
                        disabled={actionBusy}
                        className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 shadow-sm cursor-pointer disabled:opacity-60"
                      >
                        {actionBusy ? 'Saving...' : 'Mark as Solved'}
                      </button>
                    </form>
                  </div>

                  {!c.forwardedToManagement && (
                    <div className="bg-white border border-amber-300/80 rounded-2xl p-6 shadow-sm space-y-3">
                      <div>
                        <h3 className="text-base font-bold text-[#172554] flex items-center gap-2">
                          <Send className="w-4 h-4 text-[#C2410C]" />
                          Forward Matter to Management
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Submit to SJCET Management for institutional sanction, approval, or executive action.
                        </p>
                      </div>
                      <form onSubmit={handleForwardToManagement} className="space-y-3">
                        <input
                          type="text"
                          required
                          minLength={BLUEPRINT_LIMITS.approvalReason.min}
                          maxLength={BLUEPRINT_LIMITS.approvalReason.max}
                          value={mgmtReason}
                          onChange={(e) => setMgmtReason(e.target.value)}
                          placeholder="Mandatory justification for Management (min 10 chars)..."
                          className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                        />
                        <textarea
                          rows={2}
                          maxLength={BLUEPRINT_LIMITS.remarks.max}
                          value={mgmtRemarks}
                          onChange={(e) => setMgmtRemarks(e.target.value)}
                          placeholder="Optional supporting notes for Management..."
                          className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                        />
                        <button
                          type="submit"
                          disabled={actionBusy}
                          className="w-full py-2.5 px-4 rounded-xl bg-[#C2410C] text-white text-sm font-semibold hover:bg-[#9A3412] shadow-sm cursor-pointer disabled:opacity-60"
                        >
                          {actionBusy ? 'Forwarding...' : 'Forward to Management'}
                        </button>
                      </form>
                    </div>
                  )}
                </>
              )
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <DashboardShell
      role="principal"
      portalTitle="Principal Portal"
      welcomeSubtitle="Office of the Principal · SJCET"
      userName={profile?.fullName || 'Principal'}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={(id) => {
        setSelectedComplaintId(null);
        setActionError(null);
        setActionSuccess(null);
        setActiveTab(id as PrincipalTab);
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
          <div className="rounded-2xl bg-gradient-to-r from-[#2E1065] via-[#5B21B6] to-[#1D4ED8] p-6 text-white shadow-md flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-purple-200">
                HOD-Forwarded Complaints Only · All 8 Categories
              </p>
              <h2 className="text-2xl font-extrabold tracking-tight mt-1">
                {activeTab === 'dashboard'
                  ? 'Principal Oversight Dashboard'
                  : activeTab === 'forwarded'
                    ? 'All HOD-Forwarded Complaints'
                    : activeTab === 'pending'
                      ? 'Pending & Reopened Matters'
                      : activeTab === 'in-process'
                        ? 'In Process Matters'
                        : activeTab === 'management-tracking'
                          ? 'Management Escalation & Response Tracking'
                          : 'Solved & Student-Confirmed Matters'}
              </h2>
              <p className="text-xs sm:text-sm text-purple-100 mt-1">
                Review escalated branch issues, instruct HODs, resolve directly, or escalate to Management
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 w-full lg:w-auto">
              <div className="relative flex items-center">
                <Filter className="w-4 h-4 text-slate-500 absolute left-3 pointer-events-none" />
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="pl-9 pr-8 py-2.5 text-sm bg-white text-[#172554] font-semibold rounded-xl border border-white/20 shadow-sm focus:outline-none focus:ring-2 focus:ring-purple-300"
                >
                  <option value="All">All 8 Branches</option>
                  {COMPLAINT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search ticket, title..."
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white text-[#172554] placeholder:text-slate-400 rounded-xl border border-white/20 shadow-sm focus:outline-none focus:ring-2 focus:ring-purple-300"
                />
              </div>
            </div>
          </div>

          {activeTab === 'dashboard' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl bg-gradient-to-br from-[#2E1065] via-[#5B21B6] to-[#1D4ED8] p-5 text-white shadow-md">
                <p className="text-xs font-bold uppercase tracking-wider text-purple-100">
                  HOD-Forwarded
                </p>
                <p className="text-3xl font-extrabold mt-2 tabular-nums">{counts.total}</p>
                <p className="text-xs text-purple-100/90 mt-1">
                  {counts.awaitingAck} awaiting acknowledgement
                </p>
              </div>

              <div className="rounded-2xl bg-gradient-to-br from-[#C2410C] via-[#EA580C] to-[#F97316] p-5 text-white shadow-md">
                <p className="text-xs font-bold uppercase tracking-wider text-orange-50">
                  Pending / Reopened
                </p>
                <p className="text-3xl font-extrabold mt-2 tabular-nums">{counts.pending}</p>
                <p className="text-xs text-orange-50/90 mt-1">Active review queue</p>
              </div>

              <div className="rounded-2xl bg-gradient-to-br from-[#075985] via-[#0284C7] to-[#0EA5E9] p-5 text-white shadow-md">
                <p className="text-xs font-bold uppercase tracking-wider text-sky-50">
                  At Management
                </p>
                <p className="text-3xl font-extrabold mt-2 tabular-nums">{counts.mgmtActive}</p>
                <p className="text-xs text-sky-50/90 mt-1">Escalated for decision / reply</p>
              </div>

              <div className="rounded-2xl bg-gradient-to-br from-[#065F46] via-[#059669] to-[#10B981] p-5 text-white shadow-md">
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-50">
                  Solved &amp; Confirmed
                </p>
                <p className="text-3xl font-extrabold mt-2 tabular-nums">{counts.solved}</p>
                <p className="text-xs text-emerald-50/90 mt-1">Completed resolutions</p>
              </div>
            </div>
          )}

          {renderTable(getFilteredComplaints(activeTab))}
        </div>
      )}
    </DashboardShell>
  );
};
