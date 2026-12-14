import React, { useEffect, useMemo, useState } from 'react';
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
} from 'lucide-react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../firebase/config';
import { useAuth } from '../../context/AuthContext';
import {
  BLUEPRINT_LIMITS,
  ComplaintHistoryItem,
  ComplaintRecord,
  NotificationRecord,
  formatShortDate,
  formatTimestamp,
  isPendingStatus,
  tsToMillis,
} from '../../types/sjnex';
import {
  forwardComplaintToAdmin2,
  markAllNotificationsRead,
  markComplaintInProcess,
  resolveComplaintDirectly,
  toggleNotificationRead,
} from '../../services/complaintService';
import {
  DashboardShell,
  NotificationsView,
  SidebarNavItem,
  StatusBadge,
  WorkflowTimeline,
} from '../common/BrandAssets';
import { ComplaintPhotoCard } from '../common/ComplaintPhotoCard';

type Admin1Tab =
  | 'dashboard'
  | 'new'
  | 'all'
  | 'pending'
  | 'in-process'
  | 'solved'
  | 'forward'
  | 'notifications'
  | 'history';

export const Admin1Dashboard: React.FC = () => {
  const { profile, logout } = useAuth();

  const [activeTab, setActiveTab] = useState<Admin1Tab>('dashboard');
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [selectedComplaintId, setSelectedComplaintId] = useState<string | null>(null);
  const [selectedTimeline, setSelectedTimeline] = useState<ComplaintHistoryItem[]>([]);
  const [loadingTimeline, setLoadingTimeline] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [resolutionText, setResolutionText] = useState('');
  const [inProcessNote, setInProcessNote] = useState('');
  const [forwardNote, setForwardNote] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Privacy-safe subscriptions: NEVER touches `users` or `complaintPrivateLinks`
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

    const notifQ = query(
      collection(db, 'notifications'),
      where('targetRole', '==', 'admin1'),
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
  }, []);

  // Load selected complaint timeline (zero PII)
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
        handleFirestoreError(err, OperationType.LIST, 'complaintHistory');
      }
    );
    return unsub;
  }, [selectedComplaintId]);

  const counts = useMemo(() => {
    const total = complaints.length;
    const newCount = complaints.filter(
      (c) => c.status === 'Assigned to Admin 1' || c.status === 'Submitted'
    ).length;
    const pending = complaints.filter((c) => isPendingStatus(c.status)).length;
    const inProcess = complaints.filter((c) => c.status === 'In Process').length;
    const solved = complaints.filter((c) => c.status === 'Solved').length;
    return { total, newCount, pending, inProcess, solved };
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
    setResolutionText('');
    setInProcessNote('');
    setForwardNote('');
    setActionError(null);
    setActionSuccess(null);
  };

  const getFilteredList = (tab: Admin1Tab): ComplaintRecord[] => {
    let base = complaints;
    if (tab === 'new') {
      base = complaints.filter(
        (c) => c.status === 'Assigned to Admin 1' || c.status === 'Submitted'
      );
    } else if (tab === 'pending') {
      base = complaints.filter((c) => isPendingStatus(c.status));
    } else if (tab === 'in-process') {
      base = complaints.filter((c) => c.status === 'In Process');
    } else if (tab === 'solved') {
      base = complaints.filter((c) => c.status === 'Solved');
    } else if (tab === 'forward') {
      base = complaints.filter(
        (c) =>
          c.status !== 'Solved' &&
          c.status !== 'Removed' &&
          c.currentHandlerRole === 'admin1' &&
          !c.forwardedToAdmin2
      );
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

  const handleMarkInProcess = async () => {
    if (!selectedComplaint) return;
    setActionBusy(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      await markComplaintInProcess(selectedComplaint, 'admin1', inProcessNote);
      setInProcessNote('');
      setActionSuccess('Complaint status updated to In Process.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update status.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleDirectSolve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedComplaint) return;
    setActionBusy(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      await resolveComplaintDirectly(selectedComplaint, 'admin1', resolutionText);
      setResolutionText('');
      setActionSuccess(
        'Complaint marked as Solved. Notifications dispatched to Student, Admin 2, and Management.'
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to resolve complaint.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleForwardToAdmin2 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedComplaint) return;
    setActionBusy(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      await forwardComplaintToAdmin2(selectedComplaint, forwardNote);
      setForwardNote('');
      setActionSuccess('Complaint forwarded to Admin 2 with notification logged.');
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
      label: 'New Complaints',
      icon: <Inbox className="w-4 h-4" />,
      badgeCount: counts.newCount,
    },
    { id: 'all', label: 'All Assigned Complaints', icon: <FolderOpen className="w-4 h-4" /> },
    { id: 'pending', label: 'Pending', icon: <Clock className="w-4 h-4" /> },
    { id: 'in-process', label: 'In Process', icon: <RefreshCw className="w-4 h-4" /> },
    { id: 'solved', label: 'Solved', icon: <CheckCircle2 className="w-4 h-4" /> },
    { id: 'forward', label: 'Forward to Admin 2', icon: <Send className="w-4 h-4" /> },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: <Bell className="w-4 h-4" />,
      badgeCount: unreadCount,
    },
    { id: 'history', label: 'Complaint History', icon: <History className="w-4 h-4" /> },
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
            All records reflect live privacy-safe Firestore data.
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
                  <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">{c.category}</td>
                  <td className="py-3.5 px-4 text-xs text-slate-700 max-w-[160px] truncate">
                    {c.location}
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
                      onClick={() => openComplaintDetail(c.complaintId)}
                      className="px-3.5 py-1.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#172554] shadow-xs transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Inspect & Act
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

  // Complaint Details & Workflow Action Workspace
  const renderDetailView = (c: ComplaintRecord) => {
    const isTerminal = c.status === 'Solved' || c.status === 'Removed';
    const canAdmin1Act =
      !isTerminal &&
      (c.currentHandlerRole === 'admin1' ||
        c.status === 'Assigned to Admin 1' ||
        c.status === 'In Process' ||
        c.approvalForwardedToAdmin1);

    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => setSelectedComplaintId(null)}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F766E] hover:text-[#172554] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Complaint List
        </button>

        {/* Privacy Notice Banner */}
        <div className="bg-gradient-to-r from-[#172554] to-[#0F766E] text-white rounded-2xl p-4 shadow-sm flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-white/10 text-[#FEF3C7] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <p className="text-xs text-teal-50 leading-relaxed">
            <strong className="text-[#FEF3C7]">Privacy-Enforced Admin 1 View:</strong> Student personal identity (name, roll number, email) is strictly isolated by Firestore Security Rules and never loaded on this console.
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
          {/* Left: Details + Timeline */}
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
                <span>Category: <strong className="text-[#172554]">{c.category}</strong></span>
                <span aria-hidden="true">·</span>
                <span>Location: <strong className="text-[#172554]">{c.location}</strong></span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{formatTimestamp(c.createdAt)}</span>
              </div>

              <div className="pt-3 border-t border-slate-100">
                <h3 className="text-xs font-semibold text-slate-500 mb-1.5">Full Complaint Description</h3>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">{c.description}</p>
              </div>

              {c.evidenceNotes && (
                <div className="pt-3 border-t border-slate-100">
                  <h3 className="text-xs font-semibold text-slate-500 mb-1.5">Evidence Notes</h3>
                  <p className="text-sm text-slate-700 leading-relaxed">{c.evidenceNotes}</p>
                </div>
              )}

              <ComplaintPhotoCard complaintId={c.complaintId} />

              {c.approvalForwardedToAdmin1 && c.managementDecisionNotes && (
                <div className="p-4 rounded-xl bg-[#FEF3C7]/70 border border-amber-300/70">
                  <p className="text-xs font-bold text-[#172554]">
                    Management Decision Forwarded via Admin 2 ({c.approvalStatus})
                  </p>
                  <p className="text-sm text-slate-700 mt-1">{c.managementDecisionNotes}</p>
                </div>
              )}

              {c.resolutionDetails && (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                  <p className="text-xs font-bold text-emerald-700">Recorded Resolution</p>
                  <p className="text-sm text-slate-700 mt-1">{c.resolutionDetails}</p>
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm">
              <h3 className="text-base font-bold text-[#172554] mb-4">Workflow Timeline</h3>
              <WorkflowTimeline events={selectedTimeline} loading={loadingTimeline} />
            </div>
          </div>

          {/* Right: Admin 1 Actions */}
          <div className="lg:col-span-5 space-y-5">
            {isTerminal ? (
              <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm">
                <h3 className="text-base font-bold text-[#172554]">Ticket Closed</h3>
                <p className="text-sm text-slate-500 mt-1">
                  This complaint has reached a terminal state ({c.status}) and is locked against further edits.
                </p>
              </div>
            ) : !canAdmin1Act ? (
              <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm">
                <h3 className="text-base font-bold text-[#172554]">Currently With {c.currentHandlerRole.toUpperCase()}</h3>
                <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
                  This ticket has been forwarded to Admin 2 / Management. Once Management approves and Admin 2 forwards the decision back, Admin 1 execution actions will re-activate automatically.
                </p>
              </div>
            ) : (
              <>
                {/* Action 1: Direct Resolution */}
                <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm space-y-4">
                  <div>
                    <h3 className="text-base font-bold text-[#172554]">Action 1: Directly Solve</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Move to In Process while working, then record resolution details to mark as Solved and notify Student, Admin 2, and Management.
                    </p>
                  </div>

                  {c.status !== 'In Process' && (
                    <div className="pb-4 border-b border-slate-100 space-y-2.5">
                      <input
                        type="text"
                        value={inProcessNote}
                        onChange={(e) => setInProcessNote(e.target.value)}
                        placeholder="Optional progress note (e.g., Electrician assigned to Block B)"
                        className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
                      />
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => void handleMarkInProcess()}
                        className="w-full py-2.5 px-4 rounded-xl bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] shadow-xs transition-colors cursor-pointer disabled:opacity-60"
                      >
                        Mark as In Process
                      </button>
                    </div>
                  )}

                  <form onSubmit={handleDirectSolve} className="space-y-3">
                    <label className="block text-xs font-semibold text-[#172554]">
                      Resolution Details <span className="text-rose-600">*</span>
                    </label>
                    <textarea
                      required
                      rows={4}
                      minLength={BLUEPRINT_LIMITS.resolutionDetails.min}
                      maxLength={BLUEPRINT_LIMITS.resolutionDetails.max}
                      value={resolutionText}
                      onChange={(e) => setResolutionText(e.target.value)}
                      placeholder="Describe the concrete action taken to resolve this complaint..."
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                    />
                    <button
                      type="submit"
                      disabled={actionBusy}
                      className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 shadow-sm transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {actionBusy ? 'Saving...' : 'Mark as Solved & Notify All'}
                    </button>
                  </form>
                </div>

                {/* Action 2: Forward to Admin 2 */}
                {!c.forwardedToAdmin2 && (
                  <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm space-y-3">
                    <div>
                      <h3 className="text-base font-bold text-[#172554]">Action 2: Forward to Admin 2</h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Escalate when higher departmental authority or Management approval is required.
                      </p>
                    </div>
                    <form onSubmit={handleForwardToAdmin2} className="space-y-3">
                      <label className="block text-xs font-semibold text-[#172554]">
                        Forwarding Note <span className="text-rose-600">*</span>
                      </label>
                      <textarea
                        required
                        rows={3}
                        minLength={BLUEPRINT_LIMITS.forwardingNote.min}
                        maxLength={BLUEPRINT_LIMITS.forwardingNote.max}
                        value={forwardNote}
                        onChange={(e) => setForwardNote(e.target.value)}
                        placeholder="Explain why this ticket requires Admin 2 review..."
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
                      />
                      <button
                        type="submit"
                        disabled={actionBusy}
                        className="w-full py-2.5 px-4 rounded-xl bg-[#172554] text-white text-sm font-semibold hover:bg-[#0F766E] shadow-sm transition-colors cursor-pointer disabled:opacity-60"
                      >
                        {actionBusy ? 'Forwarding...' : 'Forward to Admin 2'}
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
      role="admin1"
      portalTitle="Admin 1 Operations"
      welcomeSubtitle="Admin 1 Dashboard"
      userName={profile?.fullName || 'Admin 1 Officer'}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={(id) => {
        setSelectedComplaintId(null);
        setActiveTab(id as Admin1Tab);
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
                Admin 1 Operations Desk
              </p>
              <h2 className="text-2xl font-extrabold tracking-tight mt-1">
                {activeTab === 'dashboard'
                  ? 'Admin 1 Overview'
                  : activeTab === 'new'
                    ? 'New Complaints'
                    : activeTab === 'all'
                      ? 'All Assigned Complaints'
                      : activeTab === 'pending'
                        ? 'Pending Complaints'
                        : activeTab === 'in-process'
                          ? 'In Process Complaints'
                          : activeTab === 'solved'
                            ? 'Solved Complaints'
                            : activeTab === 'forward'
                              ? 'Ready to Forward to Admin 2'
                              : 'Complaint History'}
              </h2>
              <p className="text-xs sm:text-sm text-teal-100/90 mt-1">
                First-level operations desk · Student identity strictly hidden by Firestore rules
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
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#172554] via-[#1E3A8A] to-[#1D4ED8] p-5 sm:p-6 text-white shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-200 border border-blue-400/30">
                <div className="pointer-events-none absolute -right-6 -top-6 w-24 h-24 rounded-full bg-white/10" />
                <div className="relative flex items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-blue-100">
                    Total Complaints
                  </p>
                  <span className="w-10 h-10 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                    <FolderKanban className="w-5 h-5" />
                  </span>
                </div>
                <p className="relative text-4xl font-extrabold text-white mt-3 tabular-nums">
                  {counts.total}
                </p>
              </div>

              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#991B1B] via-[#DC2626] to-[#EF4444] p-5 sm:p-6 text-white shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-200 border border-red-300/40">
                <div className="pointer-events-none absolute -right-6 -top-6 w-24 h-24 rounded-full bg-white/15" />
                <div className="relative flex items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-red-50">
                    New Intake
                  </p>
                  <span className="w-10 h-10 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                    <Inbox className="w-5 h-5" />
                  </span>
                </div>
                <p className="relative text-4xl font-extrabold text-white mt-3 tabular-nums">
                  {counts.newCount}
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

              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#9D174D] via-[#DB2777] to-[#EC4899] p-5 sm:p-6 text-white shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-200 border border-pink-300/40 sm:col-span-2 lg:col-span-1">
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
            </div>
          )}

          {renderTable(
            getFilteredList(activeTab),
            activeTab === 'new'
              ? 'No new complaints awaiting intake.'
              : activeTab === 'forward'
                ? 'No unforwarded active complaints available.'
                : 'No complaints in this view yet.'
          )}
        </div>
      )}
    </DashboardShell>
  );
};
