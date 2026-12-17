import {
  ActivePrivilegedRoleType,
  UserRoleType,
  isHodRole,
  roleLabel,
} from '../types/sjnex';

export interface EmailTemplatePayload {
  templateName: string;
  subject: string;
  bodyText: string;
  recipientRole: UserRoleType;
  recipientLabel: string;
}

const PROHIBITED_ADMIN_PATTERNS: RegExp[] = [
  /student\s*name\s*:/i,
  /roll\s*number\s*:/i,
  /college\s*email\s*:/i,
  /student\s*email\s*:/i,
  /phone\s*number\s*:/i,
  /student\s*address\s*:/i,
  /[a-zA-Z0-9._%+-]+@sjcet\.ac\.in/i,
];

/**
 * Hard runtime PII barrier: guarantees HOD/Coordinator and Principal email payloads
 * NEVER contain student personal identity information.
 */
export function assertPrivacySafeAdminEmail(
  recipientRole: UserRoleType,
  subject: string,
  bodyText: string
): void {
  if (recipientRole === 'student' || recipientRole === 'management') {
    return;
  }
  const combined = `${subject}\n${bodyText}`;
  for (const pattern of PROHIBITED_ADMIN_PATTERNS) {
    if (pattern.test(combined)) {
      throw new Error(
        `Privacy violation blocked: prohibited student identity pattern detected in ${recipientRole} email.`
      );
    }
  }
}

export function formatEmailDateTime(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  }).format(date);
}

// =============================================================================
// 1. COMPLAINT SUBMISSION (Student + Respective Branch HOD/Coordinator)
// =============================================================================

export function buildStudentRegistrationEmail(params: {
  ticketId: string;
  subject: string;
  category: string;
  assignedAuthorityLabel: string;
}): EmailTemplatePayload {
  return {
    templateName: 'STUDENT_COMPLAINT_REGISTERED',
    recipientRole: 'student',
    recipientLabel: `Registered Student (${params.ticketId})`,
    subject: 'BrightMove – Your Complaint Has Been Registered Successfully',
    bodyText: `Dear Student,

Thank you for approaching BrightMove – Smart College Grievance Management & Resolution System.

Your complaint has been successfully registered.

Ticket ID: ${params.ticketId}

Category / Branch: ${params.category}

Complaint Subject: ${params.subject}

Current Status: Pending

Your complaint has been routed to ${params.assignedAuthorityLabel} for review.

You can track your complaint through your BrightMove Student Dashboard.

Regards,
BrightMove Administration Team`,
  };
}

export function buildHodNewComplaintEmail(params: {
  recipientRole: ActivePrivilegedRoleType;
  ticketId: string;
  subject: string;
  category: string;
  location: string;
  description: string;
  dateTime?: string;
}): EmailTemplatePayload {
  const authority = roleLabel(params.recipientRole);
  const payload: EmailTemplatePayload = {
    templateName: 'HOD_NEW_COMPLAINT_ASSIGNED',
    recipientRole: params.recipientRole,
    recipientLabel: `Registered ${authority}`,
    subject: `BrightMove – New ${params.category} Complaint Assigned (${params.ticketId})`,
    bodyText: `Dear ${authority},

A new complaint ticket under the ${params.category} category has been assigned to you for review.

Ticket ID: ${params.ticketId}

Complaint Subject: ${params.subject}

Category / Branch: ${params.category}

Location: ${params.location}

Complaint Details: ${params.description}

Current Status: Pending

Assigned Date: ${params.dateTime || formatEmailDateTime()}

Action Required: Please review and acknowledge this ticket in your BrightMove ${authority} Dashboard.

Regards,
BrightMove Grievance Management System`,
  };
  assertPrivacySafeAdminEmail(payload.recipientRole, payload.subject, payload.bodyText);
  return payload;
}

// =============================================================================
// 2. ACKNOWLEDGEMENT & STATUS CHANGE
// =============================================================================

export function buildStudentAcknowledgementEmail(params: {
  ticketId: string;
  authorityLabel: string;
}): EmailTemplatePayload {
  return {
    templateName: 'STUDENT_COMPLAINT_ACKNOWLEDGED',
    recipientRole: 'student',
    recipientLabel: `Registered Student (${params.ticketId})`,
    subject: `BrightMove – Your Complaint Has Been Acknowledged (${params.ticketId})`,
    bodyText: `Dear Student,

Your complaint has been reviewed and acknowledged by ${params.authorityLabel}.

Ticket ID: ${params.ticketId}

Your complaint has been accepted for further processing.

You can track updates directly inside your BrightMove Student Dashboard.

Regards,
BrightMove Administration Team`,
  };
}

export function buildStudentStatusUpdateEmail(params: {
  ticketId: string;
  status: string;
  authorityLabel: string;
  remarks: string;
}): EmailTemplatePayload {
  return {
    templateName: 'STUDENT_STATUS_UPDATED',
    recipientRole: 'student',
    recipientLabel: `Registered Student (${params.ticketId})`,
    subject: `BrightMove – Complaint Status Updated to ${params.status} (${params.ticketId})`,
    bodyText: `Dear Student,

The status of your complaint has been updated by ${params.authorityLabel}.

Ticket ID: ${params.ticketId}

Current Status: ${params.status}

Remarks: ${params.remarks}

Thank you for your patience.

Regards,
BrightMove Administration Team`,
  };
}

// =============================================================================
// 3. HOD FORWARD TO PRINCIPAL & PRINCIPAL REPLY TO HOD
// =============================================================================

export function buildPrincipalForwardEmail(params: {
  ticketId: string;
  subject: string;
  category: string;
  forwardedByLabel: string;
  status: string;
  reason: string;
  remarks: string;
  forwardedDate?: string;
}): EmailTemplatePayload {
  const payload: EmailTemplatePayload = {
    templateName: 'PRINCIPAL_COMPLAINT_FORWARDED',
    recipientRole: 'principal',
    recipientLabel: 'Registered Principal',
    subject: `BrightMove – Ticket Forwarded to Principal (${params.ticketId})`,
    bodyText: `Dear Principal,

A complaint ticket has been forwarded by ${params.forwardedByLabel} for your review and instructions.

Ticket ID: ${params.ticketId}

Category / Branch: ${params.category}

Complaint Subject: ${params.subject}

Current Status: ${params.status}

Forwarding Reason: ${params.reason}

Additional Remarks: ${params.remarks}

Forwarded Date: ${params.forwardedDate || formatEmailDateTime()}

Action Required: Please review and respond in your BrightMove Principal Dashboard.

Regards,
BrightMove Grievance Management System`,
  };
  assertPrivacySafeAdminEmail(payload.recipientRole, payload.subject, payload.bodyText);
  return payload;
}

export function buildPrincipalInstructionToHodEmail(params: {
  hodRole: ActivePrivilegedRoleType;
  ticketId: string;
  subject: string;
  instruction: string;
}): EmailTemplatePayload {
  const hodName = roleLabel(params.hodRole);
  const payload: EmailTemplatePayload = {
    templateName: 'HOD_PRINCIPAL_INSTRUCTION',
    recipientRole: params.hodRole,
    recipientLabel: `Registered ${hodName}`,
    subject: `BrightMove – Principal Instructions Received (${params.ticketId})`,
    bodyText: `Dear ${hodName},

The Principal has added a reply and instructions for the forwarded complaint below.

Ticket ID: ${params.ticketId}

Complaint Subject: ${params.subject}

Principal Instructions: ${params.instruction}

Please take the necessary follow-up action in your BrightMove ${hodName} Dashboard.

Regards,
BrightMove Grievance Management System`,
  };
  assertPrivacySafeAdminEmail(payload.recipientRole, payload.subject, payload.bodyText);
  return payload;
}

// =============================================================================
// 4. PRINCIPAL TO MANAGEMENT FORWARDING & MANAGEMENT RESPONSE
// =============================================================================

export function buildManagementForwardEmail(params: {
  ticketId: string;
  subject: string;
  category: string;
  description: string;
  status: string;
  remarks: string;
  forwardingDate?: string;
}): EmailTemplatePayload {
  return {
    templateName: 'MANAGEMENT_COMPLAINT_FORWARDED',
    recipientRole: 'management',
    recipientLabel: 'Registered Management',
    subject: `BrightMove – Matter Forwarded by Principal (${params.ticketId})`,
    bodyText: `Dear Management Team,

A grievance has been escalated by the Principal for Management review and decision.

Ticket ID: ${params.ticketId}

Category / Branch: ${params.category}

Complaint Subject: ${params.subject}

Complaint Details: ${params.description}

Current Status: ${params.status}

Forwarded By: Principal

Forwarding Date: ${params.forwardingDate || formatEmailDateTime()}

Forwarding Remarks: ${params.remarks}

Action Required: Please review, respond, or issue an approval decision in your BrightMove Management Dashboard.

Regards,
BrightMove Grievance Management System`,
  };
}

export function buildPrincipalManagementResponseEmail(params: {
  ticketId: string;
  subject: string;
  decisionOrReply: string;
  notes: string;
}): EmailTemplatePayload {
  const payload: EmailTemplatePayload = {
    templateName: 'PRINCIPAL_MANAGEMENT_RESPONSE',
    recipientRole: 'principal',
    recipientLabel: 'Registered Principal',
    subject: `BrightMove – Management Response Recorded (${params.ticketId})`,
    bodyText: `Dear Principal,

Management has responded to the escalated grievance below.

Ticket ID: ${params.ticketId}

Complaint Subject: ${params.subject}

Management Action: ${params.decisionOrReply}

Response Details: ${params.notes}

Regards,
BrightMove Grievance Management System`,
  };
  assertPrivacySafeAdminEmail(payload.recipientRole, payload.subject, payload.bodyText);
  return payload;
}

// =============================================================================
// 5. MARKED SOLVED & STUDENT CONFIRMATION / REOPENING TEMPLATES
// =============================================================================

export function buildSolvedNotificationEmails(params: {
  ticketId: string;
  subject: string;
  resolverRoleLabel: string;
  responsibleHodRole: ActivePrivilegedRoleType;
  remarks: string;
  resolutionDate?: string;
}): {
  studentEmail: EmailTemplatePayload;
  hodEmail: EmailTemplatePayload;
} {
  const dateStr = params.resolutionDate || formatEmailDateTime();

  const studentEmail: EmailTemplatePayload = {
    templateName: 'STUDENT_COMPLAINT_SOLVED',
    recipientRole: 'student',
    recipientLabel: `Registered Student (${params.ticketId})`,
    subject: `BrightMove – Complaint Marked Solved: Please Confirm Resolution (${params.ticketId})`,
    bodyText: `Dear Student,

Your complaint has been marked as Solved by ${params.resolverRoleLabel}.

Ticket ID: ${params.ticketId}

Complaint Subject: ${params.subject}

Current Status: Solved

Resolution Remarks: ${params.remarks}

Resolution Date: ${dateStr}

Next Step Required:
Please sign in to your BrightMove Student Dashboard and confirm:
- "Complaint successfully resolved." OR
- "Complaint still not yet resolved. Please look into it."

Regards,
BrightMove Administration Team`,
  };

  const hodLabel = isHodRole(params.responsibleHodRole)
    ? roleLabel(params.responsibleHodRole)
    : 'Branch HOD / Coordinator';

  const hodEmail: EmailTemplatePayload = {
    templateName: 'HOD_COMPLAINT_SOLVED_NOTICE',
    recipientRole: params.responsibleHodRole,
    recipientLabel: `Registered ${hodLabel}`,
    subject: `BrightMove – Ticket Marked Solved (${params.ticketId})`,
    bodyText: `Dear ${hodLabel},

The complaint ticket below has been marked as Solved and is awaiting Student Resolution Confirmation.

Ticket ID: ${params.ticketId}

Complaint Subject: ${params.subject}

Resolved By: ${params.resolverRoleLabel}

Resolution Remarks: ${params.remarks}

Resolution Date: ${dateStr}

Regards,
BrightMove Grievance Management System`,
  };
  assertPrivacySafeAdminEmail(hodEmail.recipientRole, hodEmail.subject, hodEmail.bodyText);

  return { studentEmail, hodEmail };
}

export function buildStudentConfirmationEmail(params: {
  recipientRole: ActivePrivilegedRoleType;
  ticketId: string;
  subject: string;
  confirmedAt?: string;
}): EmailTemplatePayload {
  const authority = roleLabel(params.recipientRole);
  const payload: EmailTemplatePayload = {
    templateName: 'AUTHORITY_STUDENT_CONFIRMED',
    recipientRole: params.recipientRole,
    recipientLabel: `Registered ${authority}`,
    subject: `BrightMove – Student Confirmed Resolution (${params.ticketId})`,
    bodyText: `Dear ${authority},

The student has confirmed that the complaint below has been resolved successfully. The ticket is now closed as Student Confirmed.

Ticket ID: ${params.ticketId}

Complaint Subject: ${params.subject}

Confirmed Date: ${params.confirmedAt || formatEmailDateTime()}

Regards,
BrightMove Grievance Management System`,
  };
  assertPrivacySafeAdminEmail(payload.recipientRole, payload.subject, payload.bodyText);
  return payload;
}

export function buildStudentReopenEmail(params: {
  recipientRole: ActivePrivilegedRoleType;
  ticketId: string;
  subject: string;
  category: string;
  studentNote: string;
  reopenCount: number;
}): EmailTemplatePayload {
  const authority = roleLabel(params.recipientRole);
  const payload: EmailTemplatePayload = {
    templateName: 'AUTHORITY_COMPLAINT_REOPENED',
    recipientRole: params.recipientRole,
    recipientLabel: `Registered ${authority}`,
    subject: `BrightMove – Complaint Reopened by Student (${params.ticketId})`,
    bodyText: `Dear ${authority},

The student indicated that the complaint below is still not yet resolved and has reopened the same ticket for further action.

Ticket ID: ${params.ticketId} (Preserved — Reopen #${params.reopenCount})

Category / Branch: ${params.category}

Complaint Subject: ${params.subject}

Updated Status: Reopened / Pending

Student Response: ${params.studentNote}

Action Required: Please review the full prior history and address this reopened ticket promptly in your BrightMove dashboard.

Regards,
BrightMove Grievance Management System`,
  };
  assertPrivacySafeAdminEmail(payload.recipientRole, payload.subject, payload.bodyText);
  return payload;
}
