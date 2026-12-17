import { Timestamp } from 'firebase/firestore';

export type HodRoleType =
  | 'hod_civil'
  | 'hod_cai'
  | 'hod_cse'
  | 'hod_ece'
  | 'hod_cse_ds'
  | 'hod_eee'
  | 'hod_mechanical'
  | 'coordinator_others';

export type ActivePrivilegedRoleType = HodRoleType | 'principal' | 'management';
export type LegacyPrivilegedRoleType = 'admin1' | 'admin2';
export type PrivilegedRoleType = ActivePrivilegedRoleType | LegacyPrivilegedRoleType;
export type UserRoleType = 'student' | PrivilegedRoleType;
export type ActorRoleType = UserRoleType | 'system';
export type LoginPortalType = 'student' | ActivePrivilegedRoleType;

export const HOD_ROLES: readonly HodRoleType[] = [
  'hod_civil',
  'hod_cai',
  'hod_cse',
  'hod_ece',
  'hod_cse_ds',
  'hod_eee',
  'hod_mechanical',
  'coordinator_others',
] as const;

export const ACTIVE_PRIVILEGED_ROLES: readonly ActivePrivilegedRoleType[] = [
  ...HOD_ROLES,
  'principal',
  'management',
] as const;

export function isHodRole(role: string | null | undefined): role is HodRoleType {
  return Boolean(role && (HOD_ROLES as readonly string[]).includes(role));
}

export function isActivePrivilegedRole(
  role: string | null | undefined
): role is ActivePrivilegedRoleType {
  return Boolean(role && (ACTIVE_PRIVILEGED_ROLES as readonly string[]).includes(role));
}

export function isPrivilegedRole(role: string | null | undefined): role is PrivilegedRoleType {
  return isActivePrivilegedRole(role) || role === 'admin1' || role === 'admin2';
}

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
  | 'Civil'
  | 'CAI'
  | 'CSE'
  | 'ECE'
  | 'CSE-DS'
  | 'EEE'
  | 'Mechanical'
  | 'Others';

export type HistoricalComplaintCategory =
  | 'Classroom'
  | 'Laboratory'
  | 'Library'
  | 'Hostel'
  | 'Electrical'
  | 'Drinking Water'
  | 'Sanitation'
  | 'Infrastructure'
  | 'Transportation'
  | 'Faculty'
  | 'Other';

export type AnyComplaintCategory = ComplaintCategory | HistoricalComplaintCategory;

export const COMPLAINT_CATEGORIES: ComplaintCategory[] = [
  'Civil',
  'CAI',
  'CSE',
  'ECE',
  'CSE-DS',
  'EEE',
  'Mechanical',
  'Others',
];

export const HISTORICAL_COMPLAINT_CATEGORIES: HistoricalComplaintCategory[] = [
  'Classroom',
  'Laboratory',
  'Library',
  'Hostel',
  'Electrical',
  'Drinking Water',
  'Sanitation',
  'Infrastructure',
  'Transportation',
  'Faculty',
  'Other',
];

export const ALL_VALID_COMPLAINT_CATEGORIES: AnyComplaintCategory[] = [
  ...COMPLAINT_CATEGORIES,
  ...HISTORICAL_COMPLAINT_CATEGORIES,
];

export function isCurrentSubmissionCategory(value: string): value is ComplaintCategory {
  return (COMPLAINT_CATEGORIES as string[]).includes(value);
}

export const CATEGORY_TO_HOD_ROLE: Record<ComplaintCategory, HodRoleType> = {
  Civil: 'hod_civil',
  CAI: 'hod_cai',
  CSE: 'hod_cse',
  ECE: 'hod_ece',
  'CSE-DS': 'hod_cse_ds',
  EEE: 'hod_eee',
  Mechanical: 'hod_mechanical',
  Others: 'coordinator_others',
};

export const HOD_ROLE_TO_CATEGORY: Record<HodRoleType, ComplaintCategory> = {
  hod_civil: 'Civil',
  hod_cai: 'CAI',
  hod_cse: 'CSE',
  hod_ece: 'ECE',
  hod_cse_ds: 'CSE-DS',
  hod_eee: 'EEE',
  hod_mechanical: 'Mechanical',
  coordinator_others: 'Others',
};

export interface HodRoleMeta {
  role: HodRoleType;
  label: string;
  shortLabel: string;
  category: ComplaintCategory;
  department: string;
  designation: string;
  subtitle: string;
}

export const HOD_ROLE_META: Record<HodRoleType, HodRoleMeta> = {
  hod_civil: {
    role: 'hod_civil',
    label: 'Civil HOD',
    shortLabel: 'Civil',
    category: 'Civil',
    department: 'Civil Engineering',
    designation: 'Head of Department — Civil Engineering',
    subtitle: 'Assigned exclusively to Civil branch complaints',
  },
  hod_cai: {
    role: 'hod_cai',
    label: 'CAI HOD',
    shortLabel: 'CAI',
    category: 'CAI',
    department: 'CSE - Artificial Intelligence (CAI)',
    designation: 'Head of Department — CAI',
    subtitle: 'Assigned exclusively to CAI branch complaints',
  },
  hod_cse: {
    role: 'hod_cse',
    label: 'CSE HOD',
    shortLabel: 'CSE',
    category: 'CSE',
    department: 'Computer Science & Engineering (CSE)',
    designation: 'Head of Department — CSE',
    subtitle: 'Assigned exclusively to CSE branch complaints',
  },
  hod_ece: {
    role: 'hod_ece',
    label: 'ECE HOD',
    shortLabel: 'ECE',
    category: 'ECE',
    department: 'Electronics & Communication Engineering (ECE)',
    designation: 'Head of Department — ECE',
    subtitle: 'Assigned exclusively to ECE branch complaints',
  },
  hod_cse_ds: {
    role: 'hod_cse_ds',
    label: 'CSE-DS HOD',
    shortLabel: 'CSE-DS',
    category: 'CSE-DS',
    department: 'CSE - Data Science (CSE-DS)',
    designation: 'Head of Department — CSE-DS',
    subtitle: 'Assigned exclusively to CSE-DS branch complaints',
  },
  hod_eee: {
    role: 'hod_eee',
    label: 'EEE HOD',
    shortLabel: 'EEE',
    category: 'EEE',
    department: 'Electrical & Electronics Engineering (EEE)',
    designation: 'Head of Department — EEE',
    subtitle: 'Assigned exclusively to EEE branch complaints',
  },
  hod_mechanical: {
    role: 'hod_mechanical',
    label: 'Mechanical HOD',
    shortLabel: 'Mechanical',
    category: 'Mechanical',
    department: 'Mechanical Engineering',
    designation: 'Head of Department — Mechanical Engineering',
    subtitle: 'Assigned exclusively to Mechanical branch complaints',
  },
  coordinator_others: {
    role: 'coordinator_others',
    label: 'Others Coordinator',
    shortLabel: 'Others',
    category: 'Others',
    department: 'Campus & General Facilities',
    designation: 'Coordinator — Others & General Campus Issues',
    subtitle: 'Assigned exclusively to Others category complaints',
  },
};

export function getHodRoleForCategory(category: AnyComplaintCategory | string): HodRoleType {
  if (isCurrentSubmissionCategory(category)) {
    return CATEGORY_TO_HOD_ROLE[category];
  }
  return 'coordinator_others';
}

export function getCategoryForHodRole(role: HodRoleType): ComplaintCategory {
  return HOD_ROLE_TO_CATEGORY[role];
}

export const DEPARTMENTS = [
  'CIVIL (Civil Engineering)',
  'CAI (CSE - Artificial Intelligence)',
  'CSE (Computer Science & Engineering)',
  'ECE (Electronics & Communication)',
  'CSE-DS (CSE - Data Science)',
  'EEE (Electrical & Electronics)',
  'MECH (Mechanical Engineering)',
  'CSM (CSE - AI & Machine Learning)',
  'MBA / Administration',
  'General Campus Facilities',
];

export const ACADEMIC_YEARS = ['I Year', 'II Year', 'III Year', 'IV Year', 'PG / MBA'];
export const SECTIONS = ['A', 'B', 'C', 'D', 'NA'];

export type ComplaintStatus =
  | 'Pending'
  | 'Reopened / Pending'
  | 'Submitted'
  | 'Assigned to HOD'
  | 'Assigned to Admin 1'
  | 'Forwarded to Principal'
  | 'Forwarded to Admin 2'
  | 'Pending Management Approval'
  | 'Approved'
  | 'Rejected'
  | 'In Process'
  | 'Solved'
  | 'Resolved'
  | 'Student Confirmed'
  | 'Removed';

export type ManagedStatusValue = 'Pending' | 'In Process' | 'Solved';

export type HandlerRole =
  | HodRoleType
  | 'principal'
  | 'management'
  | 'admin1'
  | 'admin2'
  | 'resolved'
  | 'removed';

export type ApprovalStatus = 'None' | 'Pending' | 'Approved' | 'Rejected';
export type EscalationStatus = 'Not Escalated' | 'Escalated';
export type StudentConfirmationStatus =
  | 'Not Applicable'
  | 'Pending Confirmation'
  | 'Confirmed'
  | 'Reopened';

export type EmailDeliveryStatus =
  | 'Queued'
  | 'Sent'
  | 'Delivered'
  | 'Failed'
  | 'pending_free_tier';

export type HistoryStage =
  | 'Complaint Submitted'
  | 'Assigned to HOD'
  | 'Assigned to Admin 1'
  | 'HOD Viewed'
  | 'HOD Acknowledged'
  | 'HOD Review'
  | 'Admin 1 Viewed'
  | 'Admin 1 Acknowledged'
  | 'Admin 1 Review'
  | 'Automatic Escalation'
  | 'Forwarded to Principal'
  | 'Principal Acknowledged'
  | 'Principal Reply to HOD'
  | 'Forwarded to Admin 2'
  | 'Admin 2 Acknowledged'
  | 'Admin 2 Review'
  | 'Forwarded to Management'
  | 'Management Approval Requested'
  | 'Management Reply to Principal'
  | 'Management Reviewed'
  | 'Management Approved'
  | 'Management Rejected'
  | 'Approval Forwarded to Admin 1'
  | 'Status Changed to Pending'
  | 'In Process'
  | 'Solved'
  | 'Resolved'
  | 'Student Confirmed Resolution'
  | 'Complaint Reopened by Student'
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
  replyNote: { min: 3, max: 1500 },
  reopenNote: { min: 0, max: 1000 },
} as const;

export const COLLEGE_EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@sjcet\.ac\.in$/;

export function normalizeCollegeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function isValidCollegeEmail(value: string): boolean {
  const clean = normalizeCollegeEmail(value);
  return clean.length >= 14 && clean.length <= 180 && COLLEGE_EMAIL_REGEX.test(clean);
}

export const LEGAL_POLICY_VERSION = '1.1 (2025-2026)';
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
  category: AnyComplaintCategory;
  location: string;
  description: string;
  evidenceNotes: string;
  status: ComplaintStatus;
  currentHandlerRole: HandlerRole;
  assignedAdmin?: HandlerRole;
  assignedHodRole?: HodRoleType;
  assignedAt?: Timestamp | null;
  // HOD review tracking
  hodViewed?: boolean;
  hodViewedAt?: Timestamp | null;
  hodViewedByUid?: string;
  hodAcknowledged?: boolean;
  hodAcknowledgedAt?: Timestamp | null;
  hodAcknowledgedByUid?: string;
  hodRemarks?: string;
  // Legacy Admin 1/2 compatibility fields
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
  forwardedToAdmin2?: boolean;
  // Principal forwarding & instructions
  forwardedToPrincipal?: boolean;
  principalForwardReason?: string;
  principalForwardNote?: string;
  principalForwardedAt?: Timestamp | null;
  principalAcknowledged?: boolean;
  principalAcknowledgedAt?: Timestamp | null;
  principalAcknowledgedByUid?: string;
  principalRemarks?: string;
  principalReplyToHod?: string;
  principalRepliedAt?: Timestamp | null;
  // Legacy forwarding fields
  forwardingReason?: string;
  forwardingNote: string;
  forwardedAt?: Timestamp | null;
  // Management forwarding & responses
  forwardedToManagement?: boolean;
  managementForwardReason?: string;
  managementForwardRemarks?: string;
  managementForwardedAt?: Timestamp | null;
  managementReplyToPrincipal?: string;
  managementRepliedAt?: Timestamp | null;
  latestRemarks?: string;
  approvalRequestId: string;
  approvalStatus: ApprovalStatus;
  approvalForwardedToAdmin1: boolean;
  managementDecisionNotes: string;
  // Resolution & Student confirmation workflow
  resolutionDetails: string;
  resolvedByRole: '' | PrivilegedRoleType;
  resolvedByUid?: string;
  resolvedAt?: Timestamp | null;
  resolutionEventId?: string;
  studentConfirmationStatus?: StudentConfirmationStatus;
  studentConfirmedAt?: Timestamp | null;
  reopenedAt?: Timestamp | null;
  reopenCount?: number;
  studentReopenNote?: string;
  // Soft removal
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
  requestedByRole?: PrivilegedRoleType;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  managementDecisionNotes: string;
  managementReplyToPrincipal?: string;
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

export function isSolvedStatus(status: ComplaintStatus): boolean {
  return status === 'Solved' || status === 'Resolved';
}

export function isStudentConfirmedStatus(status: ComplaintStatus): boolean {
  return status === 'Student Confirmed';
}

export function isResolvedStatus(status: ComplaintStatus): boolean {
  return isSolvedStatus(status) || isStudentConfirmedStatus(status);
}

export function isAwaitingStudentConfirmation(
  complaint: Pick<ComplaintRecord, 'status' | 'studentConfirmationStatus'>
): boolean {
  return isSolvedStatus(complaint.status) && complaint.studentConfirmationStatus !== 'Confirmed';
}

export function isTerminalStatus(status: ComplaintStatus): boolean {
  return status === 'Student Confirmed' || status === 'Removed';
}

export function isClosedForEvidence(status: ComplaintStatus): boolean {
  return isTerminalStatus(status);
}

export function isPendingStatus(status: ComplaintStatus): boolean {
  return (
    status === 'Pending' ||
    status === 'Reopened / Pending' ||
    status === 'Submitted' ||
    status === 'Assigned to HOD' ||
    status === 'Assigned to Admin 1' ||
    status === 'Forwarded to Principal' ||
    status === 'Forwarded to Admin 2' ||
    status === 'Pending Management Approval' ||
    status === 'Approved' ||
    status === 'Rejected'
  );
}

export function assignedLevelLabel(
  complaint: Pick<ComplaintRecord, 'currentHandlerRole' | 'assignedAdmin' | 'status' | 'category'>
): string {
  if (complaint.status === 'Student Confirmed') {
    return 'Student Confirmed';
  }
  if (isSolvedStatus(complaint.status) || complaint.currentHandlerRole === 'resolved') {
    return 'Solved (Awaiting Student Confirmation)';
  }
  if (complaint.status === 'Removed' || complaint.currentHandlerRole === 'removed') {
    return 'Removed';
  }
  const role = complaint.currentHandlerRole || complaint.assignedAdmin;
  if (isHodRole(role)) {
    return HOD_ROLE_META[role].label;
  }
  if (role === 'principal') return 'Principal';
  if (role === 'management') return 'Management';
  if (role === 'admin1') return 'Admin 1 (Legacy)';
  if (role === 'admin2') return 'Admin 2 (Legacy)';
  return isCurrentSubmissionCategory(complaint.category)
    ? HOD_ROLE_META[getHodRoleForCategory(complaint.category)].label
    : 'Others Coordinator';
}

export function roleLabel(role: ActorRoleType | '' | null | undefined): string {
  if (!role) return 'Unassigned';
  if (isHodRole(role)) return HOD_ROLE_META[role].label;
  switch (role) {
    case 'student':
      return 'Student';
    case 'principal':
      return 'Principal';
    case 'management':
      return 'Management';
    case 'admin1':
      return 'Admin 1';
    case 'admin2':
      return 'Admin 2';
    case 'system':
      return 'BrightMove System';
    default:
      return 'Unassigned';
  }
}
