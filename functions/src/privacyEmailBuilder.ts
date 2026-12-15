import type { Firestore } from 'firebase-admin/firestore';
import { formatIstDateTime } from './config';

export type RecipientRole = 'student' | 'admin1' | 'admin2' | 'management';

export interface ServerEmailPayload {
  templateName: string;
  recipientRole: RecipientRole;
  recipientLabel: string;
  subject: string;
  bodyText: string;
}

export interface StudentPrivateIdentity {
  studentName?: string;
  rollNumber?: string;
  collegeEmail?: string;
  loginEmail?: string;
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

export class PrivacyViolationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PrivacyViolationError';
  }
}

/**
 * Hard server-side PII barrier for Admin 1 and Admin 2 emails.
 * Checks BOTH regex patterns AND actual student identity values from complaintPrivateLinks.
 * Throws PrivacyViolationError before any email provider request can be executed.
 */
export function assertNoStudentPiiForAdmin(
  recipientRole: RecipientRole,
  subject: string,
  bodyText: string,
  studentIdentity?: StudentPrivateIdentity | null
): void {
  if (recipientRole !== 'admin1' && recipientRole !== 'admin2') {
    return;
  }

  const combined = `${subject}\n${bodyText}`;
  for (const pattern of PROHIBITED_ADMIN_PATTERNS) {
    if (pattern.test(combined)) {
      throw new PrivacyViolationError(
        `Blocked ${recipientRole} email dispatch: prohibited student identity pattern detected.`
      );
    }
  }

  if (studentIdentity) {
    const normalized = combined.toLowerCase();
    const sensitiveValues = [
      studentIdentity.rollNumber,
      studentIdentity.collegeEmail,
      studentIdentity.loginEmail,
      studentIdentity.studentName && studentIdentity.studentName.trim().length >= 4
        ? studentIdentity.studentName
        : undefined,
    ]
      .map((v) => (v || '').trim().toLowerCase())
      .filter((v) => v.length >= 4);

    for (const secret of sensitiveValues) {
      if (normalized.includes(secret)) {
        throw new PrivacyViolationError(
          `Blocked ${recipientRole} email dispatch: student identity data matched in email payload.`
        );
      }
    }
  }
}

/**
 * Dynamically resolves the recipient's verified email address from Firestore.
 * Zero hardcoded email addresses exist anywhere in the codebase.
 * - student -> /complaintPrivateLinks/{complaintId}.collegeEmail (fallback /users/{uid}.collegeEmail)
 * - admin1 | admin2 | management -> /roleSlots/{role}.activeEmail
 */
export async function resolveRecipientEmail(
  db: Firestore,
  recipientRole: RecipientRole,
  complaintId: string
): Promise<{ email: string; studentIdentity: StudentPrivateIdentity | null }> {
  let studentIdentity: StudentPrivateIdentity | null = null;

  if (complaintId) {
    const linkSnap = await db.collection('complaintPrivateLinks').doc(complaintId).get();
    if (linkSnap.exists) {
      const data = linkSnap.data() || {};
      studentIdentity = {
        studentName: String(data.studentName || ''),
        rollNumber: String(data.rollNumber || ''),
        collegeEmail: String(data.collegeEmail || ''),
        loginEmail: String(data.loginEmail || ''),
      };
    }
  }

  if (recipientRole === 'student') {
    const directEmail = (studentIdentity?.collegeEmail || '').trim().toLowerCase();
    if (directEmail) {
      return { email: directEmail, studentIdentity };
    }
    const complaintSnap = await db.collection('complaints').doc(complaintId).get();
    const studentUid = String(complaintSnap.data()?.studentUid || '');
    if (studentUid) {
      const userSnap = await db.collection('users').doc(studentUid).get();
      const fallbackEmail = String(
        userSnap.data()?.collegeEmail || userSnap.data()?.email || ''
      )
        .trim()
        .toLowerCase();
      if (fallbackEmail) {
        return { email: fallbackEmail, studentIdentity };
      }
    }
    throw new Error(`No registered college email found for student on complaint ${complaintId}.`);
  }

  const slotSnap = await db.collection('roleSlots').doc(recipientRole).get();
  const activeEmail = String(slotSnap.data()?.activeEmail || '').trim().toLowerCase();
  if (!slotSnap.exists || !activeEmail) {
    throw new Error(
      `No active registered account found in /roleSlots/${recipientRole}. Email queued for retry once registered.`
    );
  }

  return { email: activeEmail, studentIdentity };
}

/**
 * Builds the exact 3 emails for server-side 72-hour automatic escalation.
 * Strictly selects ONLY allowlisted complaint fields for Admin 1 and Admin 2.
 */
export function buildServerEscalationEmails(params: {
  ticketId: string;
  subject: string;
  status: string;
  escalationDate?: Date;
}): [ServerEmailPayload, ServerEmailPayload, ServerEmailPayload] {
  const dateStr = formatIstDateTime(params.escalationDate || new Date());

  const admin2Email: ServerEmailPayload = {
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

Escalation Date: ${dateStr}

Action Required: Please review this ticket.

Regards,
SJNEX Administration System.`,
  };

  const studentEmail: ServerEmailPayload = {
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

  const admin1Email: ServerEmailPayload = {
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

Escalation Date: ${dateStr}

Regards,
SJNEX Administration System.`,
  };

  assertNoStudentPiiForAdmin('admin2', admin2Email.subject, admin2Email.bodyText);
  assertNoStudentPiiForAdmin('admin1', admin1Email.subject, admin1Email.bodyText);

  return [admin2Email, studentEmail, admin1Email];
}
