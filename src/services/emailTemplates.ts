import { UserRoleType } from '../types/sjnex';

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
 * Hard runtime PII barrier: guarantees Admin 1 and Admin 2 email payloads
 * NEVER contain student personal identity information.
 */
export function assertPrivacySafeAdminEmail(
  recipientRole: UserRoleType,
  subject: string,
  bodyText: string
): void {
  if (recipientRole !== 'admin1' && recipientRole !== 'admin2') {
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
// 1. COMPLAINT REGISTRATION (Student Email 1 + Admin 1 Privacy-Safe Alert)
// =============================================================================

export function buildStudentRegistrationEmail(params: {
  ticketId: string;
  subject: string;
}): EmailTemplatePayload {
  return {
    templateName: 'STUDENT_EMAIL_1_REGISTRATION',
    recipientRole: 'student',
    recipientLabel: `Registered Student (${params.ticketId})`,
    subject: 'SJNEX – Your Complaint Has Been Registered Successfully',
    bodyText: `Dear Student,

Thank you for approaching SJNEX – Smart College Complaint Management and Resolution System.

Your complaint has been successfully registered.

Ticket ID: ${params.ticketId}

Complaint Subject: ${params.subject}

Current Status: Pending

Your complaint has been forwarded to Admin 1 for initial review.

You can track your complaint through your SJNEX Student Dashboard.

Thank you for trusting SJNEX.

Regards,
SJNEX Administration Team.`,
  };
}

export function buildAdmin1NewComplaintEmail(params: {
  ticketId: string;
  subject: string;
  category: string;
  location: string;
  description: string;
  dateTime?: string;
}): EmailTemplatePayload {
  const payload: EmailTemplatePayload = {
    templateName: 'ADMIN1_NEW_COMPLAINT_ASSIGNED',
    recipientRole: 'admin1',
    recipientLabel: 'Registered Admin 1',
    subject: `SJNEX – New Complaint Ticket Assigned (${params.ticketId})`,
    bodyText: `Dear Admin 1,

A new complaint ticket has been assigned to you for initial review and acknowledgement within 72 hours.

Ticket ID: ${params.ticketId}

Complaint Subject: ${params.subject}

Category: ${params.category}

Location: ${params.location}

Complaint Details: ${params.description}

Current Status: Pending

Assigned Date: ${params.dateTime || formatEmailDateTime()}

Action Required: Please view and acknowledge this ticket in your Admin 1 Dashboard within 72 hours.

Regards,
SJNEX Administration System.`,
  };
  assertPrivacySafeAdminEmail(payload.recipientRole, payload.subject, payload.bodyText);
  return payload;
}

// =============================================================================
// 2. ADMIN 1 ACKNOWLEDGEMENT (Student Email 2)
// =============================================================================

export function buildStudentAcknowledgementEmail(params: {
  ticketId: string;
}): EmailTemplatePayload {
  return {
    templateName: 'STUDENT_EMAIL_2_ACKNOWLEDGEMENT',
    recipientRole: 'student',
    recipientLabel: `Registered Student (${params.ticketId})`,
    subject: 'SJNEX – Your Complaint Has Been Approved',
    bodyText: `Dear Student,

Your complaint has been reviewed and acknowledged by Admin 1.

Ticket ID: ${params.ticketId}

Your complaint has been accepted for further processing.

You will receive further updates through your registered email.

Regards,
SJNEX Administration Team.`,
  };
}

// =============================================================================
// 3. AUTOMATIC 72-HOUR ESCALATION (Admin 2 Email 1 + Student Email 3 + Admin 1 Notice)
// =============================================================================

export function buildAdmin2AutoEscalationEmail(params: {
  ticketId: string;
  subject: string;
  status: string;
  escalationDate?: string;
}): EmailTemplatePayload {
  const payload: EmailTemplatePayload = {
    templateName: 'ADMIN2_EMAIL_1_AUTO_ESCALATION',
    recipientRole: 'admin2',
    recipientLabel: 'Registered Admin 2',
    subject: 'SJNEX – Automatic Ticket Escalation',
    bodyText: `Dear Admin 2,

A complaint ticket has been automatically escalated from Admin 1 because it was not both viewed and acknowledged within 72 hours.

Ticket ID: ${params.ticketId}

Complaint Subject: ${params.subject}

Complaint Update: Automatically forwarded for further review.

Current Status: ${params.status}

Escalation Reason: Not reviewed and acknowledged within 72 hours.

Escalation Date: ${params.escalationDate || formatEmailDateTime()}

Action Required: Please review this ticket.

Regards,
SJNEX Administration System.`,
  };
  assertPrivacySafeAdminEmail(payload.recipientRole, payload.subject, payload.bodyText);
  return payload;
}

export function buildStudentEscalationEmail(params: {
  ticketId: string;
}): EmailTemplatePayload {
  return {
    templateName: 'STUDENT_EMAIL_3_AUTO_ESCALATION',
    recipientRole: 'student',
    recipientLabel: `Registered Student (${params.ticketId})`,
    subject: 'SJNEX – Your Complaint Has Been Forwarded for Further Review',
    bodyText: `Dear Student,

Your complaint has been forwarded to Admin 2 for further review because it was not acknowledged within the initial review period.

Ticket ID: ${params.ticketId}

Your complaint remains active.

You will receive further updates through your registered email.

Regards,
SJNEX Administration Team.`,
  };
}

export function buildAdmin1EscalationNoticeEmail(params: {
  ticketId: string;
  subject: string;
  status: string;
  escalationDate?: string;
}): EmailTemplatePayload {
  const payload: EmailTemplatePayload = {
    templateName: 'ADMIN1_AUTO_ESCALATION_NOTICE',
    recipientRole: 'admin1',
    recipientLabel: 'Registered Admin 1',
    subject: 'SJNEX – Automatic Ticket Escalation Notice',
    bodyText: `Dear Admin 1,

A complaint ticket previously assigned to Admin 1 has been automatically escalated to Admin 2 because it was not both viewed and acknowledged within 72 hours.

Ticket ID: ${params.ticketId}

Complaint Subject: ${params.subject}

Current Status: ${params.status}

Escalation Reason: Not reviewed and acknowledged within 72 hours.

Escalation Date: ${params.escalationDate || formatEmailDateTime()}

Regards,
SJNEX Administration System.`,
  };
  assertPrivacySafeAdminEmail(payload.recipientRole, payload.subject, payload.bodyText);
  return payload;
}

// =============================================================================
// 4. ADMIN 1 MANUAL FORWARDING TO ADMIN 2 (Admin 2 Email 2 + Student Email 4 + Admin 1 Copy)
// =============================================================================

export function buildAdmin2ManualForwardEmail(params: {
  ticketId: string;
  subject: string;
  complaintUpdate: string;
  status: string;
  remarks: string;
  forwardedDate?: string;
}): EmailTemplatePayload {
  const payload: EmailTemplatePayload = {
    templateName: 'ADMIN2_EMAIL_2_MANUAL_FORWARD',
    recipientRole: 'admin2',
    recipientLabel: 'Registered Admin 2',
    subject: 'SJNEX – Ticket Forwarded by Admin 1',
    bodyText: `Dear Admin 2,

A complaint ticket has been forwarded to you for further review.

Ticket ID: ${params.ticketId}

Complaint Subject: ${params.subject}

Complaint Update: ${params.complaintUpdate}

Current Status: ${params.status}

Forwarding Remarks: ${params.remarks}

Forwarded Date: ${params.forwardedDate || formatEmailDateTime()}

Action Required: Please review and take necessary action.

Regards,
SJNEX Administration System.`,
  };
  assertPrivacySafeAdminEmail(payload.recipientRole, payload.subject, payload.bodyText);
  return payload;
}

export function buildStudentAdmin2ForwardEmail(params: {
  ticketId: string;
  reason: string;
}): EmailTemplatePayload {
  return {
    templateName: 'STUDENT_EMAIL_4_ADMIN2_FORWARD',
    recipientRole: 'student',
    recipientLabel: `Registered Student (${params.ticketId})`,
    subject: 'SJNEX – Your Complaint Has Been Forwarded to Admin 2',
    bodyText: `Dear Student,

Your complaint has been forwarded to Admin 2 for further review.

Ticket ID: ${params.ticketId}

Forwarding Reason: ${params.reason}

Your complaint remains active and will continue to be tracked.

Regards,
SJNEX Administration Team.`,
  };
}

export function buildAdmin1ForwardConfirmationEmail(params: {
  ticketId: string;
  subject: string;
  status: string;
  remarks: string;
  forwardedDate?: string;
}): EmailTemplatePayload {
  const payload: EmailTemplatePayload = {
    templateName: 'ADMIN1_FORWARD_CONFIRMATION',
    recipientRole: 'admin1',
    recipientLabel: 'Registered Admin 1',
    subject: 'SJNEX – Ticket Forwarded to Admin 2',
    bodyText: `Dear Admin 1,

The following complaint ticket has been manually forwarded to Admin 2.

Ticket ID: ${params.ticketId}

Complaint Subject: ${params.subject}

Current Status: ${params.status}

Forwarding Remarks: ${params.remarks}

Forwarded Date: ${params.forwardedDate || formatEmailDateTime()}

Regards,
SJNEX Administration System.`,
  };
  assertPrivacySafeAdminEmail(payload.recipientRole, payload.subject, payload.bodyText);
  return payload;
}

// =============================================================================
// 5. ADMIN 2 TO MANAGEMENT FORWARDING (Management Email + Student Email 5 + Admin 1/2 Updates)
// =============================================================================

export function buildManagementForwardEmail(params: {
  ticketId: string;
  subject: string;
  description: string;
  status: string;
  remarks: string;
  forwardingDate?: string;
}): EmailTemplatePayload {
  return {
    templateName: 'MANAGEMENT_EMAIL_FORWARDING',
    recipientRole: 'management',
    recipientLabel: 'Registered Management',
    subject: 'SJNEX – Ticket Forwarded for Management Review',
    bodyText: `Dear Management Team,

A complaint ticket has been forwarded by Admin 2 for your review and necessary action.

Ticket ID: ${params.ticketId}

Complaint Subject: ${params.subject}

Complaint Details: ${params.description}

Current Status: ${params.status}

Forwarded By: Admin 2

Forwarding Date: ${params.forwardingDate || formatEmailDateTime()}

Forwarding Remarks: ${params.remarks}

Action Required: Please review and take the necessary decision.

Regards,
SJNEX Administration System.`,
  };
}

export function buildStudentManagementForwardEmail(params: {
  ticketId: string;
}): EmailTemplatePayload {
  return {
    templateName: 'STUDENT_EMAIL_5_MANAGEMENT_FORWARD',
    recipientRole: 'student',
    recipientLabel: `Registered Student (${params.ticketId})`,
    subject: 'SJNEX – Your Complaint Has Been Forwarded to Management',
    bodyText: `Dear Student,

Your complaint has been forwarded to the Management team for further review.

Ticket ID: ${params.ticketId}

Your complaint is still under review.

You will receive further updates through your registered email.

Regards,
SJNEX Administration Team.`,
  };
}

export function buildAdminManagementForwardNoticeEmail(params: {
  recipientRole: 'admin1' | 'admin2';
  ticketId: string;
  subject: string;
  status: string;
  remarks: string;
  forwardingDate?: string;
}): EmailTemplatePayload {
  const title = params.recipientRole === 'admin1' ? 'Admin 1' : 'Admin 2';
  const payload: EmailTemplatePayload = {
    templateName: `${params.recipientRole.toUpperCase()}_MANAGEMENT_FORWARD_NOTICE`,
    recipientRole: params.recipientRole,
    recipientLabel: `Registered ${title}`,
    subject: 'SJNEX – Ticket Forwarded to Management',
    bodyText: `Dear ${title},

A complaint ticket has been forwarded by Admin 2 to Management for executive review.

Ticket ID: ${params.ticketId}

Complaint Subject: ${params.subject}

Current Status: ${params.status}

Forwarding Remarks: ${params.remarks}

Forwarding Date: ${params.forwardingDate || formatEmailDateTime()}

Regards,
SJNEX Administration System.`,
  };
  assertPrivacySafeAdminEmail(payload.recipientRole, payload.subject, payload.bodyText);
  return payload;
}

// =============================================================================
// 6. STATUS UPDATES (Student In Process & Pending)
// =============================================================================

export function buildStudentInProcessEmail(params: {
  ticketId: string;
  remarks: string;
}): EmailTemplatePayload {
  return {
    templateName: 'STUDENT_EMAIL_STATUS_IN_PROCESS',
    recipientRole: 'student',
    recipientLabel: `Registered Student (${params.ticketId})`,
    subject: 'SJNEX – Your Complaint Is Now In Process',
    bodyText: `Dear Student,

Your complaint is now being processed by our administration team.

Ticket ID: ${params.ticketId}

Current Status: In Process

Remarks: ${params.remarks}

Thank you for your patience.

Regards,
SJNEX Administration Team.`,
  };
}

export function buildStudentPendingEmail(params: {
  ticketId: string;
  remarks: string;
}): EmailTemplatePayload {
  return {
    templateName: 'STUDENT_EMAIL_STATUS_PENDING',
    recipientRole: 'student',
    recipientLabel: `Registered Student (${params.ticketId})`,
    subject: 'SJNEX – Your Complaint Status Has Been Updated',
    bodyText: `Dear Student,

Your complaint is currently marked as Pending.

Ticket ID: ${params.ticketId}

Current Status: Pending

Remarks: ${params.remarks}

Our administration team will provide further updates.

Regards,
SJNEX Administration Team.`,
  };
}

// =============================================================================
// 7. UNIVERSAL COMPLAINT RESOLUTION EMAILS (ALWAYS Student + Admin 1 + Admin 2)
// =============================================================================

export function buildUniversalResolutionEmails(params: {
  ticketId: string;
  subject: string;
  resolverRoleLabel: 'Admin 1' | 'Admin 2' | 'Management';
  remarks: string;
  resolutionDate?: string;
}): [EmailTemplatePayload, EmailTemplatePayload, EmailTemplatePayload] {
  const dateStr = params.resolutionDate || formatEmailDateTime();

  const studentEmail: EmailTemplatePayload = {
    templateName: 'STUDENT_RESOLUTION_EMAIL',
    recipientRole: 'student',
    recipientLabel: `Registered Student (${params.ticketId})`,
    subject: 'SJNEX – Your Complaint Has Been Resolved Successfully',
    bodyText: `Dear Student,

We are pleased to inform you that your complaint has been marked as Resolved.

Ticket ID: ${params.ticketId}

Complaint Subject: ${params.subject}

Final Status: Resolved

Resolved By: ${params.resolverRoleLabel}

Resolution Remarks: ${params.remarks}

Resolution Date: ${dateStr}

Thank you for approaching SJNEX.

You can view your complete complaint history through your Student Dashboard.

Regards,
SJNEX Administration Team.`,
  };

  const admin1Email: EmailTemplatePayload = {
    templateName: 'ADMIN1_RESOLUTION_EMAIL',
    recipientRole: 'admin1',
    recipientLabel: 'Registered Admin 1',
    subject: 'SJNEX – Ticket Resolution Update',
    bodyText: `Dear Admin 1,

A complaint ticket has been successfully resolved.

Ticket ID: ${params.ticketId}

Complaint Subject: ${params.subject}

Final Status: Resolved

Resolution Remarks: ${params.remarks}

Resolved By: ${params.resolverRoleLabel}

Resolution Date: ${dateStr}

Regards,
SJNEX Administration System.`,
  };

  const admin2Email: EmailTemplatePayload = {
    templateName: 'ADMIN2_RESOLUTION_EMAIL',
    recipientRole: 'admin2',
    recipientLabel: 'Registered Admin 2',
    subject: 'SJNEX – Ticket Resolution Update',
    bodyText: `Dear Admin 2,

A complaint ticket has been successfully resolved.

Ticket ID: ${params.ticketId}

Complaint Subject: ${params.subject}

Final Status: Resolved

Resolution Remarks: ${params.remarks}

Resolved By: ${params.resolverRoleLabel}

Resolution Date: ${dateStr}

Regards,
SJNEX Administration System.`,
  };

  assertPrivacySafeAdminEmail(admin1Email.recipientRole, admin1Email.subject, admin1Email.bodyText);
  assertPrivacySafeAdminEmail(admin2Email.recipientRole, admin2Email.subject, admin2Email.bodyText);

  return [studentEmail, admin1Email, admin2Email];
}
