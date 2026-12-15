import {
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  writeBatch,
  updateDoc,
  Transaction,
  WriteBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  createStaffAuthAccountWithoutSignOut,
} from '../firebase/config';
import {
  BLUEPRINT_LIMITS,
  ComplaintCategory,
  ComplaintRecord,
  HistoryStage,
  UserProfile,
  UserRoleType,
  isTerminalStatus,
  isValidCollegeEmail,
  normalizeCollegeEmail,
} from '../types/sjnex';
import {
  EmailTemplatePayload,
  assertPrivacySafeAdminEmail,
  buildAdmin1ForwardConfirmationEmail,
  buildAdmin1NewComplaintEmail,
  buildAdmin2ManualForwardEmail,
  buildAdminManagementForwardNoticeEmail,
  buildManagementForwardEmail,
  buildStudentAcknowledgementEmail,
  buildStudentAdmin2ForwardEmail,
  buildStudentInProcessEmail,
  buildStudentManagementForwardEmail,
  buildStudentPendingEmail,
  buildStudentRegistrationEmail,
  buildUniversalResolutionEmails,
} from './emailTemplates';

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function makeDeterministicId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
}

function clampText(value: string, max: number): string {
  return value.trim().slice(0, max);
}

const SESSION_EXPIRED_MESSAGE =
  'Your login session expired or was signed out in another tab. Please sign in again to continue.';

const QUEUED_EMAIL_REASON =
  'Email notification pending backend configuration (Firebase Spark Free Plan — not sent). In-app notifications and complaint updates are live.';

async function requireAuthenticatedUser() {
  await auth.authStateReady();
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error(SESSION_EXPIRED_MESSAGE);
  }
  return currentUser;
}

/**
 * Records an honest pending email audit entry in `emailLogs/{jobId}` (Spark Free Plan — not sent).
 *
 * Security & Privacy:
 * - Zero raw recipient email addresses are written from the client SDK.
 * - Hard runtime PII barrier runs before logging any Admin 1 or Admin 2 email template.
 */
function enqueueEmailInWriter(
  writer: WriteBatch | Transaction,
  params: {
    eventId: string;
    eventType: string;
    complaintId: string;
    ticketNumber: string;
    createdByUid: string;
    template: EmailTemplatePayload;
  }
): string {
  const { eventId, complaintId, ticketNumber, createdByUid, template } = params;
  assertPrivacySafeAdminEmail(template.recipientRole, template.subject, template.bodyText);

  const jobId = makeDeterministicId(`${eventId}_${template.recipientRole}`);
  const cleanSubject = clampText(template.subject, 200);
  const cleanPreview = clampText(template.bodyText, 2000);

  const logDoc = {
    emailLogId: jobId,
    eventId: makeDeterministicId(eventId),
    complaintId,
    ticketNumber,
    recipientRole: template.recipientRole,
    recipientLabel: clampText(template.recipientLabel, 120),
    subject: cleanSubject,
    templateName: clampText(template.templateName, 80),
    bodyPreview: cleanPreview,
    deliveryStatus: 'Queued',
    reason: QUEUED_EMAIL_REASON,
    retryCount: 0,
    providerMessageId: '',
    createdByUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const logRef = doc(db, 'emailLogs', jobId);

  if (writer instanceof WriteBatch) {
    writer.set(logRef, logDoc);
  } else {
    writer.set(logRef, logDoc);
  }

  return jobId;
}

async function logEmailRecordsBestEffort(
  items: Array<{
    eventId: string;
    eventType: string;
    complaintId: string;
    ticketNumber: string;
    createdByUid: string;
    template: EmailTemplatePayload;
  }>
): Promise<void> {
  if (items.length === 0) return;
  try {
    const emailBatch = writeBatch(db);
    for (const item of items) {
      enqueueEmailInWriter(emailBatch, item);
    }
    await emailBatch.commit();
  } catch {
    // Email notifications are pending backend configuration on Firebase Spark Free Plan;
    // never block or fail core complaint status updates.
  }
}

export interface SubmitComplaintInput {
  title: string;
  category: ComplaintCategory;
  location: string;
  description: string;
  evidenceNotes: string;
  evidencePhoto?: {
    photoDataUrl: string;
    fileName: string;
  } | null;
}

export async function submitComplaint(
  profile: UserProfile,
  input: SubmitComplaintInput
): Promise<{ complaintId: string; ticketNumber: string }> {
  const currentUser = await requireAuthenticatedUser();
  const uid = currentUser.uid;
  const email = currentUser.email;
  if (!email) {
    throw new Error(SESSION_EXPIRED_MESSAGE);
  }

  const title = clampText(input.title, BLUEPRINT_LIMITS.title.max);
  const location = clampText(input.location, BLUEPRINT_LIMITS.location.max);
  const description = clampText(input.description, BLUEPRINT_LIMITS.description.max);
  const evidenceNotes = clampText(input.evidenceNotes || '', BLUEPRINT_LIMITS.evidenceNotes.max);

  if (title.length < BLUEPRINT_LIMITS.title.min) {
    throw new Error(`Complaint title must be at least ${BLUEPRINT_LIMITS.title.min} characters.`);
  }
  if (location.length < BLUEPRINT_LIMITS.location.min) {
    throw new Error(`Department or location must be at least ${BLUEPRINT_LIMITS.location.min} characters.`);
  }
  if (description.length < BLUEPRINT_LIMITS.description.min) {
    throw new Error(`Description must be at least ${BLUEPRINT_LIMITS.description.min} characters.`);
  }
  const collegeEmail = normalizeCollegeEmail(profile.collegeEmail || '');
  if (!isValidCollegeEmail(collegeEmail)) {
    throw new Error(
      'Please add a valid @sjcet.ac.in College Email in My Profile before submitting a complaint.'
    );
  }

  const year = new Date().getFullYear();
  const counterId = `tickets_${year}`;
  const complaintId = makeSafeId('cmp');
  const eventId = makeDeterministicId(`reg_${complaintId}`);
  const historyId = makeSafeId('hist');
  const notifId = makeSafeId('ntf');
  const auditId = makeSafeId('aud');

  const counterRef = doc(db, 'counters', counterId);
  const complaintRef = doc(db, 'complaints', complaintId);
  const privateLinkRef = doc(db, 'complaintPrivateLinks', complaintId);
  const complaintPhotoRef = doc(db, 'complaintPhotos', complaintId);
  const historyRef = doc(db, 'complaintHistory', historyId);
  const notifRef = doc(db, 'notifications', notifId);
  const auditRef = doc(db, 'auditLogs', auditId);

  try {
    const ticketNumber = await runTransaction(db, async (tx) => {
      const counterSnap = await tx.get(counterRef);
      const nextNum = counterSnap.exists() ? Number(counterSnap.data().lastNumber || 0) + 1 : 1;
      const formattedTicket = `SJNEX-${year}-${String(nextNum).padStart(4, '0')}`;

      if (counterSnap.exists()) {
        tx.update(counterRef, {
          lastNumber: nextNum,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(counterRef, {
          year,
          lastNumber: 1,
          updatedAt: serverTimestamp(),
        });
      }

      // 1. Privacy-safe complaint document (ZERO student PII)
      tx.set(complaintRef, {
        complaintId,
        ticketNumber: formattedTicket,
        studentUid: uid,
        title,
        category: input.category,
        location,
        description,
        evidenceNotes,
        status: 'Pending',
        currentHandlerRole: 'admin1',
        assignedAdmin: 'admin1',
        assignedAt: serverTimestamp(),
        admin1Viewed: false,
        admin1ViewedAt: null,
        admin1ViewedByUid: '',
        admin1ViewedByEmail: '',
        adminAcknowledged: false,
        adminAcknowledgedAt: null,
        adminAcknowledgedByUid: '',
        adminAcknowledgedByEmail: '',
        admin1Remarks: '',
        admin2Acknowledged: false,
        admin2AcknowledgedAt: null,
        admin2AcknowledgedByUid: '',
        admin2Remarks: '',
        escalationStatus: 'Not Escalated',
        escalatedAt: null,
        escalationReason: '',
        escalationEventId: '',
        forwardedToAdmin2: false,
        forwardingReason: '',
        forwardingNote: '',
        forwardedAt: null,
        forwardedToManagement: false,
        managementForwardReason: '',
        managementForwardRemarks: '',
        managementForwardedAt: null,
        latestRemarks: '',
        approvalRequestId: '',
        approvalStatus: 'None',
        approvalForwardedToAdmin1: false,
        managementDecisionNotes: '',
        resolutionDetails: '',
        resolvedByRole: '',
        resolvedByUid: '',
        resolvedAt: null,
        resolutionEventId: '',
        isRemoved: false,
        removalReason: '',
        removedByUid: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // 1b. Optional compressed evidence photo in split collection
      if (input.evidencePhoto?.photoDataUrl) {
        tx.set(complaintPhotoRef, {
          complaintId,
          studentUid: uid,
          photoDataUrl: input.evidencePhoto.photoDataUrl,
          fileName: clampText(input.evidencePhoto.fileName || 'evidence.jpg', 120),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      // 2. Management-only student identity link (atomically guaranteed by rules)
      tx.set(privateLinkRef, {
        complaintId,
        ticketNumber: formattedTicket,
        studentUid: uid,
        studentName: clampText(profile.fullName || 'Student', BLUEPRINT_LIMITS.fullName.max),
        rollNumber: clampText(profile.rollNumber || 'N/A', BLUEPRINT_LIMITS.rollNumber.max),
        loginEmail: email,
        collegeEmail,
        department: clampText(profile.department || 'General', BLUEPRINT_LIMITS.department.max),
        academicYear: clampText(profile.academicYear || 'N/A', BLUEPRINT_LIMITS.academicYear.max),
        section: clampText(profile.section || 'NA', BLUEPRINT_LIMITS.section.max),
        createdAt: serverTimestamp(),
      });

      // 3. Initial structured workflow timeline entry (zero PII)
      tx.set(historyRef, {
        historyId,
        eventId,
        complaintId,
        ticketNumber: formattedTicket,
        studentUid: uid,
        stage: 'Complaint Submitted' as HistoryStage,
        eventType: 'COMPLAINT_SUBMITTED',
        previousValue: '',
        newValue: 'Pending · Assigned to Admin 1 (72h SLA started)',
        actorRole: 'student',
        actorUid: uid,
        note: `Complaint logged under ${input.category} (${location}) and assigned to Admin 1 for initial review.`,
        remarks: '',
        createdAt: serverTimestamp(),
      });

      // 4. Real-time notification to Admin 1
      tx.set(notifRef, {
        notificationId: notifId,
        targetRole: 'admin1',
        targetUid: 'role:admin1',
        complaintId,
        ticketNumber: formattedTicket,
        eventType: 'NEW_COMPLAINT',
        title: `New Complaint: ${formattedTicket}`,
        message: `${title} (${input.category} · ${location}) assigned to Admin 1. View & acknowledge within 72 hours.`,
        isRead: false,
        createdByUid: uid,
        createdAt: serverTimestamp(),
      });

      // 5. Immutable governance audit log
      tx.set(auditRef, {
        logId: auditId,
        actorUid: uid,
        actorRole: 'student',
        action: 'COMPLAINT_SUBMITTED',
        targetType: 'complaint',
        targetId: complaintId,
        ticketNumber: formattedTicket,
        details: `Submitted ${input.category} complaint at ${location}. Status: Pending. Assigned to Admin 1 with 72h escalation monitoring.`,
        createdAt: serverTimestamp(),
      });

      // 6. Queue Student Email 1 + Admin 1 New Complaint Email (privacy-enforced)
      enqueueEmailInWriter(tx, {
        eventId,
        eventType: 'COMPLAINT_REGISTERED',
        complaintId,
        ticketNumber: formattedTicket,
        createdByUid: uid,
        template: buildStudentRegistrationEmail({
          ticketId: formattedTicket,
          subject: title,
        }),
      });

      enqueueEmailInWriter(tx, {
        eventId,
        eventType: 'COMPLAINT_REGISTERED',
        complaintId,
        ticketNumber: formattedTicket,
        createdByUid: uid,
        template: buildAdmin1NewComplaintEmail({
          ticketId: formattedTicket,
          subject: title,
          category: input.category,
          location,
          description,
        }),
      });

      return formattedTicket;
    });

    return { complaintId, ticketNumber };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `complaints/${complaintId}`);
  }
}

/**
 * Automatically records Admin 1 opening/viewing a complaint.
 * Idempotent: skips write if already viewed, resolved/removed, or no longer assigned to Admin 1.
 */
export async function recordAdmin1Viewed(complaint: ComplaintRecord): Promise<void> {
  if (
    complaint.admin1Viewed === true ||
    isTerminalStatus(complaint.status) ||
    complaint.currentHandlerRole !== 'admin1' ||
    complaint.escalationStatus === 'Escalated'
  ) {
    return;
  }

  const currentUser = await requireAuthenticatedUser();
  const uid = currentUser.uid;
  const email = currentUser.email || '';

  const eventId = makeDeterministicId(`view_a1_${complaint.complaintId}`);
  const historyId = makeSafeId('hist');
  const auditId = makeSafeId('aud');

  try {
    await updateDoc(doc(db, 'complaints', complaint.complaintId), {
      admin1Viewed: true,
      admin1ViewedAt: serverTimestamp(),
      admin1ViewedByUid: uid,
      admin1ViewedByEmail: clampText(email, BLUEPRINT_LIMITS.email.max),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `complaints/${complaint.complaintId}`);
  }

  try {
    const sideBatch = writeBatch(db);
    sideBatch.set(doc(db, 'complaintHistory', historyId), {
      historyId,
      eventId,
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      studentUid: complaint.studentUid,
      stage: 'Admin 1 Viewed' as HistoryStage,
      eventType: 'ADMIN1_VIEWED',
      previousValue: 'Unviewed',
      newValue: 'Viewed by Admin 1',
      actorRole: 'admin1',
      actorUid: uid,
      note: 'Admin 1 opened and viewed this complaint.',
      remarks: '',
      createdAt: serverTimestamp(),
    });

    sideBatch.set(doc(db, 'auditLogs', auditId), {
      logId: auditId,
      actorUid: uid,
      actorRole: 'admin1',
      action: 'ADMIN1_VIEWED_COMPLAINT',
      targetType: 'complaint',
      targetId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      details: clampText(`Admin 1 (${email || uid}) opened ticket ${complaint.ticketNumber}.`, 1500),
      createdAt: serverTimestamp(),
    });

    await sideBatch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `complaintHistory+auditLogs/${complaint.complaintId}`
    );
  }
}

/**
 * Explicit Admin 1 "Approve / Acknowledge Complaint" action.
 * Does not mark the complaint Resolved.
 */
export async function acknowledgeComplaintByAdmin1(
  complaint: ComplaintRecord,
  remarks = ''
): Promise<void> {
  if (isTerminalStatus(complaint.status)) {
    throw new Error('This complaint is already closed and cannot be acknowledged.');
  }
  if (complaint.escalationStatus === 'Escalated' || complaint.currentHandlerRole !== 'admin1') {
    throw new Error('This complaint is no longer assigned to Admin 1.');
  }
  if (complaint.adminAcknowledged === true) {
    return;
  }

  const currentUser = await requireAuthenticatedUser();
  const uid = currentUser.uid;
  const email = currentUser.email || '';
  const cleanRemarks = clampText(
    remarks || 'Complaint reviewed and acknowledged by Admin 1 for further processing.',
    BLUEPRINT_LIMITS.remarks.max
  );

  const eventId = makeDeterministicId(`ack_a1_${complaint.complaintId}`);
  const historyId = makeSafeId('hist');
  const notifId = makeSafeId('ntf');
  const auditId = makeSafeId('aud');

  const ackPayload: Record<string, unknown> = {
    adminAcknowledged: true,
    adminAcknowledgedAt: serverTimestamp(),
    adminAcknowledgedByUid: uid,
    adminAcknowledgedByEmail: clampText(email, BLUEPRINT_LIMITS.email.max),
    admin1Remarks: cleanRemarks,
    latestRemarks: cleanRemarks,
    updatedAt: serverTimestamp(),
  };

  if (!complaint.admin1Viewed || !complaint.admin1ViewedAt) {
    ackPayload.admin1Viewed = true;
    ackPayload.admin1ViewedAt = serverTimestamp();
    ackPayload.admin1ViewedByUid = complaint.admin1ViewedByUid || uid;
    ackPayload.admin1ViewedByEmail = clampText(
      complaint.admin1ViewedByEmail || email,
      BLUEPRINT_LIMITS.email.max
    );
  }

  try {
    await updateDoc(doc(db, 'complaints', complaint.complaintId), ackPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `complaints/${complaint.complaintId}`);
  }

  try {
    const sideBatch = writeBatch(db);
    sideBatch.set(doc(db, 'complaintHistory', historyId), {
      historyId,
      eventId,
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      studentUid: complaint.studentUid,
      stage: 'Admin 1 Acknowledged' as HistoryStage,
      eventType: 'ADMIN1_ACKNOWLEDGED',
      previousValue: 'Not Acknowledged',
      newValue: 'Acknowledged by Admin 1',
      actorRole: 'admin1',
      actorUid: uid,
      note: clampText(`Admin 1 acknowledged this complaint. Remarks: ${cleanRemarks}`, 1500),
      remarks: cleanRemarks,
      createdAt: serverTimestamp(),
    });

    sideBatch.set(doc(db, 'notifications', notifId), {
      notificationId: notifId,
      targetRole: 'student',
      targetUid: complaint.studentUid,
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      eventType: 'ADMIN1_ACKNOWLEDGED',
      title: clampText(`Complaint Approved by Admin 1: ${complaint.ticketNumber}`, 160),
      message: clampText(
        `Your complaint "${complaint.title}" has been reviewed and acknowledged by Admin 1 for processing.`,
        1000
      ),
      isRead: false,
      createdByUid: uid,
      createdAt: serverTimestamp(),
    });

    sideBatch.set(doc(db, 'auditLogs', auditId), {
      logId: auditId,
      actorUid: uid,
      actorRole: 'admin1',
      action: 'ADMIN1_ACKNOWLEDGED_COMPLAINT',
      targetType: 'complaint',
      targetId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      details: clampText(
        `Admin 1 (${email || uid}) acknowledged ticket ${complaint.ticketNumber}. Remarks: ${cleanRemarks}`,
        1500
      ),
      createdAt: serverTimestamp(),
    });

    await sideBatch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `complaintHistory+notifications+auditLogs/${complaint.complaintId}`
    );
  }

  await logEmailRecordsBestEffort([
    {
      eventId,
      eventType: 'ADMIN1_ACKNOWLEDGED',
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      createdByUid: uid,
      template: buildStudentAcknowledgementEmail({
        ticketId: complaint.ticketNumber,
      }),
    },
  ]);
}

/**
 * Admin 2 acknowledgement of an escalated or forwarded complaint.
 */
export async function acknowledgeComplaintByAdmin2(
  complaint: ComplaintRecord,
  remarks = ''
): Promise<void> {
  if (isTerminalStatus(complaint.status)) {
    throw new Error('This complaint is already closed and cannot be acknowledged.');
  }
  if (complaint.admin2Acknowledged === true) {
    return;
  }

  const currentUser = await requireAuthenticatedUser();
  const uid = currentUser.uid;
  const email = currentUser.email || '';
  const cleanRemarks = clampText(
    remarks || 'Complaint received and acknowledged by Admin 2 for review.',
    BLUEPRINT_LIMITS.remarks.max
  );

  const eventId = makeDeterministicId(`ack_a2_${complaint.complaintId}`);
  const historyId = makeSafeId('hist');
  const notifId = makeSafeId('ntf');
  const auditId = makeSafeId('aud');

  try {
    await updateDoc(doc(db, 'complaints', complaint.complaintId), {
      admin2Acknowledged: true,
      admin2AcknowledgedAt: serverTimestamp(),
      admin2AcknowledgedByUid: uid,
      admin2Remarks: cleanRemarks,
      latestRemarks: cleanRemarks,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `complaints/${complaint.complaintId}`);
  }

  try {
    const sideBatch = writeBatch(db);
    sideBatch.set(doc(db, 'complaintHistory', historyId), {
      historyId,
      eventId,
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      studentUid: complaint.studentUid,
      stage: 'Admin 2 Acknowledged' as HistoryStage,
      eventType: 'ADMIN2_ACKNOWLEDGED',
      previousValue: 'Unacknowledged by Admin 2',
      newValue: 'Acknowledged by Admin 2',
      actorRole: 'admin2',
      actorUid: uid,
      note: clampText(`Admin 2 acknowledged this complaint. Remarks: ${cleanRemarks}`, 1500),
      remarks: cleanRemarks,
      createdAt: serverTimestamp(),
    });

    sideBatch.set(doc(db, 'notifications', notifId), {
      notificationId: notifId,
      targetRole: 'student',
      targetUid: complaint.studentUid,
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      eventType: 'ADMIN2_ACKNOWLEDGED',
      title: clampText(`Admin 2 Reviewing: ${complaint.ticketNumber}`, 160),
      message: clampText(
        `Admin 2 has acknowledged your complaint "${complaint.title}". Remarks: ${cleanRemarks}`,
        1000
      ),
      isRead: false,
      createdByUid: uid,
      createdAt: serverTimestamp(),
    });

    sideBatch.set(doc(db, 'auditLogs', auditId), {
      logId: auditId,
      actorUid: uid,
      actorRole: 'admin2',
      action: 'ADMIN2_ACKNOWLEDGED_COMPLAINT',
      targetType: 'complaint',
      targetId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      details: clampText(
        `Admin 2 (${email || uid}) acknowledged ticket ${complaint.ticketNumber}. Remarks: ${cleanRemarks}`,
        1500
      ),
      createdAt: serverTimestamp(),
    });

    await sideBatch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `complaintHistory+notifications+auditLogs/${complaint.complaintId}`
    );
  }
}

/**
 * Updates complaint status to `Pending` or `In Process` with remarks.
 * Records previous -> new status in history and audit log, sends an in-app alert,
 * and records an honest pending email log entry.
 */
export async function updateComplaintStatus(
  complaint: ComplaintRecord,
  actorRole: 'admin1' | 'admin2' | 'management',
  newStatus: 'Pending' | 'In Process',
  remarks: string
): Promise<void> {
  if (isTerminalStatus(complaint.status)) {
    throw new Error('This complaint is already closed and its status cannot be changed.');
  }

  const currentUser = await requireAuthenticatedUser();
  const uid = currentUser.uid;
  const email = currentUser.email || '';

  const actorTitle =
    actorRole === 'admin1' ? 'Admin 1' : actorRole === 'admin2' ? 'Admin 2' : 'Management';

  const cleanRemarks = clampText(
    remarks || `Status updated to ${newStatus} by ${actorTitle}.`,
    BLUEPRINT_LIMITS.remarks.max
  );

  const eventId = makeSafeId('sts');
  const historyId = makeSafeId('hist');
  const notifId = makeSafeId('ntf');
  const auditId = makeSafeId('aud');

  const complaintRef = doc(db, 'complaints', complaint.complaintId);

  const updatePayload: Record<string, unknown> = {
    status: newStatus,
    currentHandlerRole: actorRole,
    assignedAdmin: actorRole,
    latestRemarks: cleanRemarks,
    updatedAt: serverTimestamp(),
  };

  if (actorRole === 'admin1') {
    if (!complaint.admin1Viewed || !complaint.admin1ViewedAt) {
      updatePayload.admin1Viewed = true;
      updatePayload.admin1ViewedAt = serverTimestamp();
      updatePayload.admin1ViewedByUid = complaint.admin1ViewedByUid || uid;
      updatePayload.admin1ViewedByEmail = clampText(
        complaint.admin1ViewedByEmail || email,
        BLUEPRINT_LIMITS.email.max
      );
    }
    updatePayload.admin1Remarks = cleanRemarks;
  } else if (actorRole === 'admin2') {
    updatePayload.admin2Remarks = cleanRemarks;
  } else {
    updatePayload.managementDecisionNotes = clampText(cleanRemarks, 1000);
  }

  try {
    await updateDoc(complaintRef, updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `complaints/${complaint.complaintId}`);
  }

  try {
    const sideBatch = writeBatch(db);
    sideBatch.set(doc(db, 'complaintHistory', historyId), {
      historyId,
      eventId,
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      studentUid: complaint.studentUid,
      stage: (newStatus === 'In Process' ? 'In Process' : 'Status Changed to Pending') as HistoryStage,
      eventType: 'STATUS_UPDATED',
      previousValue: complaint.status,
      newValue: newStatus,
      actorRole,
      actorUid: uid,
      note: clampText(
        `${actorTitle} changed status from ${complaint.status} to ${newStatus}. Remarks: ${cleanRemarks}`,
        1500
      ),
      remarks: cleanRemarks,
      createdAt: serverTimestamp(),
    });

    sideBatch.set(doc(db, 'notifications', notifId), {
      notificationId: notifId,
      targetRole: 'student',
      targetUid: complaint.studentUid,
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      eventType: 'STATUS_UPDATED',
      title: clampText(`Status Updated (${newStatus}): ${complaint.ticketNumber}`, 160),
      message: clampText(
        `${actorTitle} updated your complaint "${complaint.title}" to ${newStatus}. Remarks: ${cleanRemarks}`,
        1000
      ),
      isRead: false,
      createdByUid: uid,
      createdAt: serverTimestamp(),
    });

    sideBatch.set(doc(db, 'auditLogs', auditId), {
      logId: auditId,
      actorUid: uid,
      actorRole,
      action: `${actorRole.toUpperCase()}_UPDATED_STATUS`,
      targetType: 'complaint',
      targetId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      details: clampText(
        `${actorTitle} (${email || uid}) updated ${complaint.ticketNumber} from "${complaint.status}" to "${newStatus}". Remarks: ${cleanRemarks}`,
        1500
      ),
      createdAt: serverTimestamp(),
    });

    await sideBatch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `complaintHistory+notifications+auditLogs/${complaint.complaintId}`
    );
  }

  const emailTemplate =
    newStatus === 'In Process'
      ? buildStudentInProcessEmail({ ticketId: complaint.ticketNumber, remarks: cleanRemarks })
      : buildStudentPendingEmail({ ticketId: complaint.ticketNumber, remarks: cleanRemarks });

  await logEmailRecordsBestEffort([
    {
      eventId,
      eventType: newStatus === 'In Process' ? 'STATUS_IN_PROCESS' : 'STATUS_PENDING',
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      createdByUid: uid,
      template: emailTemplate,
    },
  ]);
}

export async function markComplaintInProcess(
  complaint: ComplaintRecord,
  actorRole: 'admin1' | 'admin2' | 'management',
  note: string
): Promise<void> {
  return updateComplaintStatus(complaint, actorRole, 'In Process', note);
}

/**
 * Universal Complaint Resolution (Admin 1, Admin 2, OR Management).
 * Marks the complaint as `Resolved` and AUTOMATICALLY queues resolution emails to ALL THREE:
 *   1. Student (registered college email)
 *   2. Registered Admin 1 (privacy-safe — zero student PII)
 *   3. Registered Admin 2 (privacy-safe — zero student PII)
 * Uses deterministic resolutionEventId (`res_${complaintId}`) to prevent duplicate resolution emails.
 */
export async function resolveComplaintDirectly(
  complaint: ComplaintRecord,
  actorRole: 'admin1' | 'admin2' | 'management',
  resolutionDetails: string
): Promise<void> {
  if (isTerminalStatus(complaint.status)) {
    throw new Error('This complaint is already resolved or removed.');
  }

  const currentUser = await requireAuthenticatedUser();
  const uid = currentUser.uid;
  const email = currentUser.email || '';

  const cleanResolution = clampText(resolutionDetails, BLUEPRINT_LIMITS.resolutionDetails.max);
  if (cleanResolution.length < BLUEPRINT_LIMITS.resolutionDetails.min) {
    throw new Error(
      `Resolution details must be at least ${BLUEPRINT_LIMITS.resolutionDetails.min} characters.`
    );
  }

  const resolverRoleLabel: 'Admin 1' | 'Admin 2' | 'Management' =
    actorRole === 'admin1' ? 'Admin 1' : actorRole === 'admin2' ? 'Admin 2' : 'Management';

  const resolutionEventId = makeDeterministicId(`res_${complaint.complaintId}`);
  const complaintRef = doc(db, 'complaints', complaint.complaintId);

  const updatePayload: Record<string, unknown> = {
    status: 'Resolved',
    currentHandlerRole: 'resolved',
    assignedAdmin: 'resolved',
    resolutionDetails: cleanResolution,
    latestRemarks: cleanResolution,
    resolvedByRole: actorRole,
    resolvedByUid: uid,
    resolvedAt: serverTimestamp(),
    resolutionEventId,
    updatedAt: serverTimestamp(),
  };

  if (actorRole === 'admin1') {
    if (!complaint.admin1Viewed || !complaint.admin1ViewedAt) {
      updatePayload.admin1Viewed = true;
      updatePayload.admin1ViewedAt = serverTimestamp();
      updatePayload.admin1ViewedByUid = complaint.admin1ViewedByUid || uid;
      updatePayload.admin1ViewedByEmail = clampText(
        complaint.admin1ViewedByEmail || email,
        BLUEPRINT_LIMITS.email.max
      );
    }
    updatePayload.admin1Remarks = clampText(cleanResolution, BLUEPRINT_LIMITS.remarks.max);
  } else if (actorRole === 'admin2') {
    updatePayload.admin2Remarks = clampText(cleanResolution, BLUEPRINT_LIMITS.remarks.max);
  } else {
    updatePayload.managementDecisionNotes = clampText(cleanResolution, 1000);
  }

  try {
    await updateDoc(complaintRef, updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `complaints/${complaint.complaintId}`);
  }

  const sideBatch = writeBatch(db);
  const historyId = makeSafeId('hist');
  sideBatch.set(doc(db, 'complaintHistory', historyId), {
    historyId,
    eventId: resolutionEventId,
    complaintId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    studentUid: complaint.studentUid,
    stage: 'Resolved' as HistoryStage,
    eventType: 'COMPLAINT_RESOLVED',
    previousValue: complaint.status,
    newValue: 'Resolved',
    actorRole,
    actorUid: uid,
    note: `Resolved by ${resolverRoleLabel}. Resolution Remarks: ${cleanResolution}`,
    remarks: cleanResolution,
    createdAt: serverTimestamp(),
  });

  const stuNotifId = makeSafeId('ntf');
  sideBatch.set(doc(db, 'notifications', stuNotifId), {
    notificationId: stuNotifId,
    targetRole: 'student',
    targetUid: complaint.studentUid,
    complaintId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    eventType: 'COMPLAINT_RESOLVED',
    title: `Complaint Resolved: ${complaint.ticketNumber}`,
    message: `Your complaint "${complaint.title}" has been marked Resolved by ${resolverRoleLabel}.`,
    isRead: false,
    createdByUid: uid,
    createdAt: serverTimestamp(),
  });

  const admin1NotifId = makeSafeId('ntf');
  sideBatch.set(doc(db, 'notifications', admin1NotifId), {
    notificationId: admin1NotifId,
    targetRole: 'admin1',
    targetUid: 'role:admin1',
    complaintId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    eventType: 'COMPLAINT_RESOLVED',
    title: `Ticket Resolved (${resolverRoleLabel}): ${complaint.ticketNumber}`,
    message: `"${complaint.title}" has been resolved by ${resolverRoleLabel}.`,
    isRead: false,
    createdByUid: uid,
    createdAt: serverTimestamp(),
  });

  const admin2NotifId = makeSafeId('ntf');
  sideBatch.set(doc(db, 'notifications', admin2NotifId), {
    notificationId: admin2NotifId,
    targetRole: 'admin2',
    targetUid: 'role:admin2',
    complaintId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    eventType: 'COMPLAINT_RESOLVED',
    title: `Ticket Resolved (${resolverRoleLabel}): ${complaint.ticketNumber}`,
    message: `"${complaint.title}" has been resolved by ${resolverRoleLabel}.`,
    isRead: false,
    createdByUid: uid,
    createdAt: serverTimestamp(),
  });

  if (actorRole !== 'management') {
    const mgmtNotifId = makeSafeId('ntf');
    sideBatch.set(doc(db, 'notifications', mgmtNotifId), {
      notificationId: mgmtNotifId,
      targetRole: 'management',
      targetUid: 'role:management',
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      eventType: 'COMPLAINT_RESOLVED',
      title: `Resolved by ${resolverRoleLabel}: ${complaint.ticketNumber}`,
      message: `"${complaint.title}" (${complaint.category}) was marked Resolved by ${resolverRoleLabel}.`,
      isRead: false,
      createdByUid: uid,
      createdAt: serverTimestamp(),
    });
  }

  const auditId = makeSafeId('aud');
  sideBatch.set(doc(db, 'auditLogs', auditId), {
    logId: auditId,
    actorUid: uid,
    actorRole,
    action: `${actorRole.toUpperCase()}_RESOLVED_COMPLAINT`,
    targetType: 'complaint',
    targetId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    details: `${resolverRoleLabel} (${email || uid}) marked ${complaint.ticketNumber} as Resolved (previous: ${complaint.status}). Resolution: ${cleanResolution}`,
    createdAt: serverTimestamp(),
  });

  try {
    await sideBatch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `complaintHistory+notifications+auditLogs/${complaint.complaintId}`
    );
  }

  const [studentEmail, admin1Email, admin2Email] = buildUniversalResolutionEmails({
    ticketId: complaint.ticketNumber,
    subject: complaint.title,
    resolverRoleLabel,
    remarks: cleanResolution,
  });

  await logEmailRecordsBestEffort(
    [studentEmail, admin1Email, admin2Email].map((tpl) => ({
      eventId: resolutionEventId,
      eventType: 'COMPLAINT_RESOLVED',
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      createdByUid: uid,
      template: tpl,
    }))
  );
}

/**
 * Admin 1 Manual Forwarding to Admin 2 with reason & remarks.
 * Sends Admin 2 Email 2 (privacy-safe), Student Email 4, and Admin 1 confirmation email.
 */
export async function forwardComplaintToAdmin2(
  complaint: ComplaintRecord,
  forwardingReason: string,
  forwardingRemarks?: string
): Promise<void> {
  if (isTerminalStatus(complaint.status)) {
    throw new Error('This complaint is already closed and cannot be forwarded.');
  }

  const currentUser = await requireAuthenticatedUser();
  const uid = currentUser.uid;
  const email = currentUser.email || '';

  const cleanReason = clampText(forwardingReason, BLUEPRINT_LIMITS.forwardingReason.max);
  if (cleanReason.length < BLUEPRINT_LIMITS.forwardingReason.min) {
    throw new Error(
      `Forwarding reason must be at least ${BLUEPRINT_LIMITS.forwardingReason.min} characters.`
    );
  }
  const cleanRemarks = clampText(
    forwardingRemarks && forwardingRemarks.trim().length > 0 ? forwardingRemarks : cleanReason,
    BLUEPRINT_LIMITS.forwardingNote.max
  );

  const preservedStatus = complaint.status === 'In Process' ? 'In Process' : 'Pending';
  const eventId = makeDeterministicId(`fwd_a2_${complaint.complaintId}`);

  const forwardPayload: Record<string, unknown> = {
    status: preservedStatus,
    currentHandlerRole: 'admin2',
    assignedAdmin: 'admin2',
    forwardedToAdmin2: true,
    forwardingReason: cleanReason,
    forwardingNote: cleanRemarks,
    forwardedAt: serverTimestamp(),
    admin1Remarks: cleanRemarks,
    latestRemarks: cleanRemarks,
    updatedAt: serverTimestamp(),
  };

  if (!complaint.admin1Viewed || !complaint.admin1ViewedAt) {
    forwardPayload.admin1Viewed = true;
    forwardPayload.admin1ViewedAt = serverTimestamp();
    forwardPayload.admin1ViewedByUid = complaint.admin1ViewedByUid || uid;
    forwardPayload.admin1ViewedByEmail = clampText(
      complaint.admin1ViewedByEmail || email,
      BLUEPRINT_LIMITS.email.max
    );
  }

  try {
    await updateDoc(doc(db, 'complaints', complaint.complaintId), forwardPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `complaints/${complaint.complaintId}`);
  }

  try {
    const sideBatch = writeBatch(db);
    const historyId = makeSafeId('hist');
    sideBatch.set(doc(db, 'complaintHistory', historyId), {
      historyId,
      eventId,
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      studentUid: complaint.studentUid,
      stage: 'Forwarded to Admin 2' as HistoryStage,
      eventType: 'MANUAL_FORWARD_TO_ADMIN2',
      previousValue: 'Admin 1',
      newValue: 'Admin 2',
      actorRole: 'admin1',
      actorUid: uid,
      note: `Manually forwarded by Admin 1 to Admin 2. Reason: ${cleanReason}`,
      remarks: cleanRemarks,
      createdAt: serverTimestamp(),
    });

    const admin2NotifId = makeSafeId('ntf');
    sideBatch.set(doc(db, 'notifications', admin2NotifId), {
      notificationId: admin2NotifId,
      targetRole: 'admin2',
      targetUid: 'role:admin2',
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      eventType: 'FORWARDED_TO_ADMIN2',
      title: `Forwarded from Admin 1: ${complaint.ticketNumber}`,
      message: `"${complaint.title}" forwarded for Admin 2 review. Reason: ${cleanReason}`,
      isRead: false,
      createdByUid: uid,
      createdAt: serverTimestamp(),
    });

    const studentNotifId = makeSafeId('ntf');
    sideBatch.set(doc(db, 'notifications', studentNotifId), {
      notificationId: studentNotifId,
      targetRole: 'student',
      targetUid: complaint.studentUid,
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      eventType: 'FORWARDED_TO_ADMIN2',
      title: `Forwarded to Admin 2: ${complaint.ticketNumber}`,
      message: `Your complaint "${complaint.title}" was forwarded to Admin 2. Reason: ${cleanReason}`,
      isRead: false,
      createdByUid: uid,
      createdAt: serverTimestamp(),
    });

    const auditId = makeSafeId('aud');
    sideBatch.set(doc(db, 'auditLogs', auditId), {
      logId: auditId,
      actorUid: uid,
      actorRole: 'admin1',
      action: 'FORWARDED_TO_ADMIN2',
      targetType: 'complaint',
      targetId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      details: `Admin 1 (${email || uid}) manually forwarded ${complaint.ticketNumber} to Admin 2. Reason: ${cleanReason}. Remarks: ${cleanRemarks}`,
      createdAt: serverTimestamp(),
    });

    await sideBatch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `complaintHistory+notifications+auditLogs/${complaint.complaintId}`
    );
  }

  await logEmailRecordsBestEffort([
    {
      eventId,
      eventType: 'MANUAL_FORWARD_TO_ADMIN2',
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      createdByUid: uid,
      template: buildAdmin2ManualForwardEmail({
        ticketId: complaint.ticketNumber,
        subject: complaint.title,
        complaintUpdate: cleanReason,
        status: preservedStatus,
        remarks: cleanRemarks,
      }),
    },
    {
      eventId,
      eventType: 'MANUAL_FORWARD_TO_ADMIN2',
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      createdByUid: uid,
      template: buildStudentAdmin2ForwardEmail({
        ticketId: complaint.ticketNumber,
        reason: cleanReason,
      }),
    },
    {
      eventId,
      eventType: 'MANUAL_FORWARD_TO_ADMIN2',
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      createdByUid: uid,
      template: buildAdmin1ForwardConfirmationEmail({
        ticketId: complaint.ticketNumber,
        subject: complaint.title,
        status: preservedStatus,
        remarks: cleanRemarks,
      }),
    },
  ]);
}

/**
 * Admin 2 Forwarding to Management (with reason & remarks).
 * Saves Admin 2 UID and email in Management-only auditLogs, creates an Approval Request record,
 * and queues Management Email + Student Email 5 + Admin 1 & Admin 2 notices.
 */
export async function forwardComplaintToManagement(
  complaint: ComplaintRecord,
  reason: string,
  remarks?: string
): Promise<string> {
  if (isTerminalStatus(complaint.status)) {
    throw new Error('This complaint is already closed and cannot be forwarded to Management.');
  }

  const currentUser = await requireAuthenticatedUser();
  const uid = currentUser.uid;
  const email = currentUser.email || '';

  const cleanReason = clampText(reason, BLUEPRINT_LIMITS.approvalReason.max);
  if (cleanReason.length < BLUEPRINT_LIMITS.approvalReason.min) {
    throw new Error(
      `Forwarding reason must be at least ${BLUEPRINT_LIMITS.approvalReason.min} characters.`
    );
  }
  const cleanRemarks = clampText(
    remarks && remarks.trim().length > 0 ? remarks : cleanReason,
    BLUEPRINT_LIMITS.remarks.max
  );

  const requestId = makeSafeId('apr');
  const year = new Date().getFullYear();
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  const approvalCode = `APR-${year}-${suffix}`;
  const eventId = makeDeterministicId(`fwd_mgmt_${complaint.complaintId}_${requestId}`);
  const preservedStatus = complaint.status === 'In Process' ? 'In Process' : 'Pending';

  try {
    const primaryBatch = writeBatch(db);
    primaryBatch.set(doc(db, 'approvalRequests', requestId), {
      requestId,
      approvalCode,
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      complaintTitle: complaint.title,
      category: complaint.category,
      requestedByUid: uid,
      reason: cleanReason,
      status: 'Pending',
      managementDecisionNotes: '',
      decidedByUid: '',
      forwardedToAdmin1: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    primaryBatch.update(doc(db, 'complaints', complaint.complaintId), {
      status: preservedStatus,
      currentHandlerRole: 'management',
      assignedAdmin: 'management',
      forwardedToManagement: true,
      managementForwardReason: clampText(cleanReason, 500),
      managementForwardRemarks: cleanRemarks,
      managementForwardedAt: serverTimestamp(),
      admin2Remarks: cleanRemarks,
      latestRemarks: cleanRemarks,
      approvalRequestId: requestId,
      approvalStatus: 'Pending',
      updatedAt: serverTimestamp(),
    });

    await primaryBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `approvalRequests/${requestId}`);
  }

  try {
    const sideBatch = writeBatch(db);
    const historyId = makeSafeId('hist');
    sideBatch.set(doc(db, 'complaintHistory', historyId), {
      historyId,
      eventId,
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      studentUid: complaint.studentUid,
      stage: 'Forwarded to Management' as HistoryStage,
      eventType: 'FORWARDED_TO_MANAGEMENT',
      previousValue: 'Admin 2',
      newValue: 'Management',
      actorRole: 'admin2',
      actorUid: uid,
      note: clampText(`Forwarded to Management (${approvalCode}). Reason: ${cleanReason}`, 1500),
      remarks: cleanRemarks,
      createdAt: serverTimestamp(),
    });

    const mgmtNotifId = makeSafeId('ntf');
    sideBatch.set(doc(db, 'notifications', mgmtNotifId), {
      notificationId: mgmtNotifId,
      targetRole: 'management',
      targetUid: 'role:management',
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      eventType: 'FORWARDED_TO_MANAGEMENT',
      title: clampText(`Forwarded to Management (${approvalCode}): ${complaint.ticketNumber}`, 160),
      message: clampText(
        `Admin 2 forwarded "${complaint.title}" for Management review. Reason: ${cleanReason}`,
        1000
      ),
      isRead: false,
      createdByUid: uid,
      createdAt: serverTimestamp(),
    });

    const stuNotifId = makeSafeId('ntf');
    sideBatch.set(doc(db, 'notifications', stuNotifId), {
      notificationId: stuNotifId,
      targetRole: 'student',
      targetUid: complaint.studentUid,
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      eventType: 'FORWARDED_TO_MANAGEMENT',
      title: clampText(`Forwarded to Management: ${complaint.ticketNumber}`, 160),
      message: clampText(
        `Your complaint "${complaint.title}" has been forwarded to Management for executive review.`,
        1000
      ),
      isRead: false,
      createdByUid: uid,
      createdAt: serverTimestamp(),
    });

    const admin1NotifId = makeSafeId('ntf');
    sideBatch.set(doc(db, 'notifications', admin1NotifId), {
      notificationId: admin1NotifId,
      targetRole: 'admin1',
      targetUid: 'role:admin1',
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      eventType: 'FORWARDED_TO_MANAGEMENT',
      title: clampText(`Escalated to Management: ${complaint.ticketNumber}`, 160),
      message: clampText(
        `Admin 2 forwarded "${complaint.title}" to Management (${approvalCode}).`,
        1000
      ),
      isRead: false,
      createdByUid: uid,
      createdAt: serverTimestamp(),
    });

    const auditId = makeSafeId('aud');
    sideBatch.set(doc(db, 'auditLogs', auditId), {
      logId: auditId,
      actorUid: uid,
      actorRole: 'admin2',
      action: 'FORWARDED_TO_MANAGEMENT',
      targetType: 'approval',
      targetId: requestId,
      ticketNumber: complaint.ticketNumber,
      details: clampText(
        `Admin 2 (${email || uid}) forwarded ${complaint.ticketNumber} to Management (${approvalCode}). Reason: ${cleanReason}. Remarks: ${cleanRemarks}`,
        1500
      ),
      createdAt: serverTimestamp(),
    });

    await sideBatch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `complaintHistory+notifications+auditLogs/${complaint.complaintId}`
    );
  }

  await logEmailRecordsBestEffort([
    {
      eventId,
      eventType: 'FORWARDED_TO_MANAGEMENT',
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      createdByUid: uid,
      template: buildManagementForwardEmail({
        ticketId: complaint.ticketNumber,
        subject: complaint.title,
        description: complaint.description,
        status: preservedStatus,
        remarks: cleanRemarks,
      }),
    },
    {
      eventId,
      eventType: 'FORWARDED_TO_MANAGEMENT',
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      createdByUid: uid,
      template: buildStudentManagementForwardEmail({
        ticketId: complaint.ticketNumber,
      }),
    },
    {
      eventId,
      eventType: 'FORWARDED_TO_MANAGEMENT',
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      createdByUid: uid,
      template: buildAdminManagementForwardNoticeEmail({
        recipientRole: 'admin1',
        ticketId: complaint.ticketNumber,
        subject: complaint.title,
        status: preservedStatus,
        remarks: cleanRemarks,
      }),
    },
    {
      eventId,
      eventType: 'FORWARDED_TO_MANAGEMENT',
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      createdByUid: uid,
      template: buildAdminManagementForwardNoticeEmail({
        recipientRole: 'admin2',
        ticketId: complaint.ticketNumber,
        subject: complaint.title,
        status: preservedStatus,
        remarks: cleanRemarks,
      }),
    },
  ]);

  return approvalCode;
}

export async function requestManagementApproval(
  complaint: ComplaintRecord,
  reason: string
): Promise<string> {
  return forwardComplaintToManagement(complaint, reason, reason);
}

export async function decideApprovalRequest(
  requestId: string,
  complaint: ComplaintRecord,
  decision: 'Approved' | 'Rejected',
  decisionNotes: string
): Promise<void> {
  const { uid, email } = await requireAuthenticatedUser();

  const cleanNotes = clampText(decisionNotes, BLUEPRINT_LIMITS.decisionNotes.max);
  if (cleanNotes.length < BLUEPRINT_LIMITS.decisionNotes.min) {
    throw new Error(`Decision notes must be at least ${BLUEPRINT_LIMITS.decisionNotes.min} characters.`);
  }

  const eventId = makeSafeId('dec');

  try {
    const primaryBatch = writeBatch(db);
    primaryBatch.update(doc(db, 'approvalRequests', requestId), {
      status: decision,
      managementDecisionNotes: cleanNotes,
      decidedByUid: uid,
      updatedAt: serverTimestamp(),
    });

    // Never mark Resolved merely because it received approval!
    primaryBatch.update(doc(db, 'complaints', complaint.complaintId), {
      status: decision,
      currentHandlerRole: 'admin2',
      assignedAdmin: 'admin2',
      approvalStatus: decision,
      managementDecisionNotes: clampText(cleanNotes, 1000),
      latestRemarks: cleanNotes,
      updatedAt: serverTimestamp(),
    });

    await primaryBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `approvalRequests/${requestId}`);
  }

  try {
    const sideBatch = writeBatch(db);
    const historyId = makeSafeId('hist');
    sideBatch.set(doc(db, 'complaintHistory', historyId), {
      historyId,
      eventId,
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      studentUid: complaint.studentUid,
      stage: (decision === 'Approved' ? 'Management Approved' : 'Management Rejected') as HistoryStage,
      eventType: `MANAGEMENT_${decision.toUpperCase()}`,
      previousValue: complaint.status,
      newValue: decision,
      actorRole: 'management',
      actorUid: uid,
      note: clampText(cleanNotes, 1500),
      remarks: cleanNotes,
      createdAt: serverTimestamp(),
    });

    const notifId = makeSafeId('ntf');
    sideBatch.set(doc(db, 'notifications', notifId), {
      notificationId: notifId,
      targetRole: 'admin2',
      targetUid: 'role:admin2',
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      eventType: decision === 'Approved' ? 'MANAGEMENT_APPROVED' : 'MANAGEMENT_REJECTED',
      title: clampText(`Management ${decision}: ${complaint.ticketNumber}`, 160),
      message: clampText(
        `Management ${decision.toLowerCase()} "${complaint.title}". Notes: ${cleanNotes}`,
        1000
      ),
      isRead: false,
      createdByUid: uid,
      createdAt: serverTimestamp(),
    });

    const auditId = makeSafeId('aud');
    sideBatch.set(doc(db, 'auditLogs', auditId), {
      logId: auditId,
      actorUid: uid,
      actorRole: 'management',
      action: `MANAGEMENT_${decision.toUpperCase()}_REQUEST`,
      targetType: 'approval',
      targetId: requestId,
      ticketNumber: complaint.ticketNumber,
      details: clampText(
        `Management (${email || uid}) recorded ${decision} for ${complaint.ticketNumber}. Notes: ${cleanNotes}`,
        1500
      ),
      createdAt: serverTimestamp(),
    });

    await sideBatch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `complaintHistory+notifications+auditLogs/${complaint.complaintId}`
    );
  }

  await logEmailRecordsBestEffort([
    {
      eventId,
      eventType: `MANAGEMENT_${decision.toUpperCase()}`,
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      createdByUid: uid,
      template: {
        templateName: 'ADMIN2_MANAGEMENT_DECISION',
        recipientRole: 'admin2',
        recipientLabel: 'Registered Admin 2',
        subject: `SJNEX – Management ${decision} Decision (${complaint.ticketNumber})`,
        bodyText: `Dear Admin 2,

Management has recorded a ${decision} decision for the forwarded ticket.

Ticket ID: ${complaint.ticketNumber}

Complaint Subject: ${complaint.title}

Management Decision: ${decision}

Decision Remarks: ${cleanNotes}

Regards,
SJNEX Administration System.`,
      },
    },
  ]);
}

export async function forwardDecisionToAdmin1(
  requestId: string,
  complaint: ComplaintRecord,
  note?: string
): Promise<void> {
  const { uid } = await requireAuthenticatedUser();

  const cleanNote = clampText(
    note ||
      `Management ${complaint.approvalStatus} decision forwarded by Admin 2 to Admin 1 for execution.`,
    1200
  );

  const eventId = makeSafeId('apf');

  try {
    const primaryBatch = writeBatch(db);
    primaryBatch.update(doc(db, 'approvalRequests', requestId), {
      forwardedToAdmin1: true,
      updatedAt: serverTimestamp(),
    });

    primaryBatch.update(doc(db, 'complaints', complaint.complaintId), {
      approvalForwardedToAdmin1: true,
      currentHandlerRole: 'admin1',
      assignedAdmin: 'admin1',
      latestRemarks: cleanNote,
      updatedAt: serverTimestamp(),
    });

    await primaryBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `approvalRequests/${requestId}`);
  }

  try {
    const sideBatch = writeBatch(db);
    const historyId = makeSafeId('hist');
    sideBatch.set(doc(db, 'complaintHistory', historyId), {
      historyId,
      eventId,
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      studentUid: complaint.studentUid,
      stage: 'Approval Forwarded to Admin 1' as HistoryStage,
      eventType: 'APPROVAL_FORWARDED_ADMIN1',
      previousValue: 'Admin 2',
      newValue: 'Admin 1',
      actorRole: 'admin2',
      actorUid: uid,
      note: clampText(cleanNote, 1500),
      remarks: cleanNote,
      createdAt: serverTimestamp(),
    });

    const notifId = makeSafeId('ntf');
    sideBatch.set(doc(db, 'notifications', notifId), {
      notificationId: notifId,
      targetRole: 'admin1',
      targetUid: 'role:admin1',
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      eventType: 'APPROVAL_FORWARDED_ADMIN1',
      title: clampText(`Management Decision Ready: ${complaint.ticketNumber}`, 160),
      message: clampText(
        `Admin 2 forwarded Management's ${complaint.approvalStatus} decision for "${complaint.title}". Proceed with resolution.`,
        1000
      ),
      isRead: false,
      createdByUid: uid,
      createdAt: serverTimestamp(),
    });

    const auditId = makeSafeId('aud');
    sideBatch.set(doc(db, 'auditLogs', auditId), {
      logId: auditId,
      actorUid: uid,
      actorRole: 'admin2',
      action: 'FORWARDED_APPROVAL_TO_ADMIN1',
      targetType: 'approval',
      targetId: requestId,
      ticketNumber: complaint.ticketNumber,
      details: clampText(cleanNote, 1500),
      createdAt: serverTimestamp(),
    });

    await sideBatch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `complaintHistory+notifications+auditLogs/${complaint.complaintId}`
    );
  }

  await logEmailRecordsBestEffort([
    {
      eventId,
      eventType: 'APPROVAL_FORWARDED_ADMIN1',
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      createdByUid: uid,
      template: {
        templateName: 'ADMIN1_MANAGEMENT_DECISION_FORWARDED',
        recipientRole: 'admin1',
        recipientLabel: 'Registered Admin 1',
        subject: `SJNEX – Management Decision Forwarded (${complaint.ticketNumber})`,
        bodyText: `Dear Admin 1,

Admin 2 has forwarded Management's decision to you for execution.

Ticket ID: ${complaint.ticketNumber}

Complaint Subject: ${complaint.title}

Notes: ${cleanNote}

Regards,
SJNEX Administration System.`,
      },
    },
  ]);
}

export async function removeComplaintByManagement(
  complaint: ComplaintRecord,
  removalReason: string
): Promise<void> {
  const { uid } = await requireAuthenticatedUser();

  const cleanReason = clampText(removalReason, BLUEPRINT_LIMITS.removalReason.max);
  if (cleanReason.length < BLUEPRINT_LIMITS.removalReason.min) {
    throw new Error(`Removal reason must be at least ${BLUEPRINT_LIMITS.removalReason.min} characters.`);
  }

  const eventId = makeSafeId('rem');

  try {
    await updateDoc(doc(db, 'complaints', complaint.complaintId), {
      status: 'Removed',
      currentHandlerRole: 'removed',
      assignedAdmin: 'removed',
      isRemoved: true,
      removalReason: cleanReason,
      removedByUid: uid,
      latestRemarks: cleanReason,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `complaints/${complaint.complaintId}`);
  }

  try {
    const sideBatch = writeBatch(db);
    const historyId = makeSafeId('hist');
    sideBatch.set(doc(db, 'complaintHistory', historyId), {
      historyId,
      eventId,
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      studentUid: complaint.studentUid,
      stage: 'Removed' as HistoryStage,
      eventType: 'COMPLAINT_REMOVED',
      previousValue: complaint.status,
      newValue: 'Removed',
      actorRole: 'management',
      actorUid: uid,
      note: clampText(`Soft-removed from active queues by Management. Reason: ${cleanReason}`, 1500),
      remarks: cleanReason,
      createdAt: serverTimestamp(),
    });

    const admin1NotifId = makeSafeId('ntf');
    sideBatch.set(doc(db, 'notifications', admin1NotifId), {
      notificationId: admin1NotifId,
      targetRole: 'admin1',
      targetUid: 'role:admin1',
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      eventType: 'COMPLAINT_REMOVED',
      title: clampText(`Complaint Removed by Management: ${complaint.ticketNumber}`, 160),
      message: clampText(
        `"${complaint.title}" was removed from active lists by Management. Reason: ${cleanReason}`,
        1000
      ),
      isRead: false,
      createdByUid: uid,
      createdAt: serverTimestamp(),
    });

    const admin2NotifId = makeSafeId('ntf');
    sideBatch.set(doc(db, 'notifications', admin2NotifId), {
      notificationId: admin2NotifId,
      targetRole: 'admin2',
      targetUid: 'role:admin2',
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      eventType: 'COMPLAINT_REMOVED',
      title: clampText(`Complaint Removed by Management: ${complaint.ticketNumber}`, 160),
      message: clampText(
        `"${complaint.title}" was removed from active lists by Management. Reason: ${cleanReason}`,
        1000
      ),
      isRead: false,
      createdByUid: uid,
      createdAt: serverTimestamp(),
    });

    const auditId = makeSafeId('aud');
    sideBatch.set(doc(db, 'auditLogs', auditId), {
      logId: auditId,
      actorUid: uid,
      actorRole: 'management',
      action: 'COMPLAINT_SOFT_REMOVED',
      targetType: 'complaint',
      targetId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      details: clampText(`Soft-deleted complaint. Mandatory reason: ${cleanReason}`, 1500),
      createdAt: serverTimestamp(),
    });

    await sideBatch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `complaintHistory+notifications+auditLogs/${complaint.complaintId}`
    );
  }

  await logEmailRecordsBestEffort([
    {
      eventId,
      eventType: 'COMPLAINT_REMOVED',
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      createdByUid: uid,
      template: {
        templateName: 'ADMIN1_COMPLAINT_REMOVED',
        recipientRole: 'admin1',
        recipientLabel: 'Registered Admin 1',
        subject: `SJNEX – Governance Removal Recorded (${complaint.ticketNumber})`,
        bodyText: `Dear Admin 1,

Management removed the following ticket from active queues.

Ticket ID: ${complaint.ticketNumber}

Complaint Subject: ${complaint.title}

Recorded Reason: ${cleanReason}

Regards,
SJNEX Administration System.`,
      },
    },
  ]);
}

export async function toggleNotificationRead(notificationId: string, isRead: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { isRead });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function markAllNotificationsRead(notificationIds: string[]): Promise<void> {
  if (notificationIds.length === 0) return;
  const batch = writeBatch(db);
  notificationIds.slice(0, 50).forEach((id) => {
    batch.update(doc(db, 'notifications', id), { isRead: true });
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'notifications/batch');
  }
}

export async function updateStudentProfile(
  uid: string,
  updates: {
    fullName: string;
    collegeEmail: string;
    rollNumber: string;
    department: string;
    academicYear: string;
    section: string;
  }
): Promise<void> {
  const cleanCollegeEmail = normalizeCollegeEmail(updates.collegeEmail);
  if (!isValidCollegeEmail(cleanCollegeEmail)) {
    throw new Error('College Email must be a valid @sjcet.ac.in address (e.g., 25g31a3105@sjcet.ac.in).');
  }
  try {
    await updateDoc(doc(db, 'users', uid), {
      fullName: clampText(updates.fullName, BLUEPRINT_LIMITS.fullName.max),
      collegeEmail: cleanCollegeEmail,
      rollNumber: clampText(updates.rollNumber.toUpperCase(), BLUEPRINT_LIMITS.rollNumber.max),
      department: clampText(updates.department, BLUEPRINT_LIMITS.department.max),
      academicYear: clampText(updates.academicYear, BLUEPRINT_LIMITS.academicYear.max),
      section: clampText(updates.section, BLUEPRINT_LIMITS.section.max),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function provisionStaffMemberByManagement(input: {
  fullName: string;
  email: string;
  password: string;
  role: 'admin1' | 'admin2';
  department: string;
  designation: string;
}): Promise<{ uid: string; verificationSent: boolean }> {
  const { uid: managerUid } = await requireAuthenticatedUser();

  if (input.role !== 'admin1' && input.role !== 'admin2') {
    throw new Error('Only unassigned Admin 1 or Admin 2 slots can be provisioned here.');
  }

  const existingSlotSnap = await getDoc(doc(db, 'roleSlots', input.role));
  if (existingSlotSnap.exists()) {
    throw new Error(
      `${input.role === 'admin1' ? 'Admin 1' : 'Admin 2'} already has a registered authorized account (${existingSlotSnap.data().activeEmail}). Only one account per role is permitted.`
    );
  }

  const cleanName = clampText(input.fullName, BLUEPRINT_LIMITS.fullName.max);
  const cleanEmail = clampText(input.email.toLowerCase(), BLUEPRINT_LIMITS.email.max);
  const cleanDept = clampText(input.department || 'Administration', BLUEPRINT_LIMITS.department.max);
  const cleanDesig = clampText(input.designation || input.role.toUpperCase(), BLUEPRINT_LIMITS.designation.max);

  const { uid, verificationSent } = await createStaffAuthAccountWithoutSignOut(cleanEmail, input.password);

  const batch = writeBatch(db);
  const auditId = makeSafeId('aud');

  batch.set(doc(db, 'users', uid), {
    uid,
    fullName: cleanName,
    email: cleanEmail,
    collegeEmail: '',
    rollNumber: '',
    department: cleanDept,
    academicYear: '',
    section: '',
    designation: cleanDesig,
    role: input.role,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'userRoles', uid), {
    uid,
    role: input.role,
    email: cleanEmail,
    displayName: cleanName,
    isActive: true,
    assignedBy: managerUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'roleSlots', input.role), {
    role: input.role,
    activeUid: uid,
    activeEmail: cleanEmail,
    activeDisplayName: cleanName,
    transferVersion: 1,
    previousUid: '',
    previousEmail: '',
    lastTransferAuditId: auditId,
    assignedByUid: managerUid,
    assignedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'auditLogs', auditId), {
    logId: auditId,
    actorUid: managerUid,
    actorRole: 'management',
    action: 'STAFF_ACCOUNT_PROVISIONED',
    targetType: 'role',
    targetId: input.role,
    ticketNumber: '',
    details: `Provisioned initial singleton ${input.role} account for ${cleanName} (${cleanEmail}, UID: ${uid}).`,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return { uid, verificationSent };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `roleSlots/${input.role}`);
  }
}

export async function updateUserRoleByManagement(
  targetUid: string,
  targetEmail: string,
  displayName: string,
  newRole: UserRoleType,
  isActive: boolean,
  hasExistingRoleDoc: boolean
): Promise<void> {
  const { uid: managerUid } = await requireAuthenticatedUser();

  const cleanName = clampText(displayName, BLUEPRINT_LIMITS.fullName.max);
  const auditId = makeSafeId('aud');

  try {
    if (newRole === 'admin1' || newRole === 'admin2') {
      if (!isActive) {
        const batch = writeBatch(db);
        batch.update(doc(db, 'userRoles', targetUid), {
          role: newRole,
          displayName: cleanName,
          isActive: false,
          assignedBy: managerUid,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'auditLogs', auditId), {
          logId: auditId,
          actorUid: managerUid,
          actorRole: 'management',
          action: 'LEGACY_STAFF_DEACTIVATED',
          targetType: 'role',
          targetId: targetUid,
          ticketNumber: '',
          details: `Deactivated legacy ${newRole} record for ${targetEmail}.`,
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        return;
      }

      const slotSnap = await getDoc(doc(db, 'roleSlots', newRole));
      if (slotSnap.exists()) {
        throw new Error(
          `${newRole === 'admin1' ? 'Admin 1' : 'Admin 2'} is already assigned to ${slotSnap.data().activeEmail}. Multiple accounts cannot hold the same privileged role.`
        );
      }

      const batch = writeBatch(db);
      if (hasExistingRoleDoc) {
        batch.update(doc(db, 'userRoles', targetUid), {
          role: newRole,
          displayName: cleanName,
          isActive: true,
          assignedBy: managerUid,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(doc(db, 'userRoles', targetUid), {
          uid: targetUid,
          role: newRole,
          email: targetEmail,
          displayName: cleanName,
          isActive: true,
          assignedBy: managerUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      batch.set(doc(db, 'roleSlots', newRole), {
        role: newRole,
        activeUid: targetUid,
        activeEmail: targetEmail,
        activeDisplayName: cleanName,
        transferVersion: 1,
        previousUid: '',
        previousEmail: '',
        lastTransferAuditId: auditId,
        assignedByUid: managerUid,
        assignedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'auditLogs', auditId), {
        logId: auditId,
        actorUid: managerUid,
        actorRole: 'management',
        action: 'SINGLETON_ROLE_BOUND',
        targetType: 'role',
        targetId: newRole,
        ticketNumber: '',
        details: `Bound ${targetEmail} (UID: ${targetUid}) as the authorized ${newRole} account.`,
        createdAt: serverTimestamp(),
      });
      await batch.commit();

      await updateDoc(doc(db, 'users', targetUid), {
        role: newRole,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
      return;
    }

    if (newRole === 'management') {
      throw new Error(
        'Management is strictly limited to one authorized account. Additional Management accounts cannot be assigned here.'
      );
    }

    const batch = writeBatch(db);
    if (hasExistingRoleDoc) {
      batch.update(doc(db, 'userRoles', targetUid), {
        role: 'student',
        displayName: cleanName,
        isActive,
        assignedBy: managerUid,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(doc(db, 'userRoles', targetUid), {
        uid: targetUid,
        role: 'student',
        email: targetEmail,
        displayName: cleanName,
        isActive,
        assignedBy: managerUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'auditLogs', auditId), {
      logId: auditId,
      actorUid: managerUid,
      actorRole: 'management',
      action: 'STUDENT_STATUS_UPDATED',
      targetType: 'role',
      targetId: targetUid,
      ticketNumber: '',
      details: `Set student account ${targetEmail} active status to ${isActive}.`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    if (error instanceof Error && !error.message.startsWith('{')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `userRoles/${targetUid}`);
  }
}
