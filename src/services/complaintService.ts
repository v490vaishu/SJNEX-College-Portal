import {
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  writeBatch,
  updateDoc,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  createStaffAuthAccountWithoutSignOut,
} from '../firebase/config';
import {
  ActivePrivilegedRoleType,
  BLUEPRINT_LIMITS,
  ComplaintCategory,
  ComplaintRecord,
  HOD_ROLE_META,
  HistoryStage,
  HodRoleType,
  UserProfile,
  UserRoleType,
  getCategoryForHodRole,
  getHodRoleForCategory,
  isCurrentSubmissionCategory,
  isHodRole,
  isSolvedStatus,
  isTerminalStatus,
  isValidCollegeEmail,
  normalizeCollegeEmail,
  roleLabel,
} from '../types/sjnex';
import { getRoleLoginRoute } from '../utils/router';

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

async function requireAuthenticatedUser() {
  await auth.authStateReady();
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error(SESSION_EXPIRED_MESSAGE);
  }
  return currentUser;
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

  if (!isCurrentSubmissionCategory(input.category)) {
    throw new Error('Please select one of the authorized BrightMove complaint categories.');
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

  const assignedHodRole = getHodRoleForCategory(input.category);
  const assignedHodLabel = HOD_ROLE_META[assignedHodRole].label;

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
      const formattedTicket = `BM-${year}-${String(nextNum).padStart(4, '0')}`;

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
        currentHandlerRole: assignedHodRole,
        assignedAdmin: assignedHodRole,
        assignedHodRole,
        assignedAt: serverTimestamp(),
        hodViewed: false,
        hodViewedAt: null,
        hodViewedByUid: '',
        hodAcknowledged: false,
        hodAcknowledgedAt: null,
        hodAcknowledgedByUid: '',
        hodRemarks: '',
        forwardedToPrincipal: false,
        principalForwardReason: '',
        principalForwardNote: '',
        principalForwardedAt: null,
        principalAcknowledged: false,
        principalAcknowledgedAt: null,
        principalAcknowledgedByUid: '',
        principalRemarks: '',
        principalReplyToHod: '',
        principalRepliedAt: null,
        forwardedToManagement: false,
        managementForwardReason: '',
        managementForwardRemarks: '',
        managementForwardedAt: null,
        managementReplyToPrincipal: '',
        managementRepliedAt: null,
        forwardingNote: '',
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
        studentConfirmationStatus: 'Not Applicable',
        studentConfirmedAt: null,
        reopenedAt: null,
        reopenCount: 0,
        studentReopenNote: '',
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

      // 2. Management-only student identity link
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
        newValue: `Pending · Assigned to ${assignedHodLabel}`,
        actorRole: 'student',
        actorUid: uid,
        note: `Complaint logged under ${input.category} (${location}) and assigned to ${assignedHodLabel}.`,
        remarks: '',
        createdAt: serverTimestamp(),
      });

      // 4. Real-time notification to respective branch HOD / Coordinator
      tx.set(notifRef, {
        notificationId: notifId,
        targetRole: assignedHodRole,
        targetUid: `role:${assignedHodRole}`,
        complaintId,
        ticketNumber: formattedTicket,
        eventType: 'NEW_COMPLAINT',
        title: `New ${input.category} Complaint: ${formattedTicket}`,
        message: `${title} (${input.category} · ${location}) assigned to ${assignedHodLabel} for review.`,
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
        details: `Submitted ${input.category} complaint at ${location}. Assigned to ${assignedHodLabel}.`,
        createdAt: serverTimestamp(),
      });

      return formattedTicket;
    });

    return { complaintId, ticketNumber };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `complaints/${complaintId}`);
  }
}

export async function recordHodViewed(
  complaint: ComplaintRecord,
  hodRole: HodRoleType
): Promise<void> {
  if (
    complaint.hodViewed === true ||
    isTerminalStatus(complaint.status) ||
    complaint.category !== getCategoryForHodRole(hodRole)
  ) {
    return;
  }

  const currentUser = await requireAuthenticatedUser();
  const uid = currentUser.uid;
  const email = currentUser.email || '';
  const hodLabel = HOD_ROLE_META[hodRole].label;

  const eventId = makeDeterministicId(`view_hod_${complaint.complaintId}`);
  const historyId = makeSafeId('hist');
  const auditId = makeSafeId('aud');

  try {
    await updateDoc(doc(db, 'complaints', complaint.complaintId), {
      hodViewed: true,
      hodViewedAt: serverTimestamp(),
      hodViewedByUid: uid,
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
      stage: 'HOD Viewed' as HistoryStage,
      eventType: 'HOD_VIEWED',
      previousValue: 'Unviewed',
      newValue: `Viewed by ${hodLabel}`,
      actorRole: hodRole,
      actorUid: uid,
      note: `${hodLabel} opened and viewed this complaint.`,
      remarks: '',
      createdAt: serverTimestamp(),
    });

    sideBatch.set(doc(db, 'auditLogs', auditId), {
      logId: auditId,
      actorUid: uid,
      actorRole: hodRole,
      action: 'HOD_VIEWED_COMPLAINT',
      targetType: 'complaint',
      targetId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      details: clampText(`${hodLabel} (${email || uid}) opened ticket ${complaint.ticketNumber}.`, 1500),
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

export async function acknowledgeComplaintByHod(
  complaint: ComplaintRecord,
  hodRole: HodRoleType,
  remarks = ''
): Promise<void> {
  if (isTerminalStatus(complaint.status)) {
    throw new Error('This complaint is already closed and cannot be acknowledged.');
  }
  const assignedCat = getCategoryForHodRole(hodRole);
  if (
    complaint.category !== assignedCat &&
    !(hodRole === 'coordinator_others' && !isCurrentSubmissionCategory(complaint.category))
  ) {
    throw new Error(`You can only acknowledge complaints under ${assignedCat}.`);
  }
  if (complaint.hodAcknowledged === true && complaint.status !== 'Reopened / Pending') {
    return;
  }

  const currentUser = await requireAuthenticatedUser();
  const uid = currentUser.uid;
  const email = currentUser.email || '';
  const hodLabel = HOD_ROLE_META[hodRole].label;
  const cleanRemarks = clampText(
    remarks || `Complaint reviewed and acknowledged by ${hodLabel} for processing.`,
    BLUEPRINT_LIMITS.remarks.max
  );

  const eventId = makeSafeId('ack_hod');
  const historyId = makeSafeId('hist');
  const notifId = makeSafeId('ntf');
  const auditId = makeSafeId('aud');

  const ackPayload: Record<string, unknown> = {
    hodAcknowledged: true,
    hodAcknowledgedAt: serverTimestamp(),
    hodAcknowledgedByUid: uid,
    hodRemarks: cleanRemarks,
    latestRemarks: cleanRemarks,
    updatedAt: serverTimestamp(),
  };

  if (!complaint.hodViewed || !complaint.hodViewedAt) {
    ackPayload.hodViewed = true;
    ackPayload.hodViewedAt = serverTimestamp();
    ackPayload.hodViewedByUid = complaint.hodViewedByUid || uid;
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
      stage: 'HOD Acknowledged' as HistoryStage,
      eventType: 'HOD_ACKNOWLEDGED',
      previousValue: 'Unacknowledged',
      newValue: `Acknowledged by ${hodLabel}`,
      actorRole: hodRole,
      actorUid: uid,
      note: clampText(`${hodLabel} acknowledged this complaint. Remarks: ${cleanRemarks}`, 1500),
      remarks: cleanRemarks,
      createdAt: serverTimestamp(),
    });

    sideBatch.set(doc(db, 'notifications', notifId), {
      notificationId: notifId,
      targetRole: 'student',
      targetUid: complaint.studentUid,
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      eventType: 'HOD_ACKNOWLEDGED',
      title: clampText(`Complaint Acknowledged by ${hodLabel}: ${complaint.ticketNumber}`, 160),
      message: clampText(
        `Your complaint "${complaint.title}" has been reviewed and acknowledged by ${hodLabel}.`,
        1000
      ),
      isRead: false,
      createdByUid: uid,
      createdAt: serverTimestamp(),
    });

    sideBatch.set(doc(db, 'auditLogs', auditId), {
      logId: auditId,
      actorUid: uid,
      actorRole: hodRole,
      action: 'HOD_ACKNOWLEDGED_COMPLAINT',
      targetType: 'complaint',
      targetId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      details: clampText(
        `${hodLabel} (${email || uid}) acknowledged ticket ${complaint.ticketNumber}. Remarks: ${cleanRemarks}`,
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

export async function acknowledgeComplaintByPrincipal(
  complaint: ComplaintRecord,
  remarks = ''
): Promise<void> {
  if (isTerminalStatus(complaint.status)) {
    throw new Error('This complaint is already closed and cannot be acknowledged.');
  }
  if (!complaint.forwardedToPrincipal) {
    throw new Error('Only complaints forwarded by an HOD/Coordinator can be reviewed by Principal.');
  }
  if (complaint.principalAcknowledged === true && complaint.status !== 'Reopened / Pending') {
    return;
  }

  const currentUser = await requireAuthenticatedUser();
  const uid = currentUser.uid;
  const email = currentUser.email || '';
  const cleanRemarks = clampText(
    remarks || 'Complaint received and acknowledged by Principal for review.',
    BLUEPRINT_LIMITS.remarks.max
  );

  const eventId = makeSafeId('ack_prin');
  const historyId = makeSafeId('hist');
  const notifId = makeSafeId('ntf');
  const auditId = makeSafeId('aud');

  try {
    await updateDoc(doc(db, 'complaints', complaint.complaintId), {
      principalAcknowledged: true,
      principalAcknowledgedAt: serverTimestamp(),
      principalAcknowledgedByUid: uid,
      principalRemarks: cleanRemarks,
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
      stage: 'Principal Acknowledged' as HistoryStage,
      eventType: 'PRINCIPAL_ACKNOWLEDGED',
      previousValue: 'Unacknowledged by Principal',
      newValue: 'Acknowledged by Principal',
      actorRole: 'principal',
      actorUid: uid,
      note: clampText(`Principal acknowledged this complaint. Remarks: ${cleanRemarks}`, 1500),
      remarks: cleanRemarks,
      createdAt: serverTimestamp(),
    });

    sideBatch.set(doc(db, 'notifications', notifId), {
      notificationId: notifId,
      targetRole: 'student',
      targetUid: complaint.studentUid,
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      eventType: 'PRINCIPAL_ACKNOWLEDGED',
      title: clampText(`Principal Reviewing: ${complaint.ticketNumber}`, 160),
      message: clampText(
        `The Principal has acknowledged your complaint "${complaint.title}". Remarks: ${cleanRemarks}`,
        1000
      ),
      isRead: false,
      createdByUid: uid,
      createdAt: serverTimestamp(),
    });

    sideBatch.set(doc(db, 'auditLogs', auditId), {
      logId: auditId,
      actorUid: uid,
      actorRole: 'principal',
      action: 'PRINCIPAL_ACKNOWLEDGED_COMPLAINT',
      targetType: 'complaint',
      targetId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      details: clampText(
        `Principal (${email || uid}) acknowledged ticket ${complaint.ticketNumber}. Remarks: ${cleanRemarks}`,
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

export async function updateComplaintStatus(
  complaint: ComplaintRecord,
  actorRole: ActivePrivilegedRoleType,
  newStatus: 'Pending' | 'In Process',
  remarks: string
): Promise<void> {
  if (isTerminalStatus(complaint.status)) {
    throw new Error('This complaint is already closed and its status cannot be changed.');
  }

  const currentUser = await requireAuthenticatedUser();
  const uid = currentUser.uid;
  const email = currentUser.email || '';
  const actorTitle = roleLabel(actorRole);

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

  if (isHodRole(actorRole)) {
    if (!complaint.hodViewed || !complaint.hodViewedAt) {
      updatePayload.hodViewed = true;
      updatePayload.hodViewedAt = serverTimestamp();
      updatePayload.hodViewedByUid = complaint.hodViewedByUid || uid;
    }
    updatePayload.hodRemarks = cleanRemarks;
  } else if (actorRole === 'principal') {
    updatePayload.principalRemarks = cleanRemarks;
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
}

export async function markComplaintInProcess(
  complaint: ComplaintRecord,
  actorRole: ActivePrivilegedRoleType,
  note: string
): Promise<void> {
  return updateComplaintStatus(complaint, actorRole, 'In Process', note);
}

/**
 * Marks complaint as Solved (pending Student Confirmation).
 * Any authorized HOD/Coordinator, Principal, or Management can mark Solved.
 * Preserves full history across reopens using unique event IDs.
 */
export async function resolveComplaintDirectly(
  complaint: ComplaintRecord,
  actorRole: ActivePrivilegedRoleType,
  resolutionDetails: string
): Promise<void> {
  if (isTerminalStatus(complaint.status)) {
    throw new Error('This complaint is already confirmed closed or removed.');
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

  const resolverRoleLabel = roleLabel(actorRole);
  const responsibleHodRole = getHodRoleForCategory(complaint.category);
  const resolutionEventId = makeSafeId('res');
  const complaintRef = doc(db, 'complaints', complaint.complaintId);

  const updatePayload: Record<string, unknown> = {
    status: 'Solved',
    currentHandlerRole: 'resolved',
    assignedAdmin: 'resolved',
    resolutionDetails: cleanResolution,
    latestRemarks: cleanResolution,
    resolvedByRole: actorRole,
    resolvedByUid: uid,
    resolvedAt: serverTimestamp(),
    resolutionEventId,
    studentConfirmationStatus: 'Pending Confirmation',
    updatedAt: serverTimestamp(),
  };

  if (isHodRole(actorRole)) {
    if (!complaint.hodViewed || !complaint.hodViewedAt) {
      updatePayload.hodViewed = true;
      updatePayload.hodViewedAt = serverTimestamp();
      updatePayload.hodViewedByUid = complaint.hodViewedByUid || uid;
    }
    updatePayload.hodRemarks = clampText(cleanResolution, BLUEPRINT_LIMITS.remarks.max);
  } else if (actorRole === 'principal') {
    updatePayload.principalRemarks = clampText(cleanResolution, BLUEPRINT_LIMITS.remarks.max);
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
    stage: 'Solved' as HistoryStage,
    eventType: 'COMPLAINT_SOLVED',
    previousValue: complaint.status,
    newValue: 'Solved (Awaiting Student Confirmation)',
    actorRole,
    actorUid: uid,
    note: clampText(`Marked Solved by ${resolverRoleLabel}. Remarks: ${cleanResolution}`, 1500),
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
    eventType: 'COMPLAINT_SOLVED',
    title: clampText(`Complaint Solved — Please Confirm: ${complaint.ticketNumber}`, 160),
    message: clampText(
      `Your complaint "${complaint.title}" was marked Solved by ${resolverRoleLabel}. Please open your dashboard to confirm resolution or reopen it.`,
      1000
    ),
    isRead: false,
    createdByUid: uid,
    createdAt: serverTimestamp(),
  });

  if (actorRole !== responsibleHodRole) {
    const hodNotifId = makeSafeId('ntf');
    sideBatch.set(doc(db, 'notifications', hodNotifId), {
      notificationId: hodNotifId,
      targetRole: responsibleHodRole,
      targetUid: `role:${responsibleHodRole}`,
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      eventType: 'COMPLAINT_SOLVED',
      title: clampText(`Ticket Solved (${resolverRoleLabel}): ${complaint.ticketNumber}`, 160),
      message: clampText(
        `"${complaint.title}" (${complaint.category}) was marked Solved by ${resolverRoleLabel}.`,
        1000
      ),
      isRead: false,
      createdByUid: uid,
      createdAt: serverTimestamp(),
    });
  }

  if (complaint.forwardedToPrincipal && actorRole !== 'principal') {
    const prinNotifId = makeSafeId('ntf');
    sideBatch.set(doc(db, 'notifications', prinNotifId), {
      notificationId: prinNotifId,
      targetRole: 'principal',
      targetUid: 'role:principal',
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      eventType: 'COMPLAINT_SOLVED',
      title: clampText(`Ticket Solved (${resolverRoleLabel}): ${complaint.ticketNumber}`, 160),
      message: clampText(
        `"${complaint.title}" (${complaint.category}) was marked Solved by ${resolverRoleLabel}.`,
        1000
      ),
      isRead: false,
      createdByUid: uid,
      createdAt: serverTimestamp(),
    });
  }

  if (actorRole !== 'management') {
    const mgmtNotifId = makeSafeId('ntf');
    sideBatch.set(doc(db, 'notifications', mgmtNotifId), {
      notificationId: mgmtNotifId,
      targetRole: 'management',
      targetUid: 'role:management',
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      eventType: 'COMPLAINT_SOLVED',
      title: clampText(`Solved by ${resolverRoleLabel}: ${complaint.ticketNumber}`, 160),
      message: clampText(
        `"${complaint.title}" (${complaint.category}) was marked Solved by ${resolverRoleLabel}.`,
        1000
      ),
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
    action: `${actorRole.toUpperCase()}_SOLVED_COMPLAINT`,
    targetType: 'complaint',
    targetId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    details: clampText(
      `${resolverRoleLabel} (${email || uid}) marked ${complaint.ticketNumber} as Solved (previous: ${complaint.status}). Resolution: ${cleanResolution}`,
      1500
    ),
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
}

/**
 * Student Resolution Confirmation Option 1:
 * "Complaint successfully resolved." -> Marks Student Confirmed, records timestamp, closes cleanly.
 */
export async function confirmComplaintResolution(complaint: ComplaintRecord): Promise<void> {
  if (!isSolvedStatus(complaint.status) || isTerminalStatus(complaint.status)) {
    throw new Error('Only Solved complaints awaiting confirmation can be confirmed by the student.');
  }

  const currentUser = await requireAuthenticatedUser();
  const uid = currentUser.uid;
  if (complaint.studentUid !== uid) {
    throw new Error('You can only confirm resolution of your own complaint.');
  }

  const confirmationRemark = 'Student selected: "Complaint successfully resolved."';
  const eventId = makeSafeId('conf');
  const responsibleHodRole = getHodRoleForCategory(complaint.category);

  try {
    await updateDoc(doc(db, 'complaints', complaint.complaintId), {
      status: 'Student Confirmed',
      studentConfirmationStatus: 'Confirmed',
      studentConfirmedAt: serverTimestamp(),
      currentHandlerRole: 'resolved',
      assignedAdmin: 'resolved',
      latestRemarks: confirmationRemark,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `complaints/${complaint.complaintId}`);
  }

  const sideBatch = writeBatch(db);
  const historyId = makeSafeId('hist');
  sideBatch.set(doc(db, 'complaintHistory', historyId), {
    historyId,
    eventId,
    complaintId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    studentUid: uid,
    stage: 'Student Confirmed Resolution' as HistoryStage,
    eventType: 'STUDENT_CONFIRMED_RESOLUTION',
    previousValue: complaint.status,
    newValue: 'Student Confirmed',
    actorRole: 'student',
    actorUid: uid,
    note: `${confirmationRemark} Ticket closed successfully.`,
    remarks: confirmationRemark,
    createdAt: serverTimestamp(),
  });

  const hodNotifId = makeSafeId('ntf');
  sideBatch.set(doc(db, 'notifications', hodNotifId), {
    notificationId: hodNotifId,
    targetRole: responsibleHodRole,
    targetUid: `role:${responsibleHodRole}`,
    complaintId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    eventType: 'STUDENT_CONFIRMED_RESOLUTION',
    title: clampText(`Resolution Confirmed by Student: ${complaint.ticketNumber}`, 160),
    message: clampText(
      `Student confirmed "${complaint.title}" (${complaint.category}) was successfully resolved.`,
      1000
    ),
    isRead: false,
    createdByUid: uid,
    createdAt: serverTimestamp(),
  });

  if (complaint.forwardedToPrincipal) {
    const prinNotifId = makeSafeId('ntf');
    sideBatch.set(doc(db, 'notifications', prinNotifId), {
      notificationId: prinNotifId,
      targetRole: 'principal',
      targetUid: 'role:principal',
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      eventType: 'STUDENT_CONFIRMED_RESOLUTION',
      title: clampText(`Resolution Confirmed by Student: ${complaint.ticketNumber}`, 160),
      message: clampText(
        `Student confirmed "${complaint.title}" (${complaint.category}) was successfully resolved.`,
        1000
      ),
      isRead: false,
      createdByUid: uid,
      createdAt: serverTimestamp(),
    });
  }

  if (complaint.forwardedToManagement) {
    const mgmtNotifId = makeSafeId('ntf');
    sideBatch.set(doc(db, 'notifications', mgmtNotifId), {
      notificationId: mgmtNotifId,
      targetRole: 'management',
      targetUid: 'role:management',
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      eventType: 'STUDENT_CONFIRMED_RESOLUTION',
      title: clampText(`Resolution Confirmed by Student: ${complaint.ticketNumber}`, 160),
      message: clampText(
        `Student confirmed "${complaint.title}" (${complaint.category}) was successfully resolved.`,
        1000
      ),
      isRead: false,
      createdByUid: uid,
      createdAt: serverTimestamp(),
    });
  }

  const auditId = makeSafeId('aud');
  sideBatch.set(doc(db, 'auditLogs', auditId), {
    logId: auditId,
    actorUid: uid,
    actorRole: 'student',
    action: 'STUDENT_CONFIRMED_RESOLUTION',
    targetType: 'complaint',
    targetId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    details: `Student confirmed resolution for ${complaint.ticketNumber}. Status closed as Student Confirmed.`,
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
}

/**
 * Student Resolution Confirmation Option 2:
 * "Complaint still not yet resolved. Please look into it."
 * Reopens the EXACT SAME complaint & Ticket ID (never creates a new ticket),
 * preserves all prior resolution attempts, attachments, comments & history,
 * routes back to the responsible authority, and sends notifications.
 */
export async function reopenComplaintByStudent(
  complaint: ComplaintRecord,
  studentNote = ''
): Promise<void> {
  if (!isSolvedStatus(complaint.status) || isTerminalStatus(complaint.status)) {
    throw new Error('Only Solved complaints awaiting confirmation can be reopened.');
  }

  const currentUser = await requireAuthenticatedUser();
  const uid = currentUser.uid;
  if (complaint.studentUid !== uid) {
    throw new Error('You can only reopen your own complaint.');
  }

  const responsibleHodRole = getHodRoleForCategory(complaint.category);
  const nextHandlerRole: ActivePrivilegedRoleType =
    complaint.resolvedByRole === 'principal' && complaint.forwardedToPrincipal
      ? 'principal'
      : responsibleHodRole;

  const cleanNote = clampText(
    studentNote || 'Complaint still not yet resolved. Please look into it.',
    BLUEPRINT_LIMITS.reopenNote.max
  );
  const nextReopenCount = Number(complaint.reopenCount || 0) + 1;
  const eventId = makeSafeId('reopen');

  try {
    await updateDoc(doc(db, 'complaints', complaint.complaintId), {
      status: 'Reopened / Pending',
      studentConfirmationStatus: 'Reopened',
      reopenedAt: serverTimestamp(),
      reopenCount: nextReopenCount,
      studentReopenNote: cleanNote,
      currentHandlerRole: nextHandlerRole,
      assignedAdmin: nextHandlerRole,
      latestRemarks: clampText(`Reopened by Student: ${cleanNote}`, BLUEPRINT_LIMITS.remarks.max),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `complaints/${complaint.complaintId}`);
  }

  const sideBatch = writeBatch(db);
  const historyId = makeSafeId('hist');
  sideBatch.set(doc(db, 'complaintHistory', historyId), {
    historyId,
    eventId,
    complaintId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    studentUid: uid,
    stage: 'Complaint Reopened by Student' as HistoryStage,
    eventType: 'COMPLAINT_REOPENED',
    previousValue: complaint.status,
    newValue: `Reopened / Pending (Assigned to ${roleLabel(nextHandlerRole)})`,
    actorRole: 'student',
    actorUid: uid,
    note: clampText(
      `Student selected: "Complaint still not yet resolved. Please look into it." (${cleanNote}) Same Ticket ${complaint.ticketNumber} reopened (#${nextReopenCount}) and routed back to ${roleLabel(nextHandlerRole)}.`,
      1500
    ),
    remarks: cleanNote,
    createdAt: serverTimestamp(),
  });

  const primaryNotifId = makeSafeId('ntf');
  sideBatch.set(doc(db, 'notifications', primaryNotifId), {
    notificationId: primaryNotifId,
    targetRole: nextHandlerRole,
    targetUid: `role:${nextHandlerRole}`,
    complaintId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    eventType: 'COMPLAINT_REOPENED',
    title: clampText(`Reopened by Student (#${nextReopenCount}): ${complaint.ticketNumber}`, 160),
    message: clampText(
      `Student reopened "${complaint.title}" (${complaint.category}): "${cleanNote}". Please review again.`,
      1000
    ),
    isRead: false,
    createdByUid: uid,
    createdAt: serverTimestamp(),
  });

  if (nextHandlerRole !== responsibleHodRole) {
    const hodNotifId = makeSafeId('ntf');
    sideBatch.set(doc(db, 'notifications', hodNotifId), {
      notificationId: hodNotifId,
      targetRole: responsibleHodRole,
      targetUid: `role:${responsibleHodRole}`,
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      eventType: 'COMPLAINT_REOPENED',
      title: clampText(`Reopened by Student (#${nextReopenCount}): ${complaint.ticketNumber}`, 160),
      message: clampText(
        `Student reopened "${complaint.title}" (${complaint.category}): "${cleanNote}".`,
        1000
      ),
      isRead: false,
      createdByUid: uid,
      createdAt: serverTimestamp(),
    });
  }

  if (complaint.forwardedToPrincipal && nextHandlerRole !== 'principal') {
    const prinNotifId = makeSafeId('ntf');
    sideBatch.set(doc(db, 'notifications', prinNotifId), {
      notificationId: prinNotifId,
      targetRole: 'principal',
      targetUid: 'role:principal',
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      eventType: 'COMPLAINT_REOPENED',
      title: clampText(`Forwarded Ticket Reopened: ${complaint.ticketNumber}`, 160),
      message: clampText(
        `Student reopened "${complaint.title}" (${complaint.category}): "${cleanNote}".`,
        1000
      ),
      isRead: false,
      createdByUid: uid,
      createdAt: serverTimestamp(),
    });
  }

  if (complaint.forwardedToManagement) {
    const mgmtNotifId = makeSafeId('ntf');
    sideBatch.set(doc(db, 'notifications', mgmtNotifId), {
      notificationId: mgmtNotifId,
      targetRole: 'management',
      targetUid: 'role:management',
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      eventType: 'COMPLAINT_REOPENED',
      title: clampText(`Ticket Reopened by Student: ${complaint.ticketNumber}`, 160),
      message: clampText(
        `Student reopened "${complaint.title}" (${complaint.category}): "${cleanNote}".`,
        1000
      ),
      isRead: false,
      createdByUid: uid,
      createdAt: serverTimestamp(),
    });
  }

  const auditId = makeSafeId('aud');
  sideBatch.set(doc(db, 'auditLogs', auditId), {
    logId: auditId,
    actorUid: uid,
    actorRole: 'student',
    action: 'COMPLAINT_REOPENED_BY_STUDENT',
    targetType: 'complaint',
    targetId: complaint.complaintId,
    ticketNumber: complaint.ticketNumber,
    details: clampText(
      `Student reopened ${complaint.ticketNumber} (attempt #${nextReopenCount}) back to ${roleLabel(nextHandlerRole)}. Note: ${cleanNote}`,
      1500
    ),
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
}

/**
 * HOD / Coordinator Manual Forwarding to Principal with mandatory reason.
 */
export async function forwardComplaintToPrincipal(
  complaint: ComplaintRecord,
  hodRole: HodRoleType,
  forwardingReason: string,
  forwardingRemarks?: string
): Promise<void> {
  if (isTerminalStatus(complaint.status)) {
    throw new Error('This complaint is already closed and cannot be forwarded.');
  }

  const currentUser = await requireAuthenticatedUser();
  const uid = currentUser.uid;
  const email = currentUser.email || '';
  const hodLabel = HOD_ROLE_META[hodRole].label;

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

  const preservedStatus =
    complaint.status === 'In Process'
      ? 'In Process'
      : complaint.status === 'Reopened / Pending'
        ? 'Reopened / Pending'
        : 'Forwarded to Principal';
  const eventId = makeSafeId('fwd_prin');

  const forwardPayload: Record<string, unknown> = {
    status: preservedStatus,
    currentHandlerRole: 'principal',
    assignedAdmin: 'principal',
    forwardedToPrincipal: true,
    principalForwardReason: cleanReason,
    principalForwardNote: cleanRemarks,
    principalForwardedAt: serverTimestamp(),
    forwardingNote: cleanRemarks,
    hodRemarks: cleanRemarks,
    latestRemarks: cleanRemarks,
    updatedAt: serverTimestamp(),
  };

  if (!complaint.hodViewed || !complaint.hodViewedAt) {
    forwardPayload.hodViewed = true;
    forwardPayload.hodViewedAt = serverTimestamp();
    forwardPayload.hodViewedByUid = complaint.hodViewedByUid || uid;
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
      stage: 'Forwarded to Principal' as HistoryStage,
      eventType: 'FORWARDED_TO_PRINCIPAL',
      previousValue: hodLabel,
      newValue: 'Principal',
      actorRole: hodRole,
      actorUid: uid,
      note: clampText(`Forwarded by ${hodLabel} to Principal. Reason: ${cleanReason}`, 1500),
      remarks: cleanRemarks,
      createdAt: serverTimestamp(),
    });

    const prinNotifId = makeSafeId('ntf');
    sideBatch.set(doc(db, 'notifications', prinNotifId), {
      notificationId: prinNotifId,
      targetRole: 'principal',
      targetUid: 'role:principal',
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      eventType: 'FORWARDED_TO_PRINCIPAL',
      title: clampText(`Forwarded from ${hodLabel}: ${complaint.ticketNumber}`, 160),
      message: clampText(
        `"${complaint.title}" (${complaint.category}) forwarded to Principal. Reason: ${cleanReason}`,
        1000
      ),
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
      eventType: 'FORWARDED_TO_PRINCIPAL',
      title: clampText(`Forwarded to Principal: ${complaint.ticketNumber}`, 160),
      message: clampText(
        `Your complaint "${complaint.title}" was forwarded by ${hodLabel} to the Principal. Reason: ${cleanReason}`,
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
      actorRole: hodRole,
      action: 'FORWARDED_TO_PRINCIPAL',
      targetType: 'complaint',
      targetId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      details: clampText(
        `${hodLabel} (${email || uid}) forwarded ${complaint.ticketNumber} to Principal. Reason: ${cleanReason}. Remarks: ${cleanRemarks}`,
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
 * Principal adds reply & instructions back to the responsible HOD/Coordinator.
 * Keeps `forwardedToPrincipal: true` so Principal continues tracking the matter.
 */
export async function replyToHodFromPrincipal(
  complaint: ComplaintRecord,
  instructionNote: string
): Promise<void> {
  if (isTerminalStatus(complaint.status)) {
    throw new Error('This complaint is already closed.');
  }
  if (!complaint.forwardedToPrincipal) {
    throw new Error('Principal can only reply on complaints forwarded by an HOD/Coordinator.');
  }

  const currentUser = await requireAuthenticatedUser();
  const uid = currentUser.uid;
  const email = currentUser.email || '';

  const cleanInstruction = clampText(instructionNote, BLUEPRINT_LIMITS.replyNote.max);
  if (cleanInstruction.length < BLUEPRINT_LIMITS.replyNote.min) {
    throw new Error(
      `Instructions must be at least ${BLUEPRINT_LIMITS.replyNote.min} characters.`
    );
  }

  const responsibleHodRole = getHodRoleForCategory(complaint.category);
  const hodLabel = HOD_ROLE_META[responsibleHodRole].label;
  const nextStatus =
    complaint.status === 'Forwarded to Principal' ? 'In Process' : complaint.status;
  const eventId = makeSafeId('prin_rep');

  try {
    await updateDoc(doc(db, 'complaints', complaint.complaintId), {
      status: nextStatus,
      currentHandlerRole: responsibleHodRole,
      assignedAdmin: responsibleHodRole,
      principalReplyToHod: cleanInstruction,
      principalRepliedAt: serverTimestamp(),
      principalRemarks: cleanInstruction,
      latestRemarks: cleanInstruction,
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
      stage: 'Principal Reply to HOD' as HistoryStage,
      eventType: 'PRINCIPAL_REPLY_TO_HOD',
      previousValue: 'Principal',
      newValue: hodLabel,
      actorRole: 'principal',
      actorUid: uid,
      note: clampText(`Principal sent instructions to ${hodLabel}: ${cleanInstruction}`, 1500),
      remarks: cleanInstruction,
      createdAt: serverTimestamp(),
    });

    const hodNotifId = makeSafeId('ntf');
    sideBatch.set(doc(db, 'notifications', hodNotifId), {
      notificationId: hodNotifId,
      targetRole: responsibleHodRole,
      targetUid: `role:${responsibleHodRole}`,
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      eventType: 'PRINCIPAL_REPLY_TO_HOD',
      title: clampText(`Principal Instructions: ${complaint.ticketNumber}`, 160),
      message: clampText(
        `Principal replied on "${complaint.title}": ${cleanInstruction}`,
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
      eventType: 'PRINCIPAL_REPLY_TO_HOD',
      title: clampText(`Principal Reviewed & Instructed ${hodLabel}: ${complaint.ticketNumber}`, 160),
      message: clampText(
        `Principal reviewed "${complaint.title}" and issued instructions to ${hodLabel}.`,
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
      actorRole: 'principal',
      action: 'PRINCIPAL_REPLIED_TO_HOD',
      targetType: 'complaint',
      targetId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      details: clampText(
        `Principal (${email || uid}) issued instructions to ${hodLabel} for ${complaint.ticketNumber}: ${cleanInstruction}`,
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
 * Principal Forwarding to Management (creates approvalRequest & routes to Management).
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

  const responsibleHodRole = getHodRoleForCategory(complaint.category);
  const requestId = makeSafeId('apr');
  const year = new Date().getFullYear();
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  const approvalCode = `APR-${year}-${suffix}`;
  const eventId = makeSafeId('fwd_mgmt');
  const preservedStatus =
    complaint.status === 'In Process' ? 'In Process' : 'Pending Management Approval';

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
      requestedByRole: 'principal',
      reason: cleanReason,
      status: 'Pending',
      managementDecisionNotes: '',
      managementReplyToPrincipal: '',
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
      principalRemarks: cleanRemarks,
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
      previousValue: 'Principal',
      newValue: 'Management',
      actorRole: 'principal',
      actorUid: uid,
      note: clampText(`Principal forwarded to Management (${approvalCode}). Reason: ${cleanReason}`, 1500),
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
      title: clampText(`Forwarded by Principal (${approvalCode}): ${complaint.ticketNumber}`, 160),
      message: clampText(
        `Principal forwarded "${complaint.title}" (${complaint.category}) for Management review. Reason: ${cleanReason}`,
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
        `Your complaint "${complaint.title}" has been forwarded by the Principal to Management.`,
        1000
      ),
      isRead: false,
      createdByUid: uid,
      createdAt: serverTimestamp(),
    });

    const hodNotifId = makeSafeId('ntf');
    sideBatch.set(doc(db, 'notifications', hodNotifId), {
      notificationId: hodNotifId,
      targetRole: responsibleHodRole,
      targetUid: `role:${responsibleHodRole}`,
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      eventType: 'FORWARDED_TO_MANAGEMENT',
      title: clampText(`Escalated to Management: ${complaint.ticketNumber}`, 160),
      message: clampText(
        `Principal forwarded "${complaint.title}" (${complaint.category}) to Management (${approvalCode}).`,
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
      actorRole: 'principal',
      action: 'FORWARDED_TO_MANAGEMENT',
      targetType: 'approval',
      targetId: requestId,
      ticketNumber: complaint.ticketNumber,
      details: clampText(
        `Principal (${email || uid}) forwarded ${complaint.ticketNumber} to Management (${approvalCode}). Reason: ${cleanReason}. Remarks: ${cleanRemarks}`,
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

  return approvalCode;
}

/**
 * Management sends a direct reply / directive to Principal on a forwarded complaint.
 */
export async function replyToPrincipalByManagement(
  complaint: ComplaintRecord,
  replyText: string,
  requestId?: string
): Promise<void> {
  const { uid, email } = await requireAuthenticatedUser();
  const cleanReply = clampText(replyText, BLUEPRINT_LIMITS.replyNote.max);
  if (cleanReply.length < BLUEPRINT_LIMITS.replyNote.min) {
    throw new Error(`Reply must be at least ${BLUEPRINT_LIMITS.replyNote.min} characters.`);
  }

  const eventId = makeSafeId('mgmt_rep');

  try {
    const batch = writeBatch(db);
    if (requestId) {
      batch.update(doc(db, 'approvalRequests', requestId), {
        managementReplyToPrincipal: cleanReply,
        updatedAt: serverTimestamp(),
      });
    }

    batch.update(doc(db, 'complaints', complaint.complaintId), {
      managementReplyToPrincipal: cleanReply,
      managementRepliedAt: serverTimestamp(),
      managementDecisionNotes: clampText(cleanReply, 1000),
      latestRemarks: cleanReply,
      ...(complaint.forwardedToPrincipal
        ? { currentHandlerRole: 'principal', assignedAdmin: 'principal' }
        : {}),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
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
      stage: 'Management Reply to Principal' as HistoryStage,
      eventType: 'MANAGEMENT_REPLY_TO_PRINCIPAL',
      previousValue: 'Management',
      newValue: 'Principal',
      actorRole: 'management',
      actorUid: uid,
      note: clampText(`Management replied to Principal: ${cleanReply}`, 1500),
      remarks: cleanReply,
      createdAt: serverTimestamp(),
    });

    const prinNotifId = makeSafeId('ntf');
    sideBatch.set(doc(db, 'notifications', prinNotifId), {
      notificationId: prinNotifId,
      targetRole: 'principal',
      targetUid: 'role:principal',
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      eventType: 'MANAGEMENT_REPLY_TO_PRINCIPAL',
      title: clampText(`Management Response: ${complaint.ticketNumber}`, 160),
      message: clampText(
        `Management replied on "${complaint.title}": ${cleanReply}`,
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
      eventType: 'MANAGEMENT_REPLY_TO_PRINCIPAL',
      title: clampText(`Management Responded: ${complaint.ticketNumber}`, 160),
      message: clampText(
        `Management added a response on "${complaint.title}": ${cleanReply}`,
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
      action: 'MANAGEMENT_REPLIED_TO_PRINCIPAL',
      targetType: 'complaint',
      targetId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      details: clampText(
        `Management (${email || uid}) replied to Principal for ${complaint.ticketNumber}: ${cleanReply}`,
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

  const responsibleHodRole = getHodRoleForCategory(complaint.category);
  const eventId = makeSafeId('dec');

  try {
    const primaryBatch = writeBatch(db);
    primaryBatch.update(doc(db, 'approvalRequests', requestId), {
      status: decision,
      managementDecisionNotes: cleanNotes,
      managementReplyToPrincipal: cleanNotes,
      decidedByUid: uid,
      updatedAt: serverTimestamp(),
    });

    primaryBatch.update(doc(db, 'complaints', complaint.complaintId), {
      status: decision,
      currentHandlerRole: 'principal',
      assignedAdmin: 'principal',
      approvalStatus: decision,
      managementDecisionNotes: clampText(cleanNotes, 1000),
      managementReplyToPrincipal: cleanNotes,
      managementRepliedAt: serverTimestamp(),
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

    const prinNotifId = makeSafeId('ntf');
    sideBatch.set(doc(db, 'notifications', prinNotifId), {
      notificationId: prinNotifId,
      targetRole: 'principal',
      targetUid: 'role:principal',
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

    const hodNotifId = makeSafeId('ntf');
    sideBatch.set(doc(db, 'notifications', hodNotifId), {
      notificationId: hodNotifId,
      targetRole: responsibleHodRole,
      targetUid: `role:${responsibleHodRole}`,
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

    const stuNotifId = makeSafeId('ntf');
    sideBatch.set(doc(db, 'notifications', stuNotifId), {
      notificationId: stuNotifId,
      targetRole: 'student',
      targetUid: complaint.studentUid,
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      eventType: decision === 'Approved' ? 'MANAGEMENT_APPROVED' : 'MANAGEMENT_REJECTED',
      title: clampText(`Management ${decision}: ${complaint.ticketNumber}`, 160),
      message: clampText(
        `Management ${decision.toLowerCase()} the escalated request for "${complaint.title}".`,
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

  const responsibleHodRole = getHodRoleForCategory(complaint.category);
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

    const hodNotifId = makeSafeId('ntf');
    sideBatch.set(doc(db, 'notifications', hodNotifId), {
      notificationId: hodNotifId,
      targetRole: responsibleHodRole,
      targetUid: `role:${responsibleHodRole}`,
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

    if (complaint.forwardedToPrincipal) {
      const prinNotifId = makeSafeId('ntf');
      sideBatch.set(doc(db, 'notifications', prinNotifId), {
        notificationId: prinNotifId,
        targetRole: 'principal',
        targetUid: 'role:principal',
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
    }

    const stuNotifId = makeSafeId('ntf');
    sideBatch.set(doc(db, 'notifications', stuNotifId), {
      notificationId: stuNotifId,
      targetRole: 'student',
      targetUid: complaint.studentUid,
      complaintId: complaint.complaintId,
      ticketNumber: complaint.ticketNumber,
      eventType: 'COMPLAINT_REMOVED',
      title: clampText(`Complaint Removed: ${complaint.ticketNumber}`, 160),
      message: clampText(
        `Your complaint "${complaint.title}" was closed/removed by Management. Reason: ${cleanReason}`,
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

export type ProvisionableStaffRole = HodRoleType | 'principal';

export async function provisionStaffMemberByManagement(input: {
  fullName: string;
  email: string;
  password: string;
  role: ProvisionableStaffRole;
  department?: string;
  designation?: string;
}): Promise<{ uid: string; verificationSent: boolean; verificationError?: string }> {
  const { uid: managerUid } = await requireAuthenticatedUser();

  if (!isHodRole(input.role) && input.role !== 'principal') {
    throw new Error('Only unassigned HOD/Coordinator or Principal slots can be provisioned here.');
  }

  const existingSlotSnap = await getDoc(doc(db, 'roleSlots', input.role));
  if (existingSlotSnap.exists()) {
    throw new Error(
      `${roleLabel(input.role)} already has a registered authorized account (${existingSlotSnap.data().activeEmail}). Only one account per role is permitted.`
    );
  }

  const cleanName = clampText(input.fullName, BLUEPRINT_LIMITS.fullName.max);
  const cleanEmail = clampText(input.email.toLowerCase(), BLUEPRINT_LIMITS.email.max);
  const defaultDept = isHodRole(input.role)
    ? HOD_ROLE_META[input.role].department
    : 'Office of the Principal';
  const defaultDesig = isHodRole(input.role)
    ? HOD_ROLE_META[input.role].designation
    : 'Principal';

  const cleanDept = clampText(input.department || defaultDept, BLUEPRINT_LIMITS.department.max);
  const cleanDesig = clampText(input.designation || defaultDesig, BLUEPRINT_LIMITS.designation.max);

  const { uid, verificationSent, verificationError } = await createStaffAuthAccountWithoutSignOut(
    cleanEmail,
    input.password,
    getRoleLoginRoute(input.role)
  );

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
    details: `Provisioned initial singleton ${roleLabel(input.role)} account for ${cleanName} (${cleanEmail}, UID: ${uid}).`,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return { uid, verificationSent, verificationError };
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
    if (isHodRole(newRole) || newRole === 'principal' || newRole === 'admin1' || newRole === 'admin2') {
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
          action: 'STAFF_ACCOUNT_DEACTIVATED',
          targetType: 'role',
          targetId: targetUid,
          ticketNumber: '',
          details: `Deactivated ${roleLabel(newRole)} record for ${targetEmail}.`,
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        return;
      }

      if (newRole === 'admin1' || newRole === 'admin2') {
        throw new Error('Legacy Admin 1/Admin 2 slots cannot be newly assigned. Choose an HOD/Coordinator or Principal role.');
      }

      const slotSnap = await getDoc(doc(db, 'roleSlots', newRole));
      if (slotSnap.exists()) {
        throw new Error(
          `${roleLabel(newRole)} is already assigned to ${slotSnap.data().activeEmail}. Multiple accounts cannot hold the same privileged role.`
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
        details: `Bound ${targetEmail} (UID: ${targetUid}) as the authorized ${roleLabel(newRole)} account.`,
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
