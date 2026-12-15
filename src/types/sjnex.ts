import { Timestamp } from 'firebase/firestore';

export type UserRoleType = 'student' | 'admin1' | 'admin2' | 'management';
export type PrivilegedRoleType = 'admin1' | 'admin2' | 'management';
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
  | 'Submitted'
  | 'Assigned to Admin 1'
  | 'Forwarded to Admin 2'
  | 'Pending Management Approval'
  | 'Approved'
  | 'Rejected'
  | 'In Process'
  | 'Solved'
  | 'Removed';

export type HandlerRole = 'admin1' | 'admin2' | 'management' | 'resolved' | 'removed';
export type ApprovalStatus = 'None' | 'Pending' | 'Approved' | 'Rejected';

export type HistoryStage =
  | 'Complaint Submitted'
  | 'Admin 1 Review'
  | 'Forwarded to Admin 2'
  | 'Admin 2 Review'
  | 'Management Approval Requested'
  | 'Management Approved'
  | 'Management Rejected'
  | 'Approval Forwarded to Admin 1'
  | 'In Process'
  | 'Solved'
  | 'Removed';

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
  forwardedToAdmin2: boolean;
  forwardingNote: string;
  approvalRequestId: string;
  approvalStatus: ApprovalStatus;
  approvalForwardedToAdmin1: boolean;
  managementDecisionNotes: string;
  resolutionDetails: string;
  resolvedByRole: '' | 'admin1' | 'admin2' | 'management';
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
  complaintId: string;
  ticketNumber: string;
  studentUid: string;
  stage: HistoryStage;
  actorRole: UserRoleType;
  actorUid: string;
  note: string;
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
  actorRole: UserRoleType;
  action: string;
  targetType: 'complaint' | 'approval' | 'role' | 'system';
  targetId: string;
  ticketNumber: string;
  details: string;
  createdAt: Timestamp | null;
}

export interface EmailLogRecord {
  emailLogId: string;
  complaintId: string;
  ticketNumber: string;
  recipientRole: UserRoleType;
  recipientLabel: string;
  subject: string;
  templateName: string;
  bodyPreview: string;
  deliveryStatus: 'pending_free_tier';
  reason: string;
  createdByUid: string;
  createdAt: Timestamp | null;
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

export function isPendingStatus(status: ComplaintStatus): boolean {
  return (
    status === 'Submitted' ||
    status === 'Assigned to Admin 1' ||
    status === 'Forwarded to Admin 2' ||
    status === 'Pending Management Approval' ||
    status === 'Approved' ||
    status === 'Rejected'
  );
}

export function roleLabel(role: UserRoleType | ''): string {
  switch (role) {
    case 'student':
      return 'Student';
    case 'admin1':
      return 'Admin 1';
    case 'admin2':
      return 'Admin 2';
    case 'management':
      return 'Management';
    default:
      return 'Unassigned';
  }
}
