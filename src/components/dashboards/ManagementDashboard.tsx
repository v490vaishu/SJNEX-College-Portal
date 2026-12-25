import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  FileStack,
  FileSignature,
  Users,
  CheckCircle2,
  Clock,
  RefreshCw,
  BarChart3,
  Bell,
  ScrollText,
  Trash2,
  UserCog,
  Search,
  ShieldCheck,
  AlertCircle,
  ArrowLeft,
  UserPlus,
  AlertTriangle,
} from 'lucide-react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  OperationType,
} from '../../firebase/config';
import { useAuth } from '../../context/AuthContext';
import {
  ApprovalRequestRecord,
  AuditLogRecord,
  BLUEPRINT_LIMITS,
  COMPLAINT_CATEGORIES,
  ComplaintHistoryItem,
  ComplaintPrivateLink,
  ComplaintRecord,
  HOD_ROLES,
  HOD_ROLE_META,
  NotificationRecord,
  PrivilegedRoleType,
  RoleSlotRecord,
  UserProfile,
  UserRoleRecord,
  UserRoleType,
  formatShortDate,
  formatTimestamp,
  isActivePrivilegedRole,
  isCurrentSubmissionCategory,
  isHodRole,
  isPendingStatus,
  isResolvedStatus,
  isTerminalStatus,
  roleLabel,
  tsToMillis,
} from '../../types/sjnex';
import {
  ProvisionableStaffRole,
  decideApprovalRequest,
  markAllNotificationsRead,
  provisionStaffMemberByManagement,
  removeComplaintByManagement,
  replyToPrincipalByManagement,
  resolveComplaintDirectly,
  toggleNotificationRead,
  updateComplaintStatus,
  updateUserRoleByManagement,
} from '../../services/complaintService';
import {
  DashboardShell,
  NotificationsView,
  SidebarNavItem,
  StatusBadge,
  WorkflowTimeline,
} from '../common/BrandAssets';
import { ComplaintPhotoCard } from '../common/ComplaintPhotoCard';
import { fetchUserPhoto } from '../../services/photoService';
import { ManagementAnalytics } from './ManagementAnalytics';

const ManagementStudentAvatar: React.FC<{ studentUid: string; studentName: string }> = ({
  studentUid,
  studentName,
}) => {
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    void fetchUserPhoto(studentUid).then((res) => {
      if (active) setPhotoUrl(res?.photoDataUrl ?? null);
    });
    return () => {
      active = false;
    };
  }, [studentUid]);

  if (!photoUrl) return null;
  return (
    <img
      src={photoUrl}
      alt={studentName}
      className="w-12 h-12 rounded-xl object-cover border-2 border-[#D4E0F0] shadow-sm shrink-0"
    />
  );
};

type ManagementTab =
  | 'dashboard'
  | 'all-complaints'
  | 'approvals'
  | 'students'
  | 'solved'
  | 'pending'
  | 'in-process'
  | 'analytics'
  | 'notifications'
  | 'audit-logs'
  | 'remove'
  | 'staff-roles';

export const ManagementDashboard: React.FC = () => {
  const { profile, logout } = useAuth();

  const [activeTab, setActiveTab] = useState<ManagementTab>('dashboard');
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [privateLinks, setPrivateLinks] = useState<Map<string, ComplaintPrivateLink>>(new Map());
  const [approvals, setApprovals] = useState<ApprovalRequestRecord[]>([]);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [rolesList, setRolesList] = useState<UserRoleRecord[]>([]);
  const [roleSlots, setRoleSlots] = useState<Partial<Record<PrivilegedRoleType, RoleSlotRecord>>>({});
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);

  const [selectedComplaintId, setSelectedComplaintId] = useState<string | null>(null);
  const [selectedTimeline, setSelectedTimeline] = useState<ComplaintHistoryItem[]>([]);
  const [loadingTimeline, setLoadingTimeline] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [decisionNotesMap, setDecisionNotesMap] = useState<Record<string, string>>({});
  const [principalReplyText, setPrincipalReplyText] = useState('');
  const [mgmtStatusChoice, setMgmtStatusChoice] = useState<'Pending' | 'In Process'>('In Process');
  const [mgmtStatusRemarks, setMgmtStatusRemarks] = useState('');
  const [mgmtResolutionText, setMgmtResolutionText] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Soft-remove workflow state
  const [removeTargetId, setRemoveTargetId] = useState<string>('');
  const [removalReason, setRemovalReason] = useState('');
  const [confirmRemoveOpen, setConfirmRemoveOpen] = useState(false);

  // Staff provisioning form state (8 HOD/Coordinator roles or Principal when slot is unassigned)
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffRole, setStaffRole] = useState<ProvisionableStaffRole>('hod_civil');
  const [staffDepartment, setStaffDepartment] = useState(HOD_ROLE_META.hod_civil.department);
  const [staffDesignation, setStaffDesignation] = useState(HOD_ROLE_META.hod_civil.designation);

  const handleSelectStaffRole = (nextRole: ProvisionableStaffRole) => {
    setStaffRole(nextRole);
    if (isHodRole(nextRole)) {
      setStaffDepartment(HOD_ROLE_META[nextRole].department);
      setStaffDesignation(HOD_ROLE_META[nextRole].designation);
    } else {
      setStaffDepartment('Office of the Principal');
      setStaffDesignation('Principal');
    }
  };

  // Management-authorized real-time Firestore listeners (includes isolated PII collections)
  useEffect(() => {
    const unsubs = [
      onSnapshot(
        query(collection(db, 'complaints'), limit(300)),
        (snap) => {
          setComplaints(
            snap.docs
              .map((d) => d.data() as ComplaintRecord)
              .sort((a, b) => tsToMillis(b.createdAt) - tsToMillis(a.createdAt))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'complaints')
      ),
      onSnapshot(
        query(collection(db, 'complaintPrivateLinks'), limit(300)),
        (snap) => {
          const map = new Map<string, ComplaintPrivateLink>();
          snap.docs.forEach((d) => {
            const link = d.data() as ComplaintPrivateLink;
            map.set(link.complaintId, link);
          });
          setPrivateLinks(map);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'complaintPrivateLinks')
      ),
      onSnapshot(
        query(collection(db, 'approvalRequests'), limit(200)),
        (snap) => {
          setApprovals(
            snap.docs
              .map((d) => d.data() as ApprovalRequestRecord)
              .sort((a, b) => tsToMillis(b.createdAt) - tsToMillis(a.createdAt))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'approvalRequests')
      ),
      onSnapshot(
        query(collection(db, 'users'), limit(300)),
        (snap) => {
          setUsersList(
            snap.docs
              .map((d) => d.data() as UserProfile)
              .sort((a, b) => tsToMillis(b.createdAt) - tsToMillis(a.createdAt))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'users')
      ),
      onSnapshot(
        query(collection(db, 'userRoles'), limit(300)),
        (snap) => {
          setRolesList(
            snap.docs
              .map((d) => d.data() as UserRoleRecord)
              .sort((a, b) => tsToMillis(b.createdAt) - tsToMillis(a.createdAt))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'userRoles')
      ),
      onSnapshot(
        collection(db, 'roleSlots'),
        (snap) => {
          const nextSlots: Partial<Record<PrivilegedRoleType, RoleSlotRecord>> = {};
          snap.docs.forEach((d) => {
            const slot = d.data() as RoleSlotRecord;
            if (isActivePrivilegedRole(slot.role)) {
              nextSlots[slot.role] = slot;
            }
          });
          setRoleSlots(nextSlots);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'roleSlots')
      ),
      onSnapshot(
        query(
          collection(db, 'notifications'),
          where('targetRole', '==', 'management'),
          limit(100)
        ),
        (snap) => {
          setNotifications(
            snap.docs
              .map((d) => d.data() as NotificationRecord)
              .sort((a, b) => tsToMillis(b.createdAt) - tsToMillis(a.createdAt))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
      ),
      onSnapshot(
        query(collection(db, 'auditLogs'), limit(250)),
        (snap) => {
          setAuditLogs(
            snap.docs
              .map((d) => d.data() as AuditLogRecord)
              .sort((a, b) => tsToMillis(b.createdAt) - tsToMillis(a.createdAt))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'auditLogs')
      ),
    ];

    return () => {
      unsubs.forEach((u) => u());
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
        setSelectedTimeline(
          snap.docs
            .map((d) => d.data() as ComplaintHistoryItem)
            .sort((a, b) => tsToMillis(a.createdAt) - tsToMillis(b.createdAt))
        );
        setLoadingTimeline(false);
      },
      (err) => {
        setLoadingTimeline(false);
        handleFirestoreError(err, OperationType.LIST, 'complaintHistory');
      }
    );
    return unsub;
  }, [selectedComplaintId]);

  const activeComplaints = useMemo(
    () => complaints.filter((c) => !c.isRemoved),
    [complaints]
  );
  const removedComplaints = useMemo(
    () => complaints.filter((c) => c.isRemoved),
    [complaints]
  );
  const pendingApprovals = useMemo(
    () => approvals.filter((a) => a.status === 'Pending'),
    [approvals]
  );

  const counts = useMemo(() => {
    const total = activeComplaints.length;
    const solved = activeComplaints.filter((c) => isResolvedStatus(c.status)).length;
    const pending = activeComplaints.filter((c) => isPendingStatus(c.status)).length;
    const inProcess = activeComplaints.filter((c) => c.status === 'In Process').length;
    const approvalRequests = pendingApprovals.length;
    const removed = removedComplaints.length;
    return { total, solved, pending, inProcess, approvalRequests, removed };
  }, [activeComplaints, removedComplaints, pendingApprovals]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const studentDirectory = useMemo(
    () => usersList.filter((u) => u.role === 'student'),
    [usersList]
  );

  const selectedComplaint = useMemo(
    () => complaints.find((c) => c.complaintId === selectedComplaintId) ?? null,
    [complaints, selectedComplaintId]
  );

  const removeTarget = useMemo(
    () => activeComplaints.find((c) => c.complaintId === removeTargetId) ?? null,
    [activeComplaints, removeTargetId]
  );

  const handleApprovalDecision = async (
    req: ApprovalRequestRecord,
    decision: 'Approved' | 'Rejected'
  ) => {
    const complaint = complaints.find((c) => c.complaintId === req.complaintId);
    if (!complaint) return;
    const notes = decisionNotesMap[req.requestId] || '';
    if (notes.trim().length < BLUEPRINT_LIMITS.decisionNotes.min) {
      setErrorMsg(`Please enter decision notes (minimum ${BLUEPRINT_LIMITS.decisionNotes.min} characters) before deciding.`);
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await decideApprovalRequest(req.requestId, complaint, decision, notes);
      setSuccessMsg(
        `Request ${req.approvalCode} marked ${decision}. Principal and the responsible Branch HOD/Coordinator have been notified.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to record approval decision.');
    } finally {
      setBusy(false);
    }
  };

  const handleReplyToPrincipal = async (
    e: React.FormEvent,
    complaint: ComplaintRecord,
    requestId?: string
  ) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await replyToPrincipalByManagement(complaint, principalReplyText, requestId);
      setPrincipalReplyText('');
      setSuccessMsg('Directive / reply sent to Principal and recorded in the audit timeline.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send reply to Principal.');
    } finally {
      setBusy(false);
    }
  };

  const handleManagementStatusUpdate = async (e: React.FormEvent, complaint: ComplaintRecord) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await updateComplaintStatus(complaint, 'management', mgmtStatusChoice, mgmtStatusRemarks);
      setMgmtStatusRemarks('');
      setSuccessMsg(
        `Status updated to ${mgmtStatusChoice}. In-app notification sent to Student.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update complaint status.');
    } finally {
      setBusy(false);
    }
  };

  const handleManagementResolve = async (e: React.FormEvent, complaint: ComplaintRecord) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await resolveComplaintDirectly(complaint, 'management', mgmtResolutionText);
      setMgmtResolutionText('');
      setSuccessMsg(
        'Complaint marked as Solved by Management. Notifications sent to Student (for resolution confirmation), Branch HOD/Coordinator, and Principal.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to resolve complaint.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmRemoval = async () => {
    if (!removeTarget) return;
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await removeComplaintByManagement(removeTarget, removalReason);
      setSuccessMsg(
        `Ticket ${removeTarget.ticketNumber} was soft-removed from active lists. Original audit history preserved and staff notified.`
      );
      setRemoveTargetId('');
      setRemovalReason('');
      setConfirmRemoveOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to remove complaint.');
    } finally {
      setBusy(false);
    }
  };

  const handleProvisionStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (staffPassword.length < 6) {
      setErrorMsg('Initial staff password must be at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      const result = await provisionStaffMemberByManagement({
        fullName: staffName,
        email: staffEmail,
        password: staffPassword,
        role: staffRole,
        department: staffDepartment,
        designation: staffDesignation,
      });
      if (result.verificationSent) {
        setSuccessMsg(
          `Provisioned ${roleLabel(staffRole)} account for ${staffEmail} (UID: ${result.uid.slice(0, 8)}…). Verification email sent so they can sign in after verifying (remind them to check Spam/Junk or Promotions if needed).`
        );
      } else {
        setSuccessMsg(
          `Provisioned ${roleLabel(staffRole)} account for ${staffEmail} (UID: ${result.uid.slice(0, 8)}…), but the verification email could not be sent automatically. ${
            result.verificationError || 'Please ask them to sign in and tap Resend Verification Email.'
          }`
        );
      }
      setStaffName('');
      setStaffEmail('');
      setStaffPassword('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to provision staff account.');
    } finally {
      setBusy(false);
    }
  };

  const handleRoleUpdate = async (
    roleDoc: UserRoleRecord,
    newRole: UserRoleType,
    isActive: boolean
  ) => {
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await updateUserRoleByManagement(
        roleDoc.uid,
        roleDoc.email,
        roleDoc.displayName,
        newRole,
        isActive,
        true
      );
      setSuccessMsg(`Updated ${roleDoc.email} to ${roleLabel(newRole)} (${isActive ? 'Active' : 'Disabled'}).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update user role.');
    } finally {
      setBusy(false);
    }
  };

  const navItems: SidebarNavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'all-complaints', label: 'All Complaints', icon: <FileStack className="w-4 h-4" /> },
    {
      id: 'approvals',
      label: 'Approval Requests',
      icon: <FileSignature className="w-4 h-4" />,
      badgeCount: counts.approvalRequests,
    },
    { id: 'students', label: 'Student Details', icon: <Users className="w-4 h-4" /> },
    { id: 'solved', label: 'Solved Complaints', icon: <CheckCircle2 className="w-4 h-4" /> },
    { id: 'pending', label: 'Pending Complaints', icon: <Clock className="w-4 h-4" /> },
    { id: 'in-process', label: 'In Process Complaints', icon: <RefreshCw className="w-4 h-4" /> },
    { id: 'analytics', label: 'Analytics & Reports', icon: <BarChart3 className="w-4 h-4" /> },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: <Bell className="w-4 h-4" />,
      badgeCount: unreadCount,
    },
    { id: 'audit-logs', label: 'Audit Logs', icon: <ScrollText className="w-4 h-4" /> },
    { id: 'remove', label: 'Remove Complaint', icon: <Trash2 className="w-4 h-4" /> },
    { id: 'staff-roles', label: 'Staff & Roles', icon: <UserCog className="w-4 h-4" /> },
  ];

  const getFilteredComplaints = (mode: 'all' | 'solved' | 'pending' | 'in-process') => {
    let base = activeComplaints;
    if (mode === 'solved') base = activeComplaints.filter((c) => isResolvedStatus(c.status));
    if (mode === 'pending') base = activeComplaints.filter((c) => isPendingStatus(c.status));
    if (mode === 'in-process') base = activeComplaints.filter((c) => c.status === 'In Process');

    if (categoryFilter === 'Historical') {
      base = base.filter((c) => !isCurrentSubmissionCategory(c.category));
    } else if (categoryFilter !== 'All') {
      base = base.filter((c) => c.category === categoryFilter);
    }

    if (!searchQuery.trim()) return base;
    const q = searchQuery.toLowerCase();
    return base.filter((c) => {
      const link = privateLinks.get(c.complaintId);
      return (
        c.ticketNumber.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        (link?.studentName.toLowerCase().includes(q) ?? false) ||
        (link?.rollNumber.toLowerCase().includes(q) ?? false) ||
        (link?.collegeEmail.toLowerCase().includes(q) ?? false) ||
        (link?.department.toLowerCase().includes(q) ?? false)
      );
    });
  };

  const renderComplaintsTable = (rows: ComplaintRecord[]) => (
    <div className="bg-white border border-[#167DA8]/25 rounded-2xl shadow-sm overflow-hidden">
      <div className="h-1 bg-[linear-gradient(to_right,#2048B5,#167DA8,#087A45,#C49A00,#C85C16,#C9233A)]" />
      {rows.length === 0 ? (
        <div className="p-12 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#DDA800]/25 text-[#065E35] flex items-center justify-center mx-auto mb-3">
            <FileStack className="w-6 h-6" />
          </div>
          <p className="text-sm font-bold text-[#2048B5]">No complaints found</p>
          <p className="text-xs text-[#475569] mt-1">
            Live Cloud Firestore complaints and Management-only identity links appear here automatically.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#167DA8]/20 bg-[#EBF1F9] text-xs font-bold text-[#2048B5]">
                <th className="py-3.5 px-4">Ticket Number</th>
                <th className="py-3.5 px-4">Student Name</th>
                <th className="py-3.5 px-4">Roll Number</th>
                <th className="py-3.5 px-4">Department</th>
                <th className="py-3.5 px-4">Complaint Title</th>
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4">Submitted Date</th>
                <th className="py-3.5 px-4">Current Status</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {rows.map((c) => {
                const identity = privateLinks.get(c.complaintId);
                return (
                  <tr key={c.complaintId} className="hover:bg-[#167DA8]/8 transition-colors">
                    <td className="py-3.5 px-4 font-mono text-xs font-bold text-[#087A45] whitespace-nowrap">
                      {c.ticketNumber}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-[#1E293B] whitespace-nowrap">
                      {identity?.studentName || '—'}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-[#1E293B] whitespace-nowrap">
                      {identity?.rollNumber || '—'}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#475569] max-w-[140px] truncate">
                      {identity?.department || '—'}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-[#1E293B] max-w-[200px] truncate">
                      {c.title}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-medium text-[#9A430D] whitespace-nowrap">{c.category}</td>
                    <td className="py-3.5 px-4 text-xs font-mono tabular-nums text-[#475569] whitespace-nowrap">
                      {formatShortDate(c.createdAt)}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={c.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedComplaintId(c.complaintId)}
                        className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-[#2048B5] to-[#087A45] text-white text-xs font-semibold hover:from-[#087A45] hover:to-[#18378E] shadow-xs transition-all cursor-pointer whitespace-nowrap"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  const renderDetailView = (c: ComplaintRecord) => {
    const identity = privateLinks.get(c.complaintId);
    const pendingReq = approvals.find(
      (a) => a.complaintId === c.complaintId && a.status === 'Pending'
    );

    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => setSelectedComplaintId(null)}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#2048B5] hover:text-[#2048B5] hover:underline cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Management Console
        </button>

        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-[#C9233A]/10 border border-[#C9233A]/30 text-xs font-medium text-[#9B182B]">
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="p-3.5 rounded-xl bg-[#087A45]/12 border border-[#087A45]/35 text-xs font-medium text-[#065E35]">
            {successMsg}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white border border-[#167DA8]/25 rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-sm font-bold text-[#087A45]">{c.ticketNumber}</p>
                  <h2 className="text-xl font-extrabold text-[#1E293B] mt-1">{c.title}</h2>
                </div>
                <StatusBadge status={c.status} />
              </div>

              <div className="flex flex-wrap gap-3 text-xs text-[#475569]">
                <span>Category: <strong className="text-[#1E293B]">{c.category}</strong></span>
                <span aria-hidden="true">·</span>
                <span>Location: <strong className="text-[#1E293B]">{c.location}</strong></span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{formatTimestamp(c.createdAt)}</span>
              </div>

              <div className="pt-3 border-t border-[#D4E0F0]">
                <p className="text-xs font-semibold text-[#475569] mb-1">Description</p>
                <p className="text-sm text-[#1E293B] leading-relaxed whitespace-pre-wrap">{c.description}</p>
              </div>

              {c.evidenceNotes && (
                <div className="pt-3 border-t border-[#D4E0F0]">
                  <p className="text-xs font-semibold text-[#475569] mb-1">Evidence Notes</p>
                  <p className="text-sm text-[#1E293B]">{c.evidenceNotes}</p>
                </div>
              )}

              <ComplaintPhotoCard complaintId={c.complaintId} />

              {c.resolutionDetails && (
                <div className="p-4 rounded-xl bg-[#087A45]/10 border border-[#087A45]/30">
                  <p className="text-xs font-bold text-[#065E35]">Resolution Summary</p>
                  <p className="text-sm text-[#1E293B] mt-1">{c.resolutionDetails}</p>
                </div>
              )}

              {c.isRemoved && (
                <div className="p-4 rounded-xl bg-[#C9233A]/10 border border-[#C9233A]/30">
                  <p className="text-xs font-bold text-[#9B182B]">Soft-Removed by Management</p>
                  <p className="text-sm text-[#1E293B] mt-1">{c.removalReason}</p>
                </div>
              )}
            </div>

            <div className="bg-white border border-[#167DA8]/25 rounded-2xl p-6 shadow-sm">
              <h3 className="text-base font-bold text-[#2048B5] mb-4">Complete Audit Timeline</h3>
              <WorkflowTimeline events={selectedTimeline} loading={loadingTimeline} />
            </div>
          </div>

          <div className="lg:col-span-5 space-y-5">
            {/* Management-Only Student Identity Card */}
            <div className="bg-gradient-to-br from-[#2048B5] via-[#2048B5] to-[#167DA8] text-white rounded-2xl p-6 shadow-md border border-[#167DA8]/40 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-[#F2C94C]">
                  <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center">
                    <ShieldCheck className="w-4 h-4 text-[#F2C94C]" />
                  </div>
                  <h3 className="text-sm font-bold text-white">Management-Only Student Identity</h3>
                </div>
                {identity && (
                  <ManagementStudentAvatar
                    studentUid={identity.studentUid}
                    studentName={identity.studentName}
                  />
                )}
              </div>
              <p className="text-[11px] text-white/90">
                Visible only to authorized Management. Not accessible to Branch HODs, the Others Coordinator, or the Principal.
              </p>
              {identity ? (
                <dl className="grid grid-cols-2 gap-3 pt-2 text-xs">
                  <div>
                    <dt className="text-white/75">Student Name</dt>
                    <dd className="font-semibold text-white mt-0.5">{identity.studentName}</dd>
                  </div>
                  <div>
                    <dt className="text-white/75">Roll Number</dt>
                    <dd className="font-mono font-bold text-[#F2C94C] mt-0.5">{identity.rollNumber}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-white/75">College Email (@sjcet.ac.in)</dt>
                    <dd className="font-mono text-[#F2C94C] mt-0.5 break-all">{identity.collegeEmail}</dd>
                  </div>
                  {identity.loginEmail && identity.loginEmail !== identity.collegeEmail && (
                    <div className="col-span-2">
                      <dt className="text-white/75">Login Email (Personal Gmail)</dt>
                      <dd className="font-mono text-white mt-0.5 break-all">{identity.loginEmail}</dd>
                    </div>
                  )}
                  <div className="col-span-2">
                    <dt className="text-white/75">Department</dt>
                    <dd className="text-white mt-0.5">{identity.department}</dd>
                  </div>
                  <div>
                    <dt className="text-white/75">Academic Year</dt>
                    <dd className="text-white mt-0.5">{identity.academicYear}</dd>
                  </div>
                  <div>
                    <dt className="text-white/75">Section</dt>
                    <dd className="text-white mt-0.5">{identity.section}</dd>
                  </div>
                </dl>
              ) : (
                <p className="text-xs text-white/80">No linked student identity record found.</p>
              )}
            </div>

            {/* Pending Approval Action */}
            {pendingReq && (
              <div className="bg-white border-2 border-[#D4E0F0] rounded-2xl p-6 shadow-sm space-y-3">
                <h3 className="text-base font-bold text-[#065E35]">
                  Pending Approval: {pendingReq.approvalCode}
                </h3>
                <p className="text-xs text-[#334155]">
                  <strong>Principal Reason:</strong> {pendingReq.reason}
                </p>
                <textarea
                  rows={3}
                  value={decisionNotesMap[pendingReq.requestId] || ''}
                  onChange={(e) =>
                    setDecisionNotesMap((prev) => ({
                      ...prev,
                      [pendingReq.requestId]: e.target.value,
                    }))
                  }
                  placeholder="Enter mandatory Management decision notes..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#C49A00]/60 focus:outline-none focus:ring-2 focus:ring-[#D4E0F0]/50"
                />
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleApprovalDecision(pendingReq, 'Approved')}
                    className="py-2.5 px-4 rounded-xl bg-[#087A45] text-white text-xs font-bold hover:bg-[#2048B5] shadow-xs cursor-pointer disabled:opacity-60 transition-colors"
                  >
                    Approve Request
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleApprovalDecision(pendingReq, 'Rejected')}
                    className="py-2.5 px-4 rounded-xl bg-[#C9233A] text-white text-xs font-bold hover:bg-[#B01E33] shadow-xs cursor-pointer disabled:opacity-60 transition-colors"
                  >
                    Reject Request
                  </button>
                </div>
              </div>
            )}

            {/* Reply to Principal (for tickets forwarded to Principal or Management) */}
            {(c.forwardedToPrincipal || c.forwardedToManagement) && (
              <div className="bg-white border border-[#2048B5]/25 rounded-2xl overflow-hidden shadow-sm">
                <div className="h-1 bg-gradient-to-r from-[#C85C16] to-[#2048B5]" />
                <div className="p-6 space-y-3">
                  <div>
                    <h3 className="text-base font-bold text-[#9A430D]">
                      Reply / Directive to Principal
                    </h3>
                    <p className="text-xs text-[#475569] mt-0.5">
                      Send an executive instruction directly to the Principal for tracking and execution.
                    </p>
                  </div>
                  {c.managementReplyToPrincipal && (
                    <div className="p-3 rounded-xl bg-[#C85C16]/10 border border-[#C85C16]/30 text-xs text-[#1E293B]">
                      <strong className="text-[#9A430D]">Latest Management Reply:</strong>{' '}
                      {c.managementReplyToPrincipal}
                    </div>
                  )}
                  {!isTerminalStatus(c.status) && (
                    <form
                      onSubmit={(e) => void handleReplyToPrincipal(e, c, pendingReq?.requestId)}
                      className="space-y-3"
                    >
                      <textarea
                        rows={2}
                        required
                        minLength={BLUEPRINT_LIMITS.replyNote.min}
                        maxLength={BLUEPRINT_LIMITS.replyNote.max}
                        value={principalReplyText}
                        onChange={(e) => setPrincipalReplyText(e.target.value)}
                        placeholder="Enter official Management reply or guidance for the Principal..."
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#C85C16]/35 focus:outline-none focus:ring-2 focus:ring-[#C85C16]/35"
                      />
                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#C85C16] to-[#167DA8] text-white text-xs font-bold hover:from-[#167DA8] hover:to-[#087A45] shadow-xs cursor-pointer disabled:opacity-60 transition-all"
                      >
                        {busy ? 'Sending...' : 'Send Reply to Principal'}
                      </button>
                    </form>
                  )}
                </div>
              </div>
            )}

            {/* Management Executive Status Update & Direct Resolution */}
            {!isTerminalStatus(c.status) && (
              <>
                <div className="bg-white border border-[#2048B5]/20 rounded-2xl overflow-hidden shadow-sm">
                  <div className="h-1 bg-gradient-to-r from-[#C49A00] to-[#C85C16]" />
                  <div className="p-6 space-y-3">
                    <div>
                      <h3 className="text-base font-bold text-[#2048B5]">
                        Update Status &amp; Remarks
                      </h3>
                      <p className="text-xs text-[#475569] mt-0.5">
                        Set ticket to Pending or In Process with remarks and notify the student in-app.
                      </p>
                    </div>
                    <form
                      onSubmit={(e) => void handleManagementStatusUpdate(e, c)}
                      className="space-y-3"
                    >
                      <div className="grid grid-cols-2 gap-2">
                        {(['Pending', 'In Process'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setMgmtStatusChoice(st)}
                            className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                              mgmtStatusChoice === st
                                ? st === 'In Process'
                                  ? 'bg-[#C85C16] text-white border-[#C85C16] shadow-xs'
                                  : 'bg-[#DDA800] text-[#2B2000] border-[#C85C16] shadow-xs'
                                : 'bg-[#EBF1F9] text-[#334155] border-[#D4E0F0] hover:bg-[#167DA8]/10'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        required
                        value={mgmtStatusRemarks}
                        onChange={(e) => setMgmtStatusRemarks(e.target.value)}
                        placeholder="Enter Management status update remarks..."
                        className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#2048B5]/20 focus:outline-none focus:ring-2 focus:ring-[#2048B5]/25"
                      />
                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#2048B5] to-[#087A45] text-white text-xs font-semibold hover:from-[#087A45] hover:to-[#18378E] shadow-xs cursor-pointer disabled:opacity-60 transition-all"
                      >
                        {busy ? 'Updating...' : `Save Status as ${mgmtStatusChoice}`}
                      </button>
                    </form>
                  </div>
                </div>

                <div className="bg-white border border-[#087A45]/30 rounded-2xl overflow-hidden shadow-sm">
                  <div className="h-1 bg-[#087A45]" />
                  <div className="p-6 space-y-3">
                    <div>
                      <h3 className="text-base font-bold text-[#065E35]">
                        Direct Executive Resolution
                      </h3>
                      <p className="text-xs text-[#475569] mt-0.5">
                        Mark as Solved and notify Student (for confirmation), Branch HOD/Coordinator, and Principal.
                      </p>
                    </div>
                    <form
                      onSubmit={(e) => void handleManagementResolve(e, c)}
                      className="space-y-3"
                    >
                      <textarea
                        required
                        rows={3}
                        minLength={BLUEPRINT_LIMITS.resolutionDetails.min}
                        maxLength={BLUEPRINT_LIMITS.resolutionDetails.max}
                        value={mgmtResolutionText}
                        onChange={(e) => setMgmtResolutionText(e.target.value)}
                        placeholder="Enter final Management resolution remarks..."
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#087A45]/30 focus:outline-none focus:ring-2 focus:ring-[#087A45]/30"
                      />
                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full py-2.5 px-4 rounded-xl bg-[#087A45] text-white text-sm font-semibold hover:bg-[#2048B5] shadow-sm cursor-pointer disabled:opacity-60 transition-colors"
                      >
                        {busy ? 'Resolving...' : 'Mark as Solved & Notify Student'}
                      </button>
                    </form>
                  </div>
                </div>
              </>
            )}

            {/* Quick link to Remove Complaint */}
            {!c.isRemoved && (
              <div className="bg-white border border-[#C9233A]/25 rounded-2xl p-5 shadow-sm flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-[#9B182B]">Management Removal</p>
                  <p className="text-[11px] text-[#475569]">Removes ticket from active view while keeping history</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRemoveTargetId(c.complaintId);
                    setSelectedComplaintId(null);
                    setActiveTab('remove');
                  }}
                  className="px-3.5 py-2 rounded-xl border border-[#C9233A]/35 bg-[#C9233A]/8 text-[#9B182B] text-xs font-semibold hover:bg-[#C9233A] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  Remove Ticket
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <DashboardShell
      role="management"
      portalTitle="Management Executive"
      welcomeSubtitle="Management Office · SJCET (Autonomous)"
      userName={profile?.fullName || 'Management Administrator'}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={(id) => {
        setSelectedComplaintId(null);
        setErrorMsg(null);
        setSuccessMsg(null);
        setActiveTab(id as ManagementTab);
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
          onSelectComplaintId={(id) => setSelectedComplaintId(id)}
        />
      ) : activeTab === 'analytics' ? (
        <ManagementAnalytics complaints={complaints} />
      ) : activeTab === 'approvals' ? (
        <div className="space-y-6">
          <div className="rounded-2xl bg-gradient-to-r from-[#C85C16] via-[#167DA8] to-[#2048B5] p-6 text-white shadow-md border border-[#C85C16]/40">
            <p className="text-xs font-bold uppercase tracking-wider text-[#F2C94C]">
              Executive Authorization Desk
            </p>
            <h2 className="text-2xl font-extrabold tracking-tight mt-1">
              Management Approval Requests
            </h2>
            <p className="text-xs sm:text-sm text-white/90 mt-1">
              Review escalations forwarded by the Principal. Approving or rejecting records a directive and notifies the Principal and Branch HOD — complaints remain open until resolved and confirmed by the student.
            </p>
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-[#C9233A]/10 border border-[#C9233A]/30 text-xs font-medium text-[#9B182B]">
              {errorMsg}
            </div>
          )}
          {successMsg && (
            <div className="p-3.5 rounded-xl bg-[#087A45]/12 border border-[#087A45]/35 text-xs font-medium text-[#065E35]">
              {successMsg}
            </div>
          )}

          {approvals.length === 0 ? (
            <div className="bg-white border border-[#C49A00]/45 rounded-2xl p-12 text-center shadow-sm">
              <div className="w-12 h-12 rounded-2xl bg-[#DDA800]/25 text-[#065E35] flex items-center justify-center mx-auto mb-3">
                <FileSignature className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-[#2048B5]">No approval requests submitted yet</p>
            </div>
          ) : (
            <div className="space-y-4">
              {approvals.map((req) => (
                <div
                  key={req.requestId}
                  className="bg-white border border-[#C85C16]/30 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow"
                >
                  <div className="h-1 bg-gradient-to-r from-[#C49A00] via-[#C85C16] to-[#2048B5]" />
                  <div className="p-6 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono font-bold text-[#9A430D]">{req.approvalCode}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono font-semibold text-[#087A45]">{req.ticketNumber}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-[#9A430D]">{req.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums text-[#475569]">
                            {formatTimestamp(req.createdAt)}
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-[#1E293B] mt-1">{req.complaintTitle}</h3>
                      </div>
                      <StatusBadge status={req.status} />
                    </div>

                    <div className="bg-[#167DA8]/8 border border-[#167DA8]/25 rounded-xl p-4">
                      <p className="text-xs font-bold text-[#9A430D]">Principal Justification</p>
                      <p className="text-sm text-[#1E293B] mt-1">{req.reason}</p>
                    </div>

                    {req.status === 'Pending' ? (
                      <div className="space-y-3 pt-1">
                        <textarea
                          rows={2}
                          value={decisionNotesMap[req.requestId] || ''}
                          onChange={(e) =>
                            setDecisionNotesMap((prev) => ({
                              ...prev,
                              [req.requestId]: e.target.value,
                            }))
                          }
                          placeholder="Enter mandatory executive decision notes (budget sanctioned, conditions, or rejection reason)..."
                          className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#C49A00]/60 focus:outline-none focus:ring-2 focus:ring-[#D4E0F0]/50"
                        />
                        <div className="flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleApprovalDecision(req, 'Approved')}
                            className="px-4 py-2.5 rounded-xl bg-[#087A45] text-white text-xs font-bold hover:bg-[#2048B5] shadow-xs cursor-pointer disabled:opacity-60 transition-colors"
                          >
                            Approve &amp; Notify Principal
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleApprovalDecision(req, 'Rejected')}
                            className="px-4 py-2.5 rounded-xl bg-[#C9233A] text-white text-xs font-bold hover:bg-[#B01E33] shadow-xs cursor-pointer disabled:opacity-60 transition-colors"
                          >
                            Reject &amp; Notify Principal
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedComplaintId(req.complaintId)}
                            className="px-4 py-2.5 rounded-xl border border-[#2048B5]/25 bg-[#2048B5]/5 text-xs font-semibold text-[#2048B5] hover:bg-[#2048B5]/12 cursor-pointer transition-colors"
                          >
                            View Complaint &amp; Student Details
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#D4E0F0] text-xs">
                        <p className="text-[#1E293B]">
                          <strong>Decision Notes:</strong> {req.managementDecisionNotes}
                        </p>
                        <button
                          type="button"
                          onClick={() => setSelectedComplaintId(req.complaintId)}
                          className="font-semibold text-[#087A45] hover:text-[#2048B5] hover:underline cursor-pointer"
                        >
                          Inspect Ticket
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : activeTab === 'students' ? (
        <div className="space-y-6">
          <div className="rounded-2xl bg-gradient-to-r from-[#167DA8] via-[#167DA8] to-[#2048B5] p-6 text-white shadow-md border border-[#167DA8]/40">
            <p className="text-xs font-bold uppercase tracking-wider text-[#F2C94C]">
              Protected Student Identity Vault
            </p>
            <h2 className="text-2xl font-extrabold tracking-tight mt-1">
              Management-Only Student Directory
            </h2>
            <p className="text-xs sm:text-sm text-white/90 mt-1">
              Protected student records (Name, Roll Number, College Email, Department, Academic Year, Section). Phone numbers are never collected.
            </p>
          </div>
          <div className="bg-white border border-[#167DA8]/30 rounded-2xl shadow-sm overflow-hidden">
            <div className="h-1 bg-gradient-to-r from-[#167DA8] via-[#2048B5] to-[#087A45]" />
            {studentDirectory.length === 0 ? (
              <div className="p-12 text-center text-sm text-[#475569]">
                No registered student profiles found yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#167DA8]/20 bg-[#EBF1F9] text-xs font-bold text-[#2048B5]">
                      <th className="py-3.5 px-4">Student Name</th>
                      <th className="py-3.5 px-4">Roll Number</th>
                      <th className="py-3.5 px-4">College Email (@sjcet.ac.in)</th>
                      <th className="py-3.5 px-4">Login Email</th>
                      <th className="py-3.5 px-4">Department</th>
                      <th className="py-3.5 px-4">Academic Year</th>
                      <th className="py-3.5 px-4">Section</th>
                      <th className="py-3.5 px-4">Policy Consent</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {studentDirectory.map((stu) => (
                      <tr key={stu.uid} className="hover:bg-[#167DA8]/8 transition-colors">
                        <td className="py-3.5 px-4 font-semibold text-[#1E293B]">{stu.fullName}</td>
                        <td className="py-3.5 px-4 font-mono text-xs font-bold text-[#087A45]">
                          {stu.rollNumber || '—'}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[#9A430D]">
                          {stu.collegeEmail || '—'}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-[#475569]">{stu.email}</td>
                        <td className="py-3.5 px-4 text-xs text-[#334155]">{stu.department}</td>
                        <td className="py-3.5 px-4 text-xs text-[#1E293B]">{stu.academicYear || '—'}</td>
                        <td className="py-3.5 px-4 text-xs font-semibold text-[#1E293B]">{stu.section || '—'}</td>
                        <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                          {stu.privacyPolicyAccepted && stu.termsAccepted ? (
                            <span className="inline-flex flex-col">
                              <span className="font-semibold text-[#065E35]">Accepted</span>
                              <span className="text-[11px] font-mono text-[#475569]">
                                {formatShortDate(stu.policyAcceptedAt)}
                              </span>
                            </span>
                          ) : (
                            <span className="text-[#9A430D] font-semibold">Pending Re-Confirm</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : activeTab === 'audit-logs' ? (
        <div className="space-y-6">
          <div className="rounded-2xl bg-gradient-to-r from-[#2048B5] via-[#2048B5] to-[#2048B5] p-6 text-white shadow-md border border-[#2048B5]/35">
            <p className="text-xs font-bold uppercase tracking-wider text-[#F2C94C]">
              Activity History
            </p>
            <h2 className="text-2xl font-extrabold tracking-tight mt-1">
              Portal Audit Logs
            </h2>
            <p className="text-xs sm:text-sm text-white/90 mt-1">
              Permanent, read-only record of complaint updates, approvals, removals, and role changes.
            </p>
          </div>
          <div className="bg-white border border-[#2048B5]/25 rounded-2xl shadow-sm overflow-hidden">
            <div className="h-1 bg-gradient-to-r from-[#2048B5] via-[#2048B5] to-[#167DA8]" />
            {auditLogs.length === 0 ? (
              <div className="p-12 text-center text-sm text-[#475569]">
                No audit log events recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#2048B5]/15 bg-[#EBF1F9] text-xs font-bold text-[#2048B5]">
                      <th className="py-3.5 px-4">Timestamp</th>
                      <th className="py-3.5 px-4">Actor Role</th>
                      <th className="py-3.5 px-4">Action</th>
                      <th className="py-3.5 px-4">Ticket</th>
                      <th className="py-3.5 px-4">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {auditLogs.map((log) => (
                      <tr key={log.logId} className="hover:bg-[#2048B5]/5 transition-colors">
                        <td className="py-3 px-4 font-mono tabular-nums text-[#475569] whitespace-nowrap">
                          {formatTimestamp(log.createdAt)}
                        </td>
                        <td className="py-3 px-4 font-semibold text-[#1E293B] whitespace-nowrap">
                          {roleLabel(log.actorRole)}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-[#9A430D] whitespace-nowrap">
                          {log.action}
                        </td>
                        <td className="py-3 px-4 font-mono font-semibold text-[#087A45] whitespace-nowrap">
                          {log.ticketNumber || '—'}
                        </td>
                        <td className="py-3 px-4 text-[#1E293B] max-w-md">{log.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : activeTab === 'remove' ? (
        <div className="space-y-6">
          <div className="rounded-2xl bg-gradient-to-r from-[#C9233A] via-[#B01E33] to-[#2048B5] p-6 text-white shadow-md border border-[#C9233A]/40">
            <p className="text-xs font-bold uppercase tracking-wider text-[#F2C94C]">
              Management Action
            </p>
            <h2 className="text-2xl font-extrabold tracking-tight mt-1">
              Remove Complaint
            </h2>
            <p className="text-xs sm:text-sm text-white/90 mt-1">
              Soft-deletes a complaint from active student and admin queues while permanently preserving the original audit record.
            </p>
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-[#C9233A]/10 border border-[#C9233A]/30 text-xs font-medium text-[#9B182B]">
              {errorMsg}
            </div>
          )}
          {successMsg && (
            <div className="p-3.5 rounded-xl bg-[#087A45]/12 border border-[#087A45]/35 text-xs font-medium text-[#065E35]">
              {successMsg}
            </div>
          )}

          <div className="bg-white border border-[#C9233A]/25 rounded-2xl overflow-hidden shadow-sm max-w-3xl">
            <div className="h-1 bg-gradient-to-r from-[#C9233A] to-[#C85C16]" />
            <div className="p-6 space-y-5">
              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1.5">
                  1. Select Active Complaint
                </label>
                <select
                  value={removeTargetId}
                  onChange={(e) => setRemoveTargetId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#C9233A]/25 bg-white focus:outline-none focus:ring-2 focus:ring-[#C9233A]/25 focus:border-[#C9233A]"
                >
                  <option value="">— Choose a complaint to review —</option>
                  {activeComplaints.map((c) => (
                    <option key={c.complaintId} value={c.complaintId}>
                      {c.ticketNumber} — {c.title} ({c.status})
                    </option>
                  ))}
                </select>
              </div>

              {removeTarget && (
                <div className="p-4 rounded-xl bg-[#C9233A]/6 border border-[#C9233A]/20 space-y-2 text-xs">
                  <p className="font-bold text-[#9B182B]">
                    2. Review Selected Complaint: {removeTarget.ticketNumber}
                  </p>
                  <p className="text-sm font-semibold text-[#1E293B]">{removeTarget.title}</p>
                  <p className="text-[#334155]">{removeTarget.description}</p>
                  <p className="text-[#087A45] font-semibold">
                    Student: {privateLinks.get(removeTarget.complaintId)?.studentName || 'Unknown'} (
                    {privateLinks.get(removeTarget.complaintId)?.rollNumber || 'N/A'})
                  </p>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#1E293B] mb-1.5">
                  3. Mandatory Removal Reason <span className="text-[#C9233A]">*</span>
                </label>
                <textarea
                  rows={3}
                  value={removalReason}
                  onChange={(e) => setRemovalReason(e.target.value)}
                  placeholder="State the institutional reason for soft-removing this ticket (e.g., Duplicate submission, invalid test ticket)..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#C9233A]/25 focus:outline-none focus:ring-2 focus:ring-[#C9233A]/25 focus:border-[#C9233A]"
                />
              </div>

              <button
                type="button"
                disabled={!removeTarget || removalReason.trim().length < BLUEPRINT_LIMITS.removalReason.min}
                onClick={() => setConfirmRemoveOpen(true)}
                className="px-5 py-2.5 rounded-xl bg-[#C9233A] text-white text-sm font-semibold hover:bg-[#B01E33] shadow-sm transition-colors cursor-pointer disabled:opacity-50"
              >
                Proceed to Confirmation
              </button>
            </div>
          </div>

          {/* Removed Complaints Archive */}
          <div className="bg-white border border-[#C9233A]/20 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-[#D4E0F0]/85 bg-[#C9233A]/5">
              <h3 className="text-base font-bold text-[#9B182B]">
                Soft-Removed Complaints Archive ({removedComplaints.length})
              </h3>
            </div>
            {removedComplaints.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#475569]">
                No complaints have been removed.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#D4E0F0]/85 bg-[#EBF1F9] text-xs font-bold text-[#2048B5]">
                      <th className="py-3.5 px-4">Ticket</th>
                      <th className="py-3.5 px-4">Title</th>
                      <th className="py-3.5 px-4">Removal Reason</th>
                      <th className="py-3.5 px-4">Updated</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {removedComplaints.map((c) => (
                      <tr key={c.complaintId} className="hover:bg-[#C9233A]/5 transition-colors">
                        <td className="py-3 px-4 font-mono font-bold text-[#087A45]">{c.ticketNumber}</td>
                        <td className="py-3 px-4 font-semibold text-[#1E293B]">{c.title}</td>
                        <td className="py-3 px-4 text-[#9B182B] font-medium">{c.removalReason}</td>
                        <td className="py-3 px-4 font-mono tabular-nums text-[#475569]">
                          {formatTimestamp(c.updatedAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Confirmation Modal */}
          {confirmRemoveOpen && removeTarget && (
            <div className="fixed inset-0 z-50 bg-[#1E293B]/65 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="bg-white border border-[#C9233A]/30 rounded-2xl max-w-md w-full overflow-hidden shadow-2xl">
                <div className="h-1.5 bg-[#C9233A]" />
                <div className="p-6 space-y-4">
                  <div className="flex items-center gap-3 text-[#C9233A]">
                    <div className="w-10 h-10 rounded-xl bg-[#C9233A]/10 flex items-center justify-center shrink-0">
                      <AlertTriangle className="w-5 h-5" />
                    </div>
                    <h3 className="text-base font-bold text-[#1E293B]">Confirm Soft-Removal</h3>
                  </div>
                  <p className="text-sm text-[#334155]">
                    You are about to remove <strong className="font-mono text-[#087A45]">{removeTarget.ticketNumber}</strong> from active queues. Its audit trail will remain intact, and the responsible Branch HOD/Coordinator &amp; Principal (where forwarded) will be notified.
                  </p>
                  <div className="p-3.5 rounded-xl bg-[#EBF1F9] border border-[#167DA8]/25 text-xs text-[#1E293B]">
                    <strong>Recorded Reason:</strong> {removalReason}
                  </div>
                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setConfirmRemoveOpen(false)}
                      className="px-4 py-2 rounded-xl border border-[#D4E0F0] text-xs font-semibold text-[#1E293B] hover:bg-[#EBF1F9] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleConfirmRemoval()}
                      className="px-4 py-2 rounded-xl bg-[#C9233A] text-white text-xs font-bold hover:bg-[#B01E33] shadow-xs cursor-pointer disabled:opacity-60"
                    >
                      {busy ? 'Removing...' : 'Confirm Soft-Remove'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : activeTab === 'staff-roles' ? (
        <div className="space-y-6">
          <div className="rounded-2xl bg-gradient-to-r from-[#2048B5] via-[#C85C16] to-[#2048B5] p-6 text-white shadow-md border border-[#167DA8]/35">
            <p className="text-xs font-bold uppercase tracking-wider text-[#F2C94C]">
              Single-Account Role Slots
            </p>
            <h2 className="text-2xl font-extrabold tracking-tight mt-1">
              Authorized Role Slots &amp; Staff Control
            </h2>
            <p className="text-xs sm:text-sm text-white/90 mt-1">
              Each Branch HOD/Coordinator, Principal, and Management slot holds one verified account at a time.
            </p>
          </div>

          {/* Live Singleton Role Slots Status (8 HOD/Coordinator + Principal + Management) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
            {(
              [
                ...HOD_ROLES.map((r, i) => {
                  const cardGradients = [
                    'bg-[linear-gradient(135deg,#167DA8_0%,#2196C4_100%)]',
                    'bg-[linear-gradient(135deg,#2048B5_0%,#2F5ED4_100%)]',
                    'bg-[linear-gradient(135deg,#087A45_0%,#0E9657_100%)]',
                    'bg-[linear-gradient(135deg,#C85C16_0%,#DE7224_100%)]',
                    'bg-[linear-gradient(135deg,#167DA8_0%,#2048B5_100%)]',
                    'bg-[linear-gradient(135deg,#087A45_0%,#167DA8_100%)]',
                    'bg-[linear-gradient(135deg,#2048B5_0%,#087A45_100%)]',
                    'bg-[linear-gradient(135deg,#C9233A_0%,#DF344C_100%)]',
                  ];
                  return {
                    id: r as PrivilegedRoleType,
                    title: HOD_ROLE_META[r].label,
                    route: `/${r === 'coordinator_others' ? 'others-coordinator' : `${HOD_ROLE_META[r].shortLabel.toLowerCase()}-hod`}-login`,
                    cardBg: cardGradients[i % cardGradients.length],
                  };
                }),
                {
                  id: 'principal' as PrivilegedRoleType,
                  title: 'Principal',
                  route: '/principal-login',
                  cardBg: 'bg-[linear-gradient(135deg,#087A45_0%,#2048B5_100%)]',
                },
                {
                  id: 'management' as PrivilegedRoleType,
                  title: 'Management',
                  route: '/management-login',
                  cardBg: 'bg-[linear-gradient(135deg,#C85C16_0%,#C9233A_100%)]',
                },
              ]
            ).map((item) => {
              const slot = roleSlots[item.id];
              return (
                <div
                  key={item.id}
                  className={`rounded-2xl ${item.cardBg} text-white border border-white/25 overflow-hidden shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all`}
                >
                  <div className="p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-extrabold uppercase tracking-wider text-white truncate">
                        {item.title}
                      </p>
                      <span
                        className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-md shrink-0 ${
                          slot
                            ? 'bg-white text-[#065E35]'
                            : 'bg-[#DDA800] text-[#2B2000]'
                        }`}
                      >
                        {slot ? 'LOCKED (1/1)' : 'VACANT (0/1)'}
                      </span>
                    </div>
                    {slot ? (
                      <div className="mt-2.5 space-y-0.5 text-xs">
                        <p className="font-bold text-white truncate">{slot.activeDisplayName}</p>
                        <p className="font-mono text-[11px] text-[#F2C94C] break-all">{slot.activeEmail}</p>
                      </div>
                    ) : (
                      <div className="mt-2.5 text-[11px] text-white/92 leading-relaxed">
                        Vacant slot. Claim via{' '}
                        <span className="font-mono font-bold text-[#F2C94C]">{item.route}</span> or form below.
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-[#C9233A]/10 border border-[#C9233A]/30 text-xs font-medium text-[#9B182B] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-[#C9233A]" />
              <span>{errorMsg}</span>
            </div>
          )}
          {successMsg && (
            <div className="p-3.5 rounded-xl bg-[#087A45]/12 border border-[#087A45]/35 text-xs font-medium text-[#065E35] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#087A45]" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Provision Initial Vacant Branch HOD/Coordinator or Principal Account */}
            <div className="lg:col-span-5 bg-white border border-[#2048B5]/20 rounded-2xl overflow-hidden shadow-sm">
              <div className="h-1 bg-gradient-to-r from-[#2048B5] to-[#167DA8]" />
              <div className="p-6 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#2048B5] to-[#167DA8] text-white flex items-center justify-center shrink-0">
                    <UserPlus className="w-4 h-4" />
                  </div>
                  <h3 className="text-base font-bold text-[#2048B5]">Initialize Vacant Authority Slot</h3>
                </div>
                <p className="text-xs text-[#475569] leading-relaxed">
                  Provision an <strong>unassigned</strong> Branch HOD/Coordinator or Principal slot. Once a slot is locked, duplicate accounts for that role are strictly blocked by Firestore Security Rules.
                </p>

                <form onSubmit={handleProvisionStaff} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      value={staffName}
                      onChange={(e) => setStaffName(e.target.value)}
                      placeholder="e.g., Dr. K. Ramesh"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#2048B5]/20 focus:outline-none focus:ring-2 focus:ring-[#2048B5]/25 focus:border-[#2048B5]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">Authority Email</label>
                    <input
                      type="email"
                      required
                      value={staffEmail}
                      onChange={(e) => setStaffEmail(e.target.value)}
                      placeholder="hod.cse@sjcet.ac.in"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#2048B5]/20 focus:outline-none focus:ring-2 focus:ring-[#2048B5]/25 focus:border-[#2048B5]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">Initial Password</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={staffPassword}
                      onChange={(e) => setStaffPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#2048B5]/20 focus:outline-none focus:ring-2 focus:ring-[#2048B5]/25 focus:border-[#2048B5]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#1E293B] mb-1">Authorized Role Slot</label>
                      <select
                        value={staffRole}
                        onChange={(e) => handleSelectStaffRole(e.target.value as ProvisionableStaffRole)}
                        className="w-full px-3 py-2.5 text-sm rounded-xl border border-[#2048B5]/20 bg-white focus:outline-none focus:ring-2 focus:ring-[#2048B5]/25"
                      >
                        {HOD_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {HOD_ROLE_META[r].label} {roleSlots[r] ? '(Locked)' : '(Vacant)'}
                          </option>
                        ))}
                        <option value="principal">
                          Principal {roleSlots.principal ? '(Locked)' : '(Vacant)'}
                        </option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#1E293B] mb-1">Department</label>
                      <input
                        type="text"
                        value={staffDepartment}
                        onChange={(e) => setStaffDepartment(e.target.value)}
                        className="w-full px-3 py-2.5 text-sm rounded-xl border border-[#2048B5]/20 bg-white focus:outline-none focus:ring-2 focus:ring-[#2048B5]/25"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">Designation</label>
                    <input
                      type="text"
                      value={staffDesignation}
                      onChange={(e) => setStaffDesignation(e.target.value)}
                      placeholder="e.g., Head of Department"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#2048B5]/20 focus:outline-none focus:ring-2 focus:ring-[#2048B5]/25"
                    />
                  </div>
                  {roleSlots[staffRole] && (
                    <p className="text-xs text-[#9A430D] bg-[#DDA800]/20 border border-[#C49A00]/60 rounded-xl p-3">
                      {roleLabel(staffRole)} is already locked to{' '}
                      <span className="font-mono font-bold">{roleSlots[staffRole]?.activeEmail}</span>.
                      Multiple accounts cannot be created for this role.
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={busy || Boolean(roleSlots[staffRole])}
                    className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#2048B5] to-[#087A45] text-white text-sm font-bold hover:from-[#087A45] hover:to-[#18378E] shadow-sm transition-all cursor-pointer disabled:opacity-50"
                  >
                    {busy
                      ? 'Initializing Slot...'
                      : roleSlots[staffRole]
                        ? `${roleLabel(staffRole)} Slot Already Locked`
                        : `Initialize ${roleLabel(staffRole)} Account`}
                  </button>
                </form>
              </div>
            </div>

            {/* Existing Roles & Firebase Status */}
            <div className="lg:col-span-7 space-y-5">
              <div className="bg-white border border-[#167DA8]/25 rounded-2xl shadow-sm overflow-hidden">
                <div className="h-1 bg-gradient-to-r from-[#167DA8] to-[#2048B5]" />
                <div className="px-6 py-4 border-b border-[#D4E0F0]/85">
                  <h3 className="text-base font-bold text-[#2048B5]">
                    Registered Accounts &amp; Role Assignments ({rolesList.length})
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#167DA8]/20 bg-[#EBF1F9] text-xs font-bold text-[#2048B5]">
                        <th className="py-3.5 px-4">User</th>
                        <th className="py-3.5 px-4">Assigned Role</th>
                        <th className="py-3.5 px-4">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {rolesList.map((r) => {
                        const isActiveSlotOwner =
                          r.role !== 'student' && roleSlots[r.role]?.activeUid === r.uid;
                        return (
                          <tr key={r.uid} className="hover:bg-[#167DA8]/8 transition-colors">
                            <td className="py-3 px-4">
                              <p className="font-semibold text-[#1E293B]">{r.displayName}</p>
                              <p className="font-mono text-[#475569]">{r.email}</p>
                            </td>
                            <td className="py-3 px-4">
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#167DA8]/14 border border-[#167DA8]/35 font-bold text-[#0F5F82]">
                                {roleLabel(r.role)}
                                {isActiveSlotOwner && (
                                  <span className="text-[10px] font-mono text-[#065E35]">
                                    · Slot Owner
                                  </span>
                                )}
                              </span>
                            </td>
                            <td className="py-3 px-4">
                              {isActiveSlotOwner && r.role === 'management' ? (
                                <span className="px-3 py-1.5 rounded-lg font-semibold bg-[#DDA800]/22 text-[#065E35] border border-[#C49A00]/60">
                                  Protected Active
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleRoleUpdate(r, r.role, !r.isActive)}
                                  className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                                    r.isActive
                                      ? 'bg-[#087A45]/12 text-[#065E35] border border-[#087A45]/35'
                                      : 'bg-[#C9233A]/10 text-[#9B182B] border border-[#C9233A]/30'
                                  }`}
                                >
                                  {r.isActive ? 'Active' : 'Disabled'}
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-gradient-to-r from-[#087A45] to-[#2048B5] text-white rounded-2xl p-5 shadow-sm border border-[#087A45]/40 text-xs space-y-2">
                <p className="font-bold text-[#F2C94C]">Official College Contact</p>
                <p className="text-white/95">
                  St. Johns College of Engineering &amp; Technology (Autonomous)
                </p>
                <p className="text-white/95">
                  Yerrakota, Yemmiganur – 518360, Kurnool District, Andhra Pradesh
                </p>
                <p className="text-white/95">
                  Email: <a href="mailto:principal@sjcet.ac.in" className="underline font-semibold">principal@sjcet.ac.in</a> · Phone: +91-9963623801
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Dashboard Overview & Status-Filtered Complaint Views */
        <div className="space-y-6">
          <div className="rounded-2xl bg-[linear-gradient(135deg,#C85C16_0%,#DE7224_48%,#C9233A_100%)] p-6 text-white shadow-md border border-white/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#F2C94C]">
                Management Office · Complaint Review
              </p>
              <h2 className="text-2xl font-extrabold tracking-tight mt-1">
                {activeTab === 'dashboard'
                  ? 'Management Executive Dashboard'
                  : activeTab === 'all-complaints'
                    ? 'All Active Complaints'
                    : activeTab === 'solved'
                      ? 'Solved Complaints'
                      : activeTab === 'pending'
                        ? 'Pending Complaints'
                        : 'In Process Complaints'}
              </h2>
              <p className="text-xs sm:text-sm text-white/90 mt-1">
                St. Johns College of Engineering &amp; Technology (Autonomous) · College-Wide Review
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 w-full sm:w-auto shrink-0">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter by category"
                className="px-3.5 py-2.5 text-sm bg-white text-[#1E293B] font-semibold rounded-xl border border-white/25 shadow-sm focus:outline-none focus:ring-2 focus:ring-[#D4E0F0]"
              >
                <option value="All">All Categories</option>
                {COMPLAINT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
                <option value="Historical">Historical Categories</option>
              </select>
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-[#2048B5]/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search ticket, student name, roll no..."
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white text-[#1E293B] placeholder:text-slate-400 rounded-xl border border-white/25 shadow-sm focus:outline-none focus:ring-2 focus:ring-[#D4E0F0]"
                />
              </div>
            </div>
          </div>

          {activeTab === 'dashboard' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="relative overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#2048B5_0%,#2F5ED4_100%)] text-white shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 p-5 sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-white/90">
                    Total Complaints
                  </p>
                  <span className="w-11 h-11 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                    <FileStack className="w-5 h-5" />
                  </span>
                </div>
                <p className="text-4xl font-extrabold text-white mt-3 tabular-nums">
                  {counts.total}
                </p>
              </div>

              <div className="relative overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#087A45_0%,#0E9657_100%)] text-white shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 p-5 sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-white/90">
                    Solved
                  </p>
                  <span className="w-11 h-11 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5" />
                  </span>
                </div>
                <p className="text-4xl font-extrabold text-white mt-3 tabular-nums">
                  {counts.solved}
                </p>
              </div>

              <div className="relative overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#C49A00_0%,#DDA800_100%)] text-[#2B2000] shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 p-5 sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#382A00]">
                    Pending
                  </p>
                  <span className="w-11 h-11 rounded-xl bg-[#2B2000]/12 text-[#2B2000] flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5" />
                  </span>
                </div>
                <p className="text-4xl font-extrabold text-[#2B2000] mt-3 tabular-nums">
                  {counts.pending}
                </p>
              </div>

              <div className="relative overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#C85C16_0%,#DE7224_100%)] text-white shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 p-5 sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-white/90">
                    In Process
                  </p>
                  <span className="w-11 h-11 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                    <RefreshCw className="w-5 h-5" />
                  </span>
                </div>
                <p className="text-4xl font-extrabold text-white mt-3 tabular-nums">
                  {counts.inProcess}
                </p>
              </div>

              <div className="relative overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#167DA8_0%,#2196C4_100%)] text-white shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 p-5 sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-white/90">
                    Approvals
                  </p>
                  <span className="w-11 h-11 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                    <FileSignature className="w-5 h-5" />
                  </span>
                </div>
                <p className="text-4xl font-extrabold text-white mt-3 tabular-nums">
                  {counts.approvalRequests}
                </p>
              </div>

              <div className="relative overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#C9233A_0%,#DF344C_100%)] text-white shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 p-5 sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-white/90">
                    Removed
                  </p>
                  <span className="w-11 h-11 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                    <Trash2 className="w-5 h-5" />
                  </span>
                </div>
                <p className="text-4xl font-extrabold text-white mt-3 tabular-nums">
                  {counts.removed}
                </p>
              </div>
            </div>
          )}

          {renderComplaintsTable(
            getFilteredComplaints(
              activeTab === 'solved'
                ? 'solved'
                : activeTab === 'pending'
                  ? 'pending'
                  : activeTab === 'in-process'
                    ? 'in-process'
                    : 'all'
            )
          )}
        </div>
      )}
    </DashboardShell>
  );
};
