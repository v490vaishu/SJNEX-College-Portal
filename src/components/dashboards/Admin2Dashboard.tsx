import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Inbox,
  Clock,
  RefreshCw,
  CheckCircle2,
  FileSignature,
  Send,
  CornerUpLeft,
  Bell,
  History,
  Search,
  ShieldCheck,
  AlertCircle,
  ArrowLeft,
} from 'lucide-react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../firebase/config';
import { useAuth } from '../../context/AuthContext';
import {
  ApprovalRequestRecord,
  BLUEPRINT_LIMITS,
  ComplaintHistoryItem,
  ComplaintRecord,
  NotificationRecord,
  formatShortDate,
  formatTimestamp,
  isPendingStatus,
  isResolvedStatus,
  isTerminalStatus,
  tsToMillis,
} from '../../types/sjnex';
import {
  acknowledgeComplaintByAdmin2,
  forwardComplaintToManagement,
  forwardDecisionToAdmin1,
  markAllNotificationsRead,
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

type Admin2Tab =
  | 'dashboard'
  | 'received'
  | 'pending'
  | 'in-process'
  | 'solved'
  | 'approvals'
  | 'forwarded-mgmt'
  | 'forward-approved'
  | 'notifications'
  | 'history';

export const Admin2Dashboard: React.FC = () => {
  const { profile, logout } = useAuth();

  const [activeTab, setActiveTab] = useState<Admin2Tab>('dashboard');
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [approvals, setApprovals] = useState<ApprovalRequestRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [selectedComplaintId, setSelectedComplaintId] = useState<string | null>(null);
  const [selectedTimeline, setSelectedTimeline] = useState<ComplaintHistoryItem[]>([]);
  const [loadingTimeline, setLoadingTimeline] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [ackRemarks, setAckRemarks] = useState('');
  const [statusChoice, setStatusChoice] = useState<'Pending' | 'In Process'>('In Process');
  const [statusRemarks, setStatusRemarks] = useState('');
  const [resolutionText, setResolutionText] = useState('');
  const [approvalReason, setApprovalReason] = useState('');
  const [managementRemarks, setManagementRemarks] = useState('');
  const [forwardBackNote, setForwardBackNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Zero-PII live Firestore listeners
  useEffect(() => {
    const complaintsQ = query(
      collection(db, 'complaints'),
      where('isRemoved', '==', false),
      limit(250)
    );
    const unsubComplaints = onSnapshot(
      complaintsQ,
      (snap) => {
        const rows = snap.docs
          .map((d) => d.data() as ComplaintRecord)
          .sort((a, b) => tsToMillis(b.createdAt) - tsToMillis(a.createdAt));
        setComplaints(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'complaints')
    );

    const approvalsQ = query(collection(db, 'approvalRequests'), limit(200));
    const unsubApprovals = onSnapshot(
      approvalsQ,
      (snap) => {
        const rows = snap.docs
          .map((d) => d.data() as ApprovalRequestRecord)
          .sort((a, b) => tsToMillis(b.createdAt) - tsToMillis(a.createdAt));
        setApprovals(rows);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'approvalRequests')
    );

    const notifQ = query(
      collection(db, 'notifications'),
      where('targetRole', '==', 'admin2'),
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
      limit(50)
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
        setErrorMsg(
          'Unable to load workflow timeline. If your session expired or was signed out in another tab, please sign in again.'
        );
      }
    );
    return unsub;
  }, [selectedComplaintId]);

  const receivedComplaints = useMemo(
    () =>
      complaints.filter(
        (c) =>
          c.forwardedToAdmin2 ||
          c.escalationStatus === 'Escalated' ||
          c.currentHandlerRole === 'admin2'
      ),
    [complaints]
  );

  const readyToForwardApprovals = useMemo(
    () =>
      approvals.filter(
        (a) => (a.status === 'Approved' || a.status === 'Rejected') && !a.forwardedToAdmin1
      ),
    [approvals]
  );

  const counts = useMemo(() => {
    const totalReceived = receivedComplaints.length;
    const pending = receivedComplaints.filter((c) => isPendingStatus(c.status)).length;
    const inProcess = receivedComplaints.filter((c) => c.status === 'In Process').length;
    const solved = receivedComplaints.filter((c) => isResolvedStatus(c.status)).length;
    const approvalCount = approvals.length;
    return { totalReceived, pending, inProcess, solved, approvalCount };
  }, [receivedComplaints, approvals]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const selectedComplaint = useMemo(
    () => complaints.find((c) => c.complaintId === selectedComplaintId) ?? null,
    [complaints, selectedComplaintId]
  );

  const openDetail = (complaintId: string) => {
    setSelectedComplaintId(complaintId);
    setAckRemarks('');
    setStatusChoice('In Process');
    setStatusRemarks('');
    setResolutionText('');
    setApprovalReason('');
    setManagementRemarks('');
    setForwardBackNote('');
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleAcknowledge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedComplaint) return;
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await acknowledgeComplaintByAdmin2(selectedComplaint, ackRemarks);
      setAckRemarks('');
      setSuccessMsg('Complaint acknowledged by Admin 2.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to acknowledge complaint.');
    } finally {
      setBusy(false);
    }
  };

  const handleStatusUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedComplaint) return;
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await updateComplaintStatus(selectedComplaint, 'admin2', statusChoice, statusRemarks);
      setStatusRemarks('');
      setSuccessMsg(
        `Complaint status updated to ${statusChoice}. In-app notification sent to Student (email notification pending backend configuration).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update status.');
    } finally {
      setBusy(false);
    }
  };

  const handleDirectSolve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedComplaint) return;
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await resolveComplaintDirectly(selectedComplaint, 'admin2', resolutionText);
      setResolutionText('');
      setSuccessMsg(
        'Complaint marked as Resolved. In-app notifications sent to Student, Admin 1, and Management (email notifications pending backend configuration).'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to resolve complaint.');
    } finally {
      setBusy(false);
    }
  };

  const handleForwardToManagement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedComplaint) return;
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const code = await forwardComplaintToManagement(
        selectedComplaint,
        approvalReason,
        managementRemarks
      );
      setApprovalReason('');
      setManagementRemarks('');
      setSuccessMsg(
        `Complaint forwarded to Management (${code}). In-app notifications sent (email notifications pending backend configuration).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to forward complaint to Management.');
    } finally {
      setBusy(false);
    }
  };

  const handleForwardDecision = async (req: ApprovalRequestRecord) => {
    const complaint = complaints.find((c) => c.complaintId === req.complaintId);
    if (!complaint) return;
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await forwardDecisionToAdmin1(req.requestId, complaint, forwardBackNote);
      setForwardBackNote('');
      setSuccessMsg(`Management ${req.status} decision for ${req.ticketNumber} forwarded to Admin 1.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to forward decision to Admin 1.');
    } finally {
      setBusy(false);
    }
  };

  const navItems: SidebarNavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    {
      id: 'received',
      label: 'Received Complaints',
      icon: <Inbox className="w-4 h-4" />,
      badgeCount: counts.pending,
    },
    { id: 'pending', label: 'Pending', icon: <Clock className="w-4 h-4" /> },
    { id: 'in-process', label: 'In Process', icon: <RefreshCw className="w-4 h-4" /> },
    { id: 'solved', label: 'Solved', icon: <CheckCircle2 className="w-4 h-4" /> },
    { id: 'approvals', label: 'Approval Requests', icon: <FileSignature className="w-4 h-4" /> },
    { id: 'forwarded-mgmt', label: 'Forwarded to Management', icon: <Send className="w-4 h-4" /> },
    {
      id: 'forward-approved',
      label: 'Forward Approved Requests',
      icon: <CornerUpLeft className="w-4 h-4" />,
      badgeCount: readyToForwardApprovals.length,
    },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: <Bell className="w-4 h-4" />,
      badgeCount: unreadCount,
    },
    { id: 'history', label: 'Complaint History', icon: <History className="w-4 h-4" /> },
  ];

  const getFilteredComplaints = (): ComplaintRecord[] => {
    let base = activeTab === 'history' ? complaints : receivedComplaints;
    if (activeTab === 'pending') base = receivedComplaints.filter((c) => isPendingStatus(c.status));
    if (activeTab === 'in-process') base = receivedComplaints.filter((c) => c.status === 'In Process');
    if (activeTab === 'solved') base = receivedComplaints.filter((c) => isResolvedStatus(c.status));
    if (activeTab === 'forwarded-mgmt') {
      base = receivedComplaints.filter(
        (c) => c.approvalRequestId !== '' || c.forwardedToManagement === true
      );
    }

    if (!searchQuery.trim()) return base;
    const q = searchQuery.toLowerCase();
    return base.filter(
      (c) =>
        c.ticketNumber.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
    );
  };

  const renderComplaintTable = (rows: ComplaintRecord[]) => (
    <div className="bg-white border border-slate-200/80 rounded-2xl shadow-sm overflow-hidden">
      {rows.length === 0 ? (
        <div className="p-12 text-center">
          <div className="w-12 h-12 rounded-2xl bg-violet-50 text-[#7C3AED] flex items-center justify-center mx-auto mb-3">
            <Inbox className="w-6 h-6" />
          </div>
          <p className="text-sm font-bold text-[#172554]">No complaints in this queue</p>
          <p className="text-xs text-slate-500 mt-1">
            Complaints forwarded by Admin 1 will appear here automatically.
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
                <th className="py-3.5 px-4">Received From Admin 1</th>
                <th className="py-3.5 px-4">Date</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {rows.map((c) => (
                <tr key={c.complaintId} className="hover:bg-violet-50/40 transition-colors">
                  <td className="py-3.5 px-4 font-mono text-xs font-bold text-[#7C3AED] whitespace-nowrap">
                    {c.ticketNumber}
                  </td>
                  <td className="py-3.5 px-4 font-semibold text-[#172554] max-w-xs truncate">
                    {c.title}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">{c.category}</td>
                  <td className="py-3.5 px-4 text-xs text-slate-700 max-w-[220px]">
                    {c.escalationStatus === 'Escalated' ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold bg-orange-100 text-orange-800 border border-orange-300">
                        Auto-Escalated (72h)
                      </span>
                    ) : c.forwardedToAdmin2 ? (
                      <span className="truncate block">
                        {c.forwardingReason || c.forwardingNote || 'Forwarded by Admin 1'}
                      </span>
                    ) : (
                      'Direct Admin 1'
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                    {formatShortDate(c.updatedAt || c.createdAt)}
                  </td>
                  <td className="py-3.5 px-4">
                    <StatusBadge status={c.status} />
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => openDetail(c.complaintId)}
                      className="px-3.5 py-1.5 rounded-lg bg-[#7C3AED] text-white text-xs font-semibold hover:bg-[#5B21B6] shadow-xs transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Review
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
    const linkedApproval = approvals.find((a) => a.complaintId === c.complaintId);
    const isTerminal = isTerminalStatus(c.status);
    const assignedToAdmin2 =
      c.forwardedToAdmin2 ||
      c.escalationStatus === 'Escalated' ||
      c.currentHandlerRole === 'admin2';
    const awaitingManagement =
      c.currentHandlerRole === 'management' && c.approvalStatus === 'Pending';
    const canAdmin2Act = !isTerminal && assignedToAdmin2 && !awaitingManagement;

    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => setSelectedComplaintId(null)}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#7C3AED] hover:text-[#172554] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Queue
        </button>

        <div className="bg-gradient-to-r from-[#4C1D95] via-[#6D28D9] to-[#2563EB] text-white rounded-2xl p-4 shadow-sm flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-white/15 text-[#FEF3C7] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <p className="text-xs text-violet-100 leading-relaxed">
            <strong className="text-[#FEF3C7]">Privacy-Enforced Admin 2 Console:</strong> Student identity records are isolated at the Firestore level and never exposed to Admin 2 or included in Admin 2 emails.
          </p>
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
        {successMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-mono text-sm font-bold text-[#7C3AED]">{c.ticketNumber}</p>
                    {c.escalationStatus === 'Escalated' && (
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-orange-100 text-orange-800 border border-orange-300">
                        Auto-Escalated (72h SLA)
                      </span>
                    )}
                    {c.admin2Acknowledged && (
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Admin 2 Acknowledged
                      </span>
                    )}
                  </div>
                  <h2 className="text-xl font-extrabold text-[#172554] mt-1">{c.title}</h2>
                </div>
                <StatusBadge status={c.status} />
              </div>

              <div className="flex flex-wrap gap-3 text-xs text-slate-500">
                <span>Category: <strong className="text-[#172554]">{c.category}</strong></span>
                <span aria-hidden="true">·</span>
                <span>Location: <strong className="text-[#172554]">{c.location}</strong></span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{formatTimestamp(c.createdAt)}</span>
              </div>

              <div className="pt-3 border-t border-slate-100">
                <p className="text-xs font-semibold text-slate-500 mb-1">Description</p>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">{c.description}</p>
              </div>

              {c.evidenceNotes && (
                <div className="pt-3 border-t border-slate-100">
                  <p className="text-xs font-semibold text-slate-500 mb-1">Evidence Notes</p>
                  <p className="text-sm text-slate-700">{c.evidenceNotes}</p>
                </div>
              )}

              <ComplaintPhotoCard complaintId={c.complaintId} />

              {c.escalationStatus === 'Escalated' && (
                <div className="p-4 rounded-xl bg-orange-50 border border-orange-200">
                  <p className="text-xs font-bold text-orange-800">
                    Automatic 72-Hour Escalation Notice
                  </p>
                  <p className="text-sm text-slate-700 mt-1">
                    {c.escalationReason ||
                      'Automatically transferred from Admin 1 because it was not both viewed and acknowledged within 72 hours.'}
                  </p>
                </div>
              )}

              {(c.forwardingReason || c.forwardingNote) && (
                <div className="p-4 rounded-xl bg-violet-50/70 border border-violet-200/70">
                  <p className="text-xs font-bold text-[#7C3AED]">Admin 1 Forwarding Details</p>
                  {c.forwardingReason && (
                    <p className="text-xs font-semibold text-[#172554] mt-1">
                      Reason: {c.forwardingReason}
                    </p>
                  )}
                  {c.forwardingNote && (
                    <p className="text-sm text-slate-700 mt-1">{c.forwardingNote}</p>
                  )}
                </div>
              )}

              {c.managementDecisionNotes && (
                <div className="p-4 rounded-xl bg-[#FEF3C7]/75 border border-amber-300/70">
                  <p className="text-xs font-bold text-[#172554]">
                    Management Decision: {c.approvalStatus}
                  </p>
                  <p className="text-sm text-slate-700 mt-1">{c.managementDecisionNotes}</p>
                </div>
              )}

              {c.resolutionDetails && (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                  <p className="text-xs font-bold text-emerald-700">Resolution Summary</p>
                  <p className="text-sm text-slate-700 mt-1">{c.resolutionDetails}</p>
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm">
              <h3 className="text-base font-bold text-[#172554] mb-4">Workflow Timeline</h3>
              <WorkflowTimeline events={selectedTimeline} loading={loadingTimeline} />
            </div>
          </div>

          <div className="lg:col-span-5 space-y-5">
            {linkedApproval &&
              (linkedApproval.status === 'Approved' || linkedApproval.status === 'Rejected') &&
              !linkedApproval.forwardedToAdmin1 && (
                <div className="bg-white border-2 border-amber-300 rounded-2xl p-6 shadow-sm space-y-3">
                  <h3 className="text-base font-bold text-[#172554]">
                    Forward Management Decision to Admin 1
                  </h3>
                  <p className="text-xs text-slate-600">
                    Management marked {linkedApproval.approvalCode} as <strong>{linkedApproval.status}</strong>. Forward this decision to Admin 1 so resolution can proceed.
                  </p>
                  <textarea
                    rows={2}
                    value={forwardBackNote}
                    onChange={(e) => setForwardBackNote(e.target.value)}
                    placeholder="Optional instruction note for Admin 1..."
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30 focus:border-[#7C3AED]"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleForwardDecision(linkedApproval)}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#FEF3C7] text-[#172554] border border-amber-300 text-sm font-bold hover:bg-amber-200 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    Forward Decision to Admin 1
                  </button>
                </div>
              )}

            {isTerminal ? (
              <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm">
                <h3 className="text-base font-bold text-[#172554]">Complaint Resolved</h3>
                <p className="text-sm text-slate-500 mt-1">
                  This ticket is closed ({c.status}) and preserved in complaint history.
                </p>
              </div>
            ) : !canAdmin2Act ? (
              <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm">
                <h3 className="text-base font-bold text-[#172554]">
                  {awaitingManagement ? 'Forwarded to Management' : 'Not Assigned to Admin 2'}
                </h3>
                <p className="text-sm text-slate-500 mt-1.5">
                  {awaitingManagement
                    ? 'Management has been notified and is reviewing this complaint.'
                    : 'This ticket is currently being handled by Admin 1.'}
                </p>
              </div>
            ) : (
              <>
                {/* Admin 2 Acknowledge */}
                {!c.admin2Acknowledged && (
                  <div className="bg-gradient-to-br from-violet-50 to-white border-2 border-[#7C3AED]/35 rounded-2xl p-6 shadow-sm space-y-3">
                    <div>
                      <h3 className="text-base font-bold text-[#172554]">Acknowledge Ticket</h3>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Confirm Admin 2 has taken ownership of this escalated/forwarded ticket.
                      </p>
                    </div>
                    <form onSubmit={handleAcknowledge} className="space-y-2.5">
                      <input
                        type="text"
                        value={ackRemarks}
                        onChange={(e) => setAckRemarks(e.target.value)}
                        placeholder="Optional acknowledgement remarks..."
                        className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-white border border-violet-200 focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30 focus:border-[#7C3AED]"
                      />
                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full py-2.5 px-4 rounded-xl bg-[#7C3AED] text-white text-xs font-bold hover:bg-[#5B21B6] shadow-xs cursor-pointer disabled:opacity-60"
                      >
                        {busy ? 'Saving...' : 'Acknowledge Complaint'}
                      </button>
                    </form>
                  </div>
                )}

                {/* Status Management (Pending / In Process + Remarks) */}
                <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm space-y-3">
                  <div>
                    <h3 className="text-base font-bold text-[#172554]">Update Status &amp; Remarks</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Update ticket to Pending or In Process and automatically email the student.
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
                      placeholder="Enter remarks explaining current review status..."
                      className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] shadow-xs cursor-pointer disabled:opacity-60"
                    >
                      {busy ? 'Updating...' : `Save Status as ${statusChoice}`}
                    </button>
                  </form>
                </div>

                {/* Action A: Direct Resolution */}
                <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm space-y-3">
                  <div>
                    <h3 className="text-base font-bold text-[#172554]">Action A: Mark as Resolved</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Resolves directly and sends in-app notifications to Student, Admin 1, and Management (email notifications pending backend configuration — not sent).
                    </p>
                  </div>
                  <form onSubmit={handleDirectSolve} className="space-y-3">
                    <label className="block text-xs font-semibold text-[#172554]">
                      Resolution Remarks <span className="text-rose-600">*</span>
                    </label>
                    <textarea
                      required
                      rows={3}
                      minLength={BLUEPRINT_LIMITS.resolutionDetails.min}
                      maxLength={BLUEPRINT_LIMITS.resolutionDetails.max}
                      value={resolutionText}
                      onChange={(e) => setResolutionText(e.target.value)}
                      placeholder="Enter completed resolution details..."
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 shadow-sm cursor-pointer disabled:opacity-60"
                    >
                      {busy ? 'Resolving...' : 'Mark as Resolved & Notify All Parties'}
                    </button>
                  </form>
                </div>

                {/* Action B: Forward to Management */}
                {c.approvalStatus === 'None' && (
                  <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm space-y-3">
                    <div>
                      <h3 className="text-base font-bold text-[#172554]">
                        Action B: Forward to Management
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Forward for executive review or budget authorization. Sends in-app notifications (email notifications pending backend configuration).
                      </p>
                    </div>
                    <form onSubmit={handleForwardToManagement} className="space-y-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#172554] mb-1">
                          Forwarding Reason <span className="text-rose-600">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          minLength={BLUEPRINT_LIMITS.approvalReason.min}
                          maxLength={500}
                          value={approvalReason}
                          onChange={(e) => setApprovalReason(e.target.value)}
                          placeholder="State budget estimate, infrastructure requirement, or policy review needed..."
                          className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30 focus:border-[#7C3AED]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#172554] mb-1">
                          Forwarding Remarks <span className="text-rose-600">*</span>
                        </label>
                        <textarea
                          required
                          rows={3}
                          minLength={5}
                          maxLength={BLUEPRINT_LIMITS.remarks.max}
                          value={managementRemarks}
                          onChange={(e) => setManagementRemarks(e.target.value)}
                          placeholder="Provide actionable review remarks for Management..."
                          className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30 focus:border-[#7C3AED]"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#2563EB] text-white text-sm font-semibold hover:opacity-95 shadow-sm cursor-pointer disabled:opacity-60"
                      >
                        {busy ? 'Forwarding...' : 'Forward to Management'}
                      </button>
                    </form>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <DashboardShell
      role="admin2"
      portalTitle="Admin 2 Escalations"
      welcomeSubtitle="Admin 2 Dashboard"
      userName={profile?.fullName || 'Admin 2 Coordinator'}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={(id) => {
        setSelectedComplaintId(null);
        setActiveTab(id as Admin2Tab);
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
          onSelectComplaintId={(id) => openDetail(id)}
        />
      ) : activeTab === 'approvals' || activeTab === 'forward-approved' ? (
        <div className="space-y-6">
          <div className="rounded-2xl bg-gradient-to-r from-[#4C1D95] via-[#7C3AED] to-[#2563EB] p-6 text-white shadow-md">
            <p className="text-xs font-semibold uppercase tracking-wider text-violet-200">
              Admin 2 Escalation &amp; Approval Desk
            </p>
            <h2 className="text-2xl font-extrabold tracking-tight mt-1">
              {activeTab === 'forward-approved'
                ? 'Forward Management Decisions to Admin 1'
                : 'Approval Requests Tracking'}
            </h2>
            <p className="text-xs sm:text-sm text-violet-100/90 mt-1">
              Track Management decisions and relay approved directives back to Admin 1 for execution.
            </p>
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {errorMsg}
            </div>
          )}
          {successMsg && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-700">
              {successMsg}
            </div>
          )}

          <div className="bg-white border border-slate-200/80 rounded-2xl shadow-sm overflow-hidden">
            {(activeTab === 'forward-approved' ? readyToForwardApprovals : approvals).length === 0 ? (
              <div className="p-12 text-center">
                <div className="w-12 h-12 rounded-2xl bg-violet-50 text-[#7C3AED] flex items-center justify-center mx-auto mb-3">
                  <FileSignature className="w-6 h-6" />
                </div>
                <p className="text-sm font-bold text-[#172554]">
                  {activeTab === 'forward-approved'
                    ? 'No pending Management decisions awaiting relay to Admin 1'
                    : 'No approval requests submitted yet'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200/80 bg-[#F1F5F9]/80 text-xs font-semibold text-slate-500">
                      <th className="py-3.5 px-4">Approval Request ID</th>
                      <th className="py-3.5 px-4">Ticket Number</th>
                      <th className="py-3.5 px-4">Request Date</th>
                      <th className="py-3.5 px-4">Approval Status</th>
                      <th className="py-3.5 px-4">Decision Notes</th>
                      <th className="py-3.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {(activeTab === 'forward-approved' ? readyToForwardApprovals : approvals).map(
                      (req) => (
                        <tr key={req.requestId} className="hover:bg-violet-50/40 transition-colors">
                          <td className="py-3.5 px-4 font-mono text-xs font-bold text-[#7C3AED] whitespace-nowrap">
                            {req.approvalCode}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[#2563EB] whitespace-nowrap">
                            {req.ticketNumber}
                          </td>
                          <td className="py-3.5 px-4 text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                            {formatShortDate(req.createdAt)}
                          </td>
                          <td className="py-3.5 px-4">
                            <StatusBadge status={req.status} />
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-700 max-w-xs">
                            {req.managementDecisionNotes || 'Awaiting Management review'}
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-2">
                            {(req.status === 'Approved' || req.status === 'Rejected') &&
                            !req.forwardedToAdmin1 ? (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleForwardDecision(req)}
                                className="px-3.5 py-1.5 rounded-lg bg-[#FEF3C7] text-[#172554] border border-amber-300 text-xs font-bold hover:bg-amber-200 cursor-pointer"
                              >
                                Forward to Admin 1
                              </button>
                            ) : req.forwardedToAdmin1 ? (
                              <span className="text-xs font-semibold text-emerald-600">
                                Forwarded to Admin 1
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openDetail(req.complaintId)}
                                className="px-3.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-[#7C3AED] hover:bg-violet-50 cursor-pointer"
                              >
                                View Ticket
                              </button>
                            )}
                          </td>
                        </tr>
                      )
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="rounded-2xl bg-gradient-to-r from-[#4C1D95] via-[#7C3AED] to-[#2563EB] p-6 text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-violet-200">
                Admin 2 Escalation Coordinator
              </p>
              <h2 className="text-2xl font-extrabold tracking-tight mt-1">
                {activeTab === 'dashboard'
                  ? 'Admin 2 Executive Overview'
                  : activeTab === 'received'
                    ? 'Received Complaints from Admin 1'
                    : activeTab === 'pending'
                      ? 'Pending Escalations'
                      : activeTab === 'in-process'
                        ? 'In Process Complaints'
                        : activeTab === 'solved'
                          ? 'Solved Complaints'
                          : activeTab === 'forwarded-mgmt'
                            ? 'Forwarded to Management'
                            : 'Complete Complaint History'}
              </h2>
              <p className="text-xs sm:text-sm text-violet-100/90 mt-1">
                Escalation coordination &amp; Management approval desk · Zero student PII exposure
              </p>
            </div>
            <div className="relative w-full sm:w-72 shrink-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ticket, title, category..."
                className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white text-[#172554] placeholder:text-slate-400 rounded-xl border border-white/20 shadow-sm focus:outline-none focus:ring-2 focus:ring-violet-300"
              />
            </div>
          </div>

          {activeTab === 'dashboard' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#172554] via-[#1E3A8A] to-[#2563EB] p-5 sm:p-6 text-white shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-200 border border-blue-400/30">
                <div className="pointer-events-none absolute -right-6 -top-6 w-24 h-24 rounded-full bg-white/10" />
                <div className="relative flex items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-blue-100">
                    Total Received
                  </p>
                  <span className="w-10 h-10 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                    <Inbox className="w-5 h-5" />
                  </span>
                </div>
                <p className="relative text-4xl font-extrabold text-white mt-3 tabular-nums">
                  {counts.totalReceived}
                </p>
              </div>

              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#C2410C] via-[#EA580C] to-[#F97316] p-5 sm:p-6 text-white shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-200 border border-orange-300/40">
                <div className="pointer-events-none absolute -right-6 -top-6 w-24 h-24 rounded-full bg-white/15" />
                <div className="relative flex items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-orange-50">
                    Pending
                  </p>
                  <span className="w-10 h-10 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5" />
                  </span>
                </div>
                <p className="relative text-4xl font-extrabold text-white mt-3 tabular-nums">
                  {counts.pending}
                </p>
              </div>

              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#075985] via-[#0284C7] to-[#0EA5E9] p-5 sm:p-6 text-white shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-200 border border-sky-300/40">
                <div className="pointer-events-none absolute -right-6 -top-6 w-24 h-24 rounded-full bg-white/15" />
                <div className="relative flex items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-sky-50">
                    In Process
                  </p>
                  <span className="w-10 h-10 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                    <RefreshCw className="w-5 h-5" />
                  </span>
                </div>
                <p className="relative text-4xl font-extrabold text-white mt-3 tabular-nums">
                  {counts.inProcess}
                </p>
              </div>

              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#9D174D] via-[#DB2777] to-[#EC4899] p-5 sm:p-6 text-white shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-200 border border-pink-300/40">
                <div className="pointer-events-none absolute -right-6 -top-6 w-24 h-24 rounded-full bg-white/15" />
                <div className="relative flex items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-pink-50">
                    Solved
                  </p>
                  <span className="w-10 h-10 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5" />
                  </span>
                </div>
                <p className="relative text-4xl font-extrabold text-white mt-3 tabular-nums">
                  {counts.solved}
                </p>
              </div>

              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#FEF08A] via-[#FACC15] to-[#F59E0B] p-5 sm:p-6 text-[#172554] shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-200 border border-amber-400/70 sm:col-span-2 lg:col-span-1">
                <div className="pointer-events-none absolute -right-6 -top-6 w-24 h-24 rounded-full bg-white/30" />
                <div className="relative flex items-center justify-between gap-2">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#172554]">
                    Approvals
                  </p>
                  <span className="w-10 h-10 rounded-xl bg-[#172554]/15 text-[#172554] flex items-center justify-center shrink-0">
                    <FileSignature className="w-5 h-5" />
                  </span>
                </div>
                <p className="relative text-4xl font-extrabold text-[#172554] mt-3 tabular-nums">
                  {counts.approvalCount}
                </p>
              </div>
            </div>
          )}

          {renderComplaintTable(getFilteredComplaints())}
        </div>
      )}
    </DashboardShell>
  );
};
