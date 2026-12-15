import { Timestamp } from 'firebase/firestore';

export type UserRoleType = 'student' | 'admin1' | 'admin2' | 'management';
export type PrivilegedRoleType = 'admin1' | 'admin2' | 'management';
export type ActorRoleType = UserRoleType | 'system';
export type LoginPortalType = UserRoleType;

export interface RoleSlotRecord {
  role: PrivilegedRoleType;
  activeUid: string;
  activeEmail: string;
  activeDisplayName: string;
  transferVersion: number;
  previousUid: string;
  previousEmail: string;
  lastTransferAuditId: string;
  assignedByUid: string;
  assignedAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type ComplaintCategory =
  | 'Classroom'
  | 'Laboratory'
  | 'Library'
  | 'Hostel'
  | 'Electrical'
  | 'Drinking Water'
  | 'Sanitation'
  | 'Infrastructure'
  | 'Transportation'
  | 'Other';

export const COMPLAINT_CATEGORIES: ComplaintCategory[] = [
  'Classroom',
  'Laboratory',
  'Library',
  'Hostel',
  'Electrical',
  'Drinking Water',
  'Sanitation',
  'Infrastructure',
  'Transportation',
  'Other',
];

export const DEPARTMENTS = [
  'CSE (Computer Science & Engineering)',
  'CAI (CSE - Artificial Intelligence)',
  'CSM (CSE - AI & Machine Learning)',
  'CSD (CSE - Data Science)',
  'ECE (Electronics & Communication)',
  'EEE (Electrical & Electronics)',
  'MECH (Mechanical Engineering)',
  'CIVIL (Civil Engineering)',
  'MBA / Administration',
  'General Campus Facilities',
];

export const ACADEMIC_YEARS = ['I Year', 'II Year', 'III Year', 'IV Year', 'PG / MBA'];
export const SECTIONS = ['A', 'B', 'C', 'D', 'NA'];

export type ComplaintStatus =
  | 'Pending'
  | 'Submitted'
  | 'Assigned to Admin 1'
  | 'Forwarded to Admin 2'
  | 'Pending Management Approval'
  | 'Approved'
  | 'Rejected'
  | 'In Process'
  | 'Resolved'
  | 'Solved'
  | 'Removed';

export type ManagedStatusValue = 'Pending' | 'In Process' | 'Resolved';

export type HandlerRole = 'admin1' | 'admin2' | 'management' | 'resolved' | 'removed';
export type ApprovalStatus = 'None' | 'Pending' | 'Approved' | 'Rejected';
export type EscalationStatus = 'Not Escalated' | 'Escalated';
export type EmailDeliveryStatus =
  | 'Queued'
  | 'Sent'
  | 'Delivered'
  | 'Failed'
  | 'pending_free_tier';

export type HistoryStage =
  | 'Complaint Submitted'
  | 'Assigned to Admin 1'
  | 'Admin 1 Viewed'
  | 'Admin 1 Acknowledged'
  | 'Admin 1 Review'
  | 'Automatic Escalation'
  | 'Forwarded to Admin 2'
  | 'Admin 2 Acknowledged'
  | 'Admin 2 Review'
  | 'Forwarded to Management'
  | 'Management Approval Requested'
  | 'Management Reviewed'
  | 'Management Approved'
  | 'Management Rejected'
  | 'Approval Forwarded to Admin 1'
  | 'Status Changed to Pending'
  | 'In Process'
  | 'Resolved'
  | 'Solved'
  | 'Email Notification Queued'
  | 'Removed';

export const ESCALATION_WINDOW_HOURS = 72;
export const ESCALATION_WINDOW_MS = ESCALATION_WINDOW_HOURS * 60 * 60 * 1000;

export const BLUEPRINT_LIMITS = {
  fullName: { min: 2, max: 120 },
  email: { min: 5, max: 180 },
  rollNumber: { min: 2, max: 40 },
  department: { min: 1, max: 80 },
  academicYear: { min: 1, max: 30 },
  section: { min: 1, max: 20 },
  designation: { min: 0, max: 80 },
  title: { min: 5, max: 150 },
  location: { min: 2, max: 120 },
  description: { min: 15, max: 3000 },
  evidenceNotes: { min: 0, max: 1500 },
  forwardingNote: { min: 5, max: 1000 },
  forwardingReason: { min: 5, max: 500 },
  remarks: { min: 0, max: 1500 },
  resolutionDetails: { min: 10, max: 2000 },
  approvalReason: { min: 10, max: 1500 },
  decisionNotes: { min: 5, max: 1500 },
  removalReason: { min: 5, max: 1000 },
} as const;

export const COLLEGE_EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@sjcet\.ac\.in$/;

export function normalizeCollegeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function isValidCollegeEmail(value: string): boolean {
  const clean = normalizeCollegeEmail(value);
  return clean.length >= 14 && clean.length <= 180 && COLLEGE_EMAIL_REGEX.test(clean);
}

export const LEGAL_POLICY_VERSION = '1.0 (2025-2026)';
export type LegalPageType = 'privacy' | 'terms';

export const PHOTO_LIMITS = {
  profileMaxChars: 120000,
  complaintMaxChars: 260000,
  fileNameMax: 120,
} as const;

export interface UserPhotoRecord {
  uid: string;
  photoDataUrl: string;
  fileName: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ComplaintPhotoRecord {
  complaintId: string;
  studentUid: string;
  photoDataUrl: string;
  fileName: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  collegeEmail: string;
  rollNumber: string;
  department: string;
  academicYear: string;
  section: string;
  designation: string;
  role: UserRoleType;
  privacyPolicyAccepted?: boolean;
  termsAccepted?: boolean;
  policyAcceptedAt?: Timestamp | null;
  policyVersion?: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface UserRoleRecord {
  uid: string;
  role: UserRoleType;
  email: string;
  displayName: string;
  isActive: boolean;
  assignedBy: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ComplaintRecord {
  complaintId: string;
  ticketNumber: string;
  studentUid: string;
  title: string;
  category: ComplaintCategory;
  location: string;
  description: string;
  evidenceNotes: string;
  status: ComplaintStatus;
  currentHandlerRole: HandlerRole;
  assignedAdmin?: HandlerRole;
  assignedAt?: Timestamp | null;
  admin1Viewed?: boolean;
  admin1ViewedAt?: Timestamp | null;
  admin1ViewedByUid?: string;
  admin1ViewedByEmail?: string;
  adminAcknowledged?: boolean;
  adminAcknowledgedAt?: Timestamp | null;
  adminAcknowledgedByUid?: string;
  adminAcknowledgedByEmail?: string;
  admin1Remarks?: string;
  admin2Acknowledged?: boolean;
  admin2AcknowledgedAt?: Timestamp | null;
  admin2AcknowledgedByUid?: string;
  admin2Remarks?: string;
  escalationStatus?: EscalationStatus;
  escalatedAt?: Timestamp | null;
  escalationReason?: string;
  escalationEventId?: string;
  forwardedToAdmin2: boolean;
  forwardingReason?: string;
  forwardingNote: string;
  forwardedAt?: Timestamp | null;
  forwardedToManagement?: boolean;
  managementForwardReason?: string;
  managementForwardRemarks?: string;
  managementForwardedAt?: Timestamp | null;
  latestRemarks?: string;
  approvalRequestId: string;
  approvalStatus: ApprovalStatus;
  approvalForwardedToAdmin1: boolean;
  managementDecisionNotes: string;
  resolutionDetails: string;
  resolvedByRole: '' | 'admin1' | 'admin2' | 'management';
  resolvedByUid?: string;
  resolvedAt?: Timestamp | null;
  resolutionEventId?: string;
  isRemoved: boolean;
  removalReason: string;
  removedByUid: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ComplaintPrivateLink {
  complaintId: string;
  ticketNumber: string;
  studentUid: string;
  studentName: string;
  rollNumber: string;
  loginEmail?: string;
  collegeEmail: string;
  department: string;
  academicYear: string;
  section: string;
  createdAt: Timestamp | null;
}

export interface ComplaintHistoryItem {
  historyId: string;
  eventId?: string;
  complaintId: string;
  ticketNumber: string;
  studentUid: string;
  stage: HistoryStage;
  eventType?: string;
  previousValue?: string;
  newValue?: string;
  actorRole: ActorRoleType;
  actorUid: string;
  note: string;
  remarks?: string;
  createdAt: Timestamp | null;
}

export interface ApprovalRequestRecord {
  requestId: string;
  approvalCode: string;
  complaintId: string;
  ticketNumber: string;
  complaintTitle: string;
  category: string;
  requestedByUid: string;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  managementDecisionNotes: string;
  decidedByUid: string;
  forwardedToAdmin1: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface NotificationRecord {
  notificationId: string;
  targetRole: UserRoleType;
  targetUid: string;
  complaintId: string;
  ticketNumber: string;
  eventType: string;
  title: string;
  message: string;
  isRead: boolean;
  createdByUid: string;
  createdAt: Timestamp | null;
}

export interface AuditLogRecord {
  logId: string;
  actorUid: string;
  actorRole: ActorRoleType;
  action: string;
  targetType: 'complaint' | 'approval' | 'role' | 'email' | 'system';
  targetId: string;
  ticketNumber: string;
  details: string;
  createdAt: Timestamp | null;
}

export interface EmailLogRecord {
  emailLogId: string;
  eventId?: string;
  complaintId: string;
  ticketNumber: string;
  recipientRole: UserRoleType;
  recipientLabel: string;
  subject: string;
  templateName: string;
  bodyPreview: string;
  deliveryStatus: EmailDeliveryStatus;
  reason: string;
  retryCount?: number;
  providerMessageId?: string;
  createdByUid: string;
  createdAt: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface EmailQueueJobRecord {
  jobId: string;
  eventId: string;
  eventType: string;
  complaintId: string;
  ticketNumber: string;
  recipientRole: UserRoleType;
  recipientLabel: string;
  templateName: string;
  subject: string;
  bodyText: string;
  deliveryStatus: 'Queued' | 'Sent' | 'Delivered' | 'Failed';
  retryCount: number;
  maxRetries: number;
  providerName: string;
  providerMessageId: string;
  lastError: string;
  createdByUid: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
  sentAt?: Timestamp | null;
  deliveredAt?: Timestamp | null;
  nextRetryAt?: Timestamp | null;
}

export function formatTimestamp(ts: Timestamp | null | undefined): string {
  if (!ts) return 'Just now';
  try {
    const date = typeof ts.toDate === 'function' ? ts.toDate() : new Date();
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(date);
  } catch {
    return '—';
  }
}

export function formatShortDate(ts: Timestamp | null | undefined): string {
  if (!ts) return '—';
  try {
    const date = typeof ts.toDate === 'function' ? ts.toDate() : new Date();
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(date);
  } catch {
    return '—';
  }
}

export function tsToMillis(ts: Timestamp | null | undefined): number {
  if (!ts) return 0;
  try {
    return typeof ts.toMillis === 'function' ? ts.toMillis() : 0;
  } catch {
    return 0;
  }
}

export function isResolvedStatus(status: ComplaintStatus): boolean {
  return status === 'Resolved' || status === 'Solved';
}

export function isTerminalStatus(status: ComplaintStatus): boolean {
  return isResolvedStatus(status) || status === 'Removed';
}

export function isPendingStatus(status: ComplaintStatus): boolean {
  return (
    status === 'Pending' ||
    status === 'Submitted' ||
    status === 'Assigned to Admin 1' ||
    status === 'Forwarded to Admin 2' ||
    status === 'Pending Management Approval' ||
    status === 'Approved' ||
    status === 'Rejected'
  );
}

export function assignedLevelLabel(complaint: Pick<ComplaintRecord, 'currentHandlerRole' | 'assignedAdmin' | 'status'>): string {
  if (isResolvedStatus(complaint.status) || complaint.currentHandlerRole === 'resolved') {
    return 'Resolved';
  }
  if (complaint.status === 'Removed' || complaint.currentHandlerRole === 'removed') {
    return 'Removed';
  }
  const role = complaint.assignedAdmin || complaint.currentHandlerRole;
  if (role === 'admin1') return 'Admin 1';
  if (role === 'admin2') return 'Admin 2';
  if (role === 'management') return 'Management';
  return 'Admin 1';
}

export function roleLabel(role: ActorRoleType | ''): string {
  switch (role) {
    case 'student':
      return 'Student';
    case 'admin1':
      return 'Admin 1';
    case 'admin2':
      return 'Admin 2';
    case 'management':
      return 'Management';
    case 'system':
      return 'SJNEX System';
    default:
      return 'Unassigned';
  }
}
