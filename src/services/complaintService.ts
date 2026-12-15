import {
  collection,
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  writeBatch,
  updateDoc,
  setDoc,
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
  isValidCollegeEmail,
  normalizeCollegeEmail,
} from '../types/sjnex';

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function clampText(value: string, max: number): string {
  return value.trim().slice(0, max);
}

const FREE_TIER_EMAIL_REASON =
  'Automated SMTP/Cloud Functions email dispatch is paused under the strict ₹0 Spark tier policy. Real-time in-app Firestore notification delivered.';

interface EmailTemplatePayload {
  subject: string;
  templateName: string;
  bodyPreview: string;
}

function buildEmailTemplate(
  event:
    | 'new_complaint'
    | 'forwarded_admin2'
    | 'direct_solved'
    | 'approval_requested'
    | 'management_decision'
    | 'approval_forwarded'
    | 'complaint_removed',
  ticketNumber: string,
  title: string,
  detail: string
): EmailTemplatePayload {
  switch (event) {
    case 'new_complaint':
      return {
        templateName: 'SJNEX_NEW_COMPLAINT_ADMIN1',
        subject: `[SJNEX] New Complaint Logged: ${ticketNumber}`,
        bodyPreview: `Ticket ${ticketNumber} ("${title}") has been submitted and assigned to Admin 1 for initial review. Summary: ${detail}`,
      };
    case 'forwarded_admin2':
      return {
        templateName: 'SJNEX_FORWARDED_ADMIN2',
        subject: `[SJNEX] Complaint Forwarded for Action: ${ticketNumber}`,
        bodyPreview: `Ticket ${ticketNumber} ("${title}") was forwarded by Admin 1 to Admin 2. Forwarding Note: ${detail}`,
      };
    case 'direct_solved':
      return {
        templateName: 'SJNEX_COMPLAINT_SOLVED',
        subject: `[SJNEX] Complaint Resolved: ${ticketNumber}`,
        bodyPreview: `Ticket ${ticketNumber} ("${title}") has been marked as Solved. Resolution Summary: ${detail}`,
      };
    case 'approval_requested':
      return {
        templateName: 'SJNEX_APPROVAL_REQUEST',
        subject: `[SJNEX] Management Approval Required: ${ticketNumber}`,
        bodyPreview: `Admin 2 has requested Management approval for ticket ${ticketNumber} ("${title}"). Reason: ${detail}`,
      };
    case 'management_decision':
      return {
        templateName: 'SJNEX_MANAGEMENT_DECISION',
        subject: `[SJNEX] Management Decision Recorded: ${ticketNumber}`,
        bodyPreview: `Management has recorded a decision on ticket ${ticketNumber} ("${title}"). Decision Details: ${detail}`,
      };
    case 'approval_forwarded':
      return {
        templateName: 'SJNEX_APPROVAL_TO_ADMIN1',
        subject: `[SJNEX] Management Decision Forwarded: ${ticketNumber}`,
        bodyPreview: `Admin 2 forwarded Management's decision for ticket ${ticketNumber} ("${title}") to Admin 1 for follow-up. Notes: ${detail}`,
      };
    case 'complaint_removed':
      return {
        templateName: 'SJNEX_COMPLAINT_REMOVED',
        subject: `[SJNEX] Governance Removal Recorded: ${ticketNumber}`,
        bodyPreview: `Management removed ticket ${ticketNumber} ("${title}") from active lists. Recorded Reason: ${detail}`,
      };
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
  const uid = auth.currentUser?.uid;
  const email = auth.currentUser?.email;
  if (!uid || !email) {
    throw new Error('Authentication required to raise a complaint.');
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
  const historyId = makeSafeId('hist');
  const notifId = makeSafeId('ntf');
  const auditId = makeSafeId('aud');
  const emailLogId = makeSafeId('eml');

  const counterRef = doc(db, 'counters', counterId);
  const complaintRef = doc(db, 'complaints', complaintId);
  const privateLinkRef = doc(db, 'complaintPrivateLinks', complaintId);
  const complaintPhotoRef = doc(db, 'complaintPhotos', complaintId);
  const historyRef = doc(db, 'complaintHistory', historyId);
  const notifRef = doc(db, 'notifications', notifId);
  const auditRef = doc(db, 'auditLogs', auditId);
  const emailLogRef = doc(db, 'emailLogs', emailLogId);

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
        status: 'Assigned to Admin 1',
        currentHandlerRole: 'admin1',
        forwardedToAdmin2: false,
        forwardingNote: '',
        approvalRequestId: '',
        approvalStatus: 'None',
        approvalForwardedToAdmin1: false,
        managementDecisionNotes: '',
        resolutionDetails: '',
        resolvedByRole: '',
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

      // 3. Initial workflow timeline entry (zero PII)
      tx.set(historyRef, {
        historyId,
        complaintId,
        ticketNumber: formattedTicket,
        studentUid: uid,
        stage: 'Complaint Submitted' as HistoryStage,
        actorRole: 'student',
        actorUid: uid,
        note: `Complaint logged under ${input.category} (${location}) and routed to Admin 1.`,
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
        message: `${title} (${input.category} · ${location}) requires Admin 1 review.`,
        isRead: false,
        createdByUid: uid,
        createdAt: serverTimestamp(),
      });

      // 5. Governance audit log
      tx.set(auditRef, {
        logId: auditId,
        actorUid: uid,
        actorRole: 'student',
        action: 'COMPLAINT_SUBMITTED',
        targetType: 'complaint',
        targetId: complaintId,
        ticketNumber: formattedTicket,
        details: `Submitted ${input.category} complaint at ${location}.`,
        createdAt: serverTimestamp(),
      });

      // 6. Honest ₹0 email event log
      const tpl = buildEmailTemplate('new_complaint', formattedTicket, title, `${input.category} at ${location}`);
      tx.set(emailLogRef, {
        emailLogId,
        complaintId,
        ticketNumber: formattedTicket,
        recipientRole: 'admin1',
        recipientLabel: 'Admin 1 Desk',
        subject: tpl.subject,
        templateName: tpl.templateName,
        bodyPreview: clampText(tpl.bodyPreview, 2000),
        deliveryStatus: 'pending_free_tier',
        reason: FREE_TIER_EMAIL_REASON,
        createdByUid: uid,
        createdAt: serverTimestamp(),
      });

      return formattedTicket;
    });

    return { complaintId, ticketNumber };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `complaints/${complaintId}`);
  }
}

export async function markComplaintInProcess(
  complaint: ComplaintRecord,
  actorRole: 'admin1' | 'admin2',
  note: string
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Authentication required.');

  const cleanNote = clampText(
    note || `Complaint review started by ${actorRole === 'admin1' ? 'Admin 1' : 'Admin 2'}.`,
    1500
  );

  const batch = writeBatch(db);
  const complaintRef = doc(db, 'complaints', complaint.complaintId);
  const historyId = makeSafeId('hist');
  const auditId = makeSafeId('aud');

  batch.update(complaintRef, {
    status: 'In Process',
    currentHandlerRole: actorRole,
    resolutionDetails: complaint.resolutionDetails,
    resolvedByRole: '',
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'complaintHistory', historyId), {
    historyId,
    complaintId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    studentUid: complaint.studentUid,
    stage: 'In Process' as HistoryStage,
    actorRole,
    actorUid: uid,
    note: cleanNote,
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'auditLogs', auditId), {
    logId: auditId,
    actorUid: uid,
    actorRole,
    action: `${actorRole.toUpperCase()}_MARKED_IN_PROCESS`,
    targetType: 'complaint',
    targetId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    details: cleanNote,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `complaints/${complaint.complaintId}`);
  }
}

export async function resolveComplaintDirectly(
  complaint: ComplaintRecord,
  actorRole: 'admin1' | 'admin2',
  resolutionDetails: string
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Authentication required.');

  const cleanResolution = clampText(resolutionDetails, BLUEPRINT_LIMITS.resolutionDetails.max);
  if (cleanResolution.length < BLUEPRINT_LIMITS.resolutionDetails.min) {
    throw new Error(`Resolution details must be at least ${BLUEPRINT_LIMITS.resolutionDetails.min} characters.`);
  }

  const batch = writeBatch(db);
  const complaintRef = doc(db, 'complaints', complaint.complaintId);

  batch.update(complaintRef, {
    status: 'Solved',
    currentHandlerRole: 'resolved',
    resolutionDetails: cleanResolution,
    resolvedByRole: actorRole,
    updatedAt: serverTimestamp(),
  });

  const historyId = makeSafeId('hist');
  batch.set(doc(db, 'complaintHistory', historyId), {
    historyId,
    complaintId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    studentUid: complaint.studentUid,
    stage: 'Solved' as HistoryStage,
    actorRole,
    actorUid: uid,
    note: cleanResolution,
    createdAt: serverTimestamp(),
  });

  const actorTitle = actorRole === 'admin1' ? 'Admin 1' : 'Admin 2';
  const peerRole: UserRoleType = actorRole === 'admin1' ? 'admin2' : 'admin1';

  // Notify Student
  const stuNotifId = makeSafeId('ntf');
  batch.set(doc(db, 'notifications', stuNotifId), {
    notificationId: stuNotifId,
    targetRole: 'student',
    targetUid: complaint.studentUid,
    complaintId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    eventType: 'COMPLAINT_SOLVED',
    title: `Complaint Solved: ${complaint.ticketNumber}`,
    message: `Your complaint "${complaint.title}" has been resolved by ${actorTitle}.`,
    isRead: false,
    createdByUid: uid,
    createdAt: serverTimestamp(),
  });

  // Notify Peer Admin (Admin 2 if Admin 1 solved; Admin 1 if Admin 2 solved)
  const peerNotifId = makeSafeId('ntf');
  batch.set(doc(db, 'notifications', peerNotifId), {
    notificationId: peerNotifId,
    targetRole: peerRole,
    targetUid: `role:${peerRole}`,
    complaintId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    eventType: `${actorRole.toUpperCase()}_DIRECT_SOLVED`,
    title: `${actorTitle} Resolved ${complaint.ticketNumber}`,
    message: `"${complaint.title}" was directly resolved by ${actorTitle}.`,
    isRead: false,
    createdByUid: uid,
    createdAt: serverTimestamp(),
  });

  // Notify Management
  const mgmtNotifId = makeSafeId('ntf');
  batch.set(doc(db, 'notifications', mgmtNotifId), {
    notificationId: mgmtNotifId,
    targetRole: 'management',
    targetUid: 'role:management',
    complaintId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    eventType: `${actorRole.toUpperCase()}_DIRECT_SOLVED`,
    title: `Resolved by ${actorTitle}: ${complaint.ticketNumber}`,
    message: `"${complaint.title}" (${complaint.category}) resolved directly by ${actorTitle}.`,
    isRead: false,
    createdByUid: uid,
    createdAt: serverTimestamp(),
  });

  // Audit log
  const auditId = makeSafeId('aud');
  batch.set(doc(db, 'auditLogs', auditId), {
    logId: auditId,
    actorUid: uid,
    actorRole,
    action: `${actorRole.toUpperCase()}_RESOLVED_COMPLAINT`,
    targetType: 'complaint',
    targetId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    details: cleanResolution,
    createdAt: serverTimestamp(),
  });

  // Email log (pending free tier)
  const emailLogId = makeSafeId('eml');
  const tpl = buildEmailTemplate('direct_solved', complaint.ticketNumber, complaint.title, cleanResolution);
  batch.set(doc(db, 'emailLogs', emailLogId), {
    emailLogId,
    complaintId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    recipientRole: 'student',
    recipientLabel: `Ticket Owner (${complaint.ticketNumber})`,
    subject: tpl.subject,
    templateName: tpl.templateName,
    bodyPreview: clampText(tpl.bodyPreview, 2000),
    deliveryStatus: 'pending_free_tier',
    reason: FREE_TIER_EMAIL_REASON,
    createdByUid: uid,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `complaints/${complaint.complaintId}`);
  }
}

export async function forwardComplaintToAdmin2(
  complaint: ComplaintRecord,
  forwardingNote: string
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Authentication required.');

  const cleanNote = clampText(forwardingNote, BLUEPRINT_LIMITS.forwardingNote.max);
  if (cleanNote.length < BLUEPRINT_LIMITS.forwardingNote.min) {
    throw new Error(`Forwarding note must be at least ${BLUEPRINT_LIMITS.forwardingNote.min} characters.`);
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'complaints', complaint.complaintId), {
    status: 'Forwarded to Admin 2',
    currentHandlerRole: 'admin2',
    forwardedToAdmin2: true,
    forwardingNote: cleanNote,
    updatedAt: serverTimestamp(),
  });

  const historyId = makeSafeId('hist');
  batch.set(doc(db, 'complaintHistory', historyId), {
    historyId,
    complaintId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    studentUid: complaint.studentUid,
    stage: 'Forwarded to Admin 2' as HistoryStage,
    actorRole: 'admin1',
    actorUid: uid,
    note: cleanNote,
    createdAt: serverTimestamp(),
  });

  const notifId = makeSafeId('ntf');
  batch.set(doc(db, 'notifications', notifId), {
    notificationId: notifId,
    targetRole: 'admin2',
    targetUid: 'role:admin2',
    complaintId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    eventType: 'FORWARDED_TO_ADMIN2',
    title: `Forwarded from Admin 1: ${complaint.ticketNumber}`,
    message: `"${complaint.title}" forwarded for Admin 2 review. Note: ${cleanNote}`,
    isRead: false,
    createdByUid: uid,
    createdAt: serverTimestamp(),
  });

  const auditId = makeSafeId('aud');
  batch.set(doc(db, 'auditLogs', auditId), {
    logId: auditId,
    actorUid: uid,
    actorRole: 'admin1',
    action: 'FORWARDED_TO_ADMIN2',
    targetType: 'complaint',
    targetId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    details: cleanNote,
    createdAt: serverTimestamp(),
  });

  const emailLogId = makeSafeId('eml');
  const tpl = buildEmailTemplate('forwarded_admin2', complaint.ticketNumber, complaint.title, cleanNote);
  batch.set(doc(db, 'emailLogs', emailLogId), {
    emailLogId,
    complaintId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    recipientRole: 'admin2',
    recipientLabel: 'Admin 2 Desk',
    subject: tpl.subject,
    templateName: tpl.templateName,
    bodyPreview: clampText(tpl.bodyPreview, 2000),
    deliveryStatus: 'pending_free_tier',
    reason: FREE_TIER_EMAIL_REASON,
    createdByUid: uid,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `complaints/${complaint.complaintId}`);
  }
}

export async function requestManagementApproval(
  complaint: ComplaintRecord,
  reason: string
): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Authentication required.');

  const cleanReason = clampText(reason, BLUEPRINT_LIMITS.approvalReason.max);
  if (cleanReason.length < BLUEPRINT_LIMITS.approvalReason.min) {
    throw new Error(`Approval reason must be at least ${BLUEPRINT_LIMITS.approvalReason.min} characters.`);
  }

  const requestId = makeSafeId('apr');
  const year = new Date().getFullYear();
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  const approvalCode = `APR-${year}-${suffix}`;

  const batch = writeBatch(db);

  batch.set(doc(db, 'approvalRequests', requestId), {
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

  batch.update(doc(db, 'complaints', complaint.complaintId), {
    status: 'Pending Management Approval',
    currentHandlerRole: 'management',
    approvalRequestId: requestId,
    approvalStatus: 'Pending',
    updatedAt: serverTimestamp(),
  });

  const historyId = makeSafeId('hist');
  batch.set(doc(db, 'complaintHistory', historyId), {
    historyId,
    complaintId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    studentUid: complaint.studentUid,
    stage: 'Management Approval Requested' as HistoryStage,
    actorRole: 'admin2',
    actorUid: uid,
    note: `Escalation ${approvalCode}: ${cleanReason}`,
    createdAt: serverTimestamp(),
  });

  const notifId = makeSafeId('ntf');
  batch.set(doc(db, 'notifications', notifId), {
    notificationId: notifId,
    targetRole: 'management',
    targetUid: 'role:management',
    complaintId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    eventType: 'APPROVAL_REQUESTED',
    title: `Approval Needed (${approvalCode}): ${complaint.ticketNumber}`,
    message: `Admin 2 requested approval for "${complaint.title}". Reason: ${cleanReason}`,
    isRead: false,
    createdByUid: uid,
    createdAt: serverTimestamp(),
  });

  const auditId = makeSafeId('aud');
  batch.set(doc(db, 'auditLogs', auditId), {
    logId: auditId,
    actorUid: uid,
    actorRole: 'admin2',
    action: 'REQUESTED_MANAGEMENT_APPROVAL',
    targetType: 'approval',
    targetId: requestId,
    ticketNumber: complaint.ticketNumber,
    details: `${approvalCode}: ${cleanReason}`,
    createdAt: serverTimestamp(),
  });

  const emailLogId = makeSafeId('eml');
  const tpl = buildEmailTemplate('approval_requested', complaint.ticketNumber, complaint.title, cleanReason);
  batch.set(doc(db, 'emailLogs', emailLogId), {
    emailLogId,
    complaintId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    recipientRole: 'management',
    recipientLabel: 'SJCET Management Office',
    subject: tpl.subject,
    templateName: tpl.templateName,
    bodyPreview: clampText(tpl.bodyPreview, 2000),
    deliveryStatus: 'pending_free_tier',
    reason: FREE_TIER_EMAIL_REASON,
    createdByUid: uid,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return approvalCode;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `approvalRequests/${requestId}`);
  }
}

export async function decideApprovalRequest(
  requestId: string,
  complaint: ComplaintRecord,
  decision: 'Approved' | 'Rejected',
  decisionNotes: string
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Authentication required.');

  const cleanNotes = clampText(decisionNotes, BLUEPRINT_LIMITS.decisionNotes.max);
  if (cleanNotes.length < BLUEPRINT_LIMITS.decisionNotes.min) {
    throw new Error(`Decision notes must be at least ${BLUEPRINT_LIMITS.decisionNotes.min} characters.`);
  }

  const batch = writeBatch(db);

  batch.update(doc(db, 'approvalRequests', requestId), {
    status: decision,
    managementDecisionNotes: cleanNotes,
    decidedByUid: uid,
    updatedAt: serverTimestamp(),
  });

  // Never mark Solved merely because it received approval!
  batch.update(doc(db, 'complaints', complaint.complaintId), {
    status: decision,
    currentHandlerRole: 'admin2',
    approvalStatus: decision,
    managementDecisionNotes: cleanNotes,
    updatedAt: serverTimestamp(),
  });

  const historyId = makeSafeId('hist');
  batch.set(doc(db, 'complaintHistory', historyId), {
    historyId,
    complaintId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    studentUid: complaint.studentUid,
    stage: (decision === 'Approved' ? 'Management Approved' : 'Management Rejected') as HistoryStage,
    actorRole: 'management',
    actorUid: uid,
    note: cleanNotes,
    createdAt: serverTimestamp(),
  });

  const notifId = makeSafeId('ntf');
  batch.set(doc(db, 'notifications', notifId), {
    notificationId: notifId,
    targetRole: 'admin2',
    targetUid: 'role:admin2',
    complaintId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    eventType: decision === 'Approved' ? 'MANAGEMENT_APPROVED' : 'MANAGEMENT_REJECTED',
    title: `Management ${decision}: ${complaint.ticketNumber}`,
    message: `Management ${decision.toLowerCase()} "${complaint.title}". Notes: ${cleanNotes}`,
    isRead: false,
    createdByUid: uid,
    createdAt: serverTimestamp(),
  });

  const auditId = makeSafeId('aud');
  batch.set(doc(db, 'auditLogs', auditId), {
    logId: auditId,
    actorUid: uid,
    actorRole: 'management',
    action: `MANAGEMENT_${decision.toUpperCase()}_REQUEST`,
    targetType: 'approval',
    targetId: requestId,
    ticketNumber: complaint.ticketNumber,
    details: cleanNotes,
    createdAt: serverTimestamp(),
  });

  const emailLogId = makeSafeId('eml');
  const tpl = buildEmailTemplate(
    'management_decision',
    complaint.ticketNumber,
    complaint.title,
    `${decision} — ${cleanNotes}`
  );
  batch.set(doc(db, 'emailLogs', emailLogId), {
    emailLogId,
    complaintId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    recipientRole: 'admin2',
    recipientLabel: 'Admin 2 Desk',
    subject: tpl.subject,
    templateName: tpl.templateName,
    bodyPreview: clampText(tpl.bodyPreview, 2000),
    deliveryStatus: 'pending_free_tier',
    reason: FREE_TIER_EMAIL_REASON,
    createdByUid: uid,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `approvalRequests/${requestId}`);
  }
}

export async function forwardDecisionToAdmin1(
  requestId: string,
  complaint: ComplaintRecord,
  note?: string
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Authentication required.');

  const cleanNote = clampText(
    note ||
      `Management ${complaint.approvalStatus} decision forwarded by Admin 2 to Admin 1 for execution.`,
    1200
  );

  const batch = writeBatch(db);

  batch.update(doc(db, 'approvalRequests', requestId), {
    forwardedToAdmin1: true,
    updatedAt: serverTimestamp(),
  });

  batch.update(doc(db, 'complaints', complaint.complaintId), {
    approvalForwardedToAdmin1: true,
    currentHandlerRole: 'admin1',
    updatedAt: serverTimestamp(),
  });

  const historyId = makeSafeId('hist');
  batch.set(doc(db, 'complaintHistory', historyId), {
    historyId,
    complaintId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    studentUid: complaint.studentUid,
    stage: 'Approval Forwarded to Admin 1' as HistoryStage,
    actorRole: 'admin2',
    actorUid: uid,
    note: cleanNote,
    createdAt: serverTimestamp(),
  });

  const notifId = makeSafeId('ntf');
  batch.set(doc(db, 'notifications', notifId), {
    notificationId: notifId,
    targetRole: 'admin1',
    targetUid: 'role:admin1',
    complaintId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    eventType: 'APPROVAL_FORWARDED_ADMIN1',
    title: `Management Decision Ready: ${complaint.ticketNumber}`,
    message: `Admin 2 forwarded Management's ${complaint.approvalStatus} decision for "${complaint.title}". Proceed with resolution.`,
    isRead: false,
    createdByUid: uid,
    createdAt: serverTimestamp(),
  });

  const auditId = makeSafeId('aud');
  batch.set(doc(db, 'auditLogs', auditId), {
    logId: auditId,
    actorUid: uid,
    actorRole: 'admin2',
    action: 'FORWARDED_APPROVAL_TO_ADMIN1',
    targetType: 'approval',
    targetId: requestId,
    ticketNumber: complaint.ticketNumber,
    details: cleanNote,
    createdAt: serverTimestamp(),
  });

  const emailLogId = makeSafeId('eml');
  const tpl = buildEmailTemplate('approval_forwarded', complaint.ticketNumber, complaint.title, cleanNote);
  batch.set(doc(db, 'emailLogs', emailLogId), {
    emailLogId,
    complaintId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    recipientRole: 'admin1',
    recipientLabel: 'Admin 1 Desk',
    subject: tpl.subject,
    templateName: tpl.templateName,
    bodyPreview: clampText(tpl.bodyPreview, 2000),
    deliveryStatus: 'pending_free_tier',
    reason: FREE_TIER_EMAIL_REASON,
    createdByUid: uid,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `approvalRequests/${requestId}`);
  }
}

export async function removeComplaintByManagement(
  complaint: ComplaintRecord,
  removalReason: string
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Authentication required.');

  const cleanReason = clampText(removalReason, BLUEPRINT_LIMITS.removalReason.max);
  if (cleanReason.length < BLUEPRINT_LIMITS.removalReason.min) {
    throw new Error(`Removal reason must be at least ${BLUEPRINT_LIMITS.removalReason.min} characters.`);
  }

  const batch = writeBatch(db);

  batch.update(doc(db, 'complaints', complaint.complaintId), {
    status: 'Removed',
    currentHandlerRole: 'removed',
    isRemoved: true,
    removalReason: cleanReason,
    removedByUid: uid,
    updatedAt: serverTimestamp(),
  });

  const historyId = makeSafeId('hist');
  batch.set(doc(db, 'complaintHistory', historyId), {
    historyId,
    complaintId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    studentUid: complaint.studentUid,
    stage: 'Removed' as HistoryStage,
    actorRole: 'management',
    actorUid: uid,
    note: `Soft-removed from active queues by Management. Reason: ${cleanReason}`,
    createdAt: serverTimestamp(),
  });

  // Notify relevant authorized staff (Admin 1 & Admin 2)
  const admin1NotifId = makeSafeId('ntf');
  batch.set(doc(db, 'notifications', admin1NotifId), {
    notificationId: admin1NotifId,
    targetRole: 'admin1',
    targetUid: 'role:admin1',
    complaintId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    eventType: 'COMPLAINT_REMOVED',
    title: `Complaint Removed by Management: ${complaint.ticketNumber}`,
    message: `"${complaint.title}" was removed from active lists by Management. Reason: ${cleanReason}`,
    isRead: false,
    createdByUid: uid,
    createdAt: serverTimestamp(),
  });

  const admin2NotifId = makeSafeId('ntf');
  batch.set(doc(db, 'notifications', admin2NotifId), {
    notificationId: admin2NotifId,
    targetRole: 'admin2',
    targetUid: 'role:admin2',
    complaintId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    eventType: 'COMPLAINT_REMOVED',
    title: `Complaint Removed by Management: ${complaint.ticketNumber}`,
    message: `"${complaint.title}" was removed from active lists by Management. Reason: ${cleanReason}`,
    isRead: false,
    createdByUid: uid,
    createdAt: serverTimestamp(),
  });

  const auditId = makeSafeId('aud');
  batch.set(doc(db, 'auditLogs', auditId), {
    logId: auditId,
    actorUid: uid,
    actorRole: 'management',
    action: 'COMPLAINT_SOFT_REMOVED',
    targetType: 'complaint',
    targetId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    details: `Soft-deleted complaint. Mandatory reason: ${cleanReason}`,
    createdAt: serverTimestamp(),
  });

  const emailLogId = makeSafeId('eml');
  const tpl = buildEmailTemplate('complaint_removed', complaint.ticketNumber, complaint.title, cleanReason);
  batch.set(doc(db, 'emailLogs', emailLogId), {
    emailLogId,
    complaintId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    recipientRole: 'admin1',
    recipientLabel: 'Authorized Staff (Admin 1 & Admin 2)',
    subject: tpl.subject,
    templateName: tpl.templateName,
    bodyPreview: clampText(tpl.bodyPreview, 2000),
    deliveryStatus: 'pending_free_tier',
    reason: FREE_TIER_EMAIL_REASON,
    createdByUid: uid,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `complaints/${complaint.complaintId}`);
  }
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
  const managerUid = auth.currentUser?.uid;
  if (!managerUid) throw new Error('Management authentication required.');

  if (input.role !== 'admin1' && input.role !== 'admin2') {
    throw new Error('Only unassigned Admin 1 or Admin 2 slots can be provisioned here.');
  }

  // Verify the target singleton slot is unassigned BEFORE creating a Firebase Auth user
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
  const managerUid = auth.currentUser?.uid;
  if (!managerUid) throw new Error('Management authentication required.');

  const cleanName = clampText(displayName, BLUEPRINT_LIMITS.fullName.max);
  const auditId = makeSafeId('aud');

  try {
    if (newRole === 'admin1' || newRole === 'admin2') {
      if (!isActive) {
        // Deactivating a non-slot legacy privileged record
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

    // Student status toggle only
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
