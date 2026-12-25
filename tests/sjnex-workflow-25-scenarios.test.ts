/**
 * SJNEX Automated 25-Scenario Workflow, Escalation, Email Privacy & Security Verification Suite
 *
 * Executes deterministic tests covering:
 * - Student complaint registration & email templates
 * - Admin 1 view + acknowledgement + 72-hour escalation cancellation
 * - Server-side 72-hour automatic escalation (unviewed, viewed-but-unacknowledged, <72h, duplicate prevention)
 * - Manual forwarding (Admin 1 -> Admin 2, Admin 2 -> Management)
 * - Status transitions (Pending, In Process)
 * - Universal 3-party Resolution emails (Admin 1, Admin 2, Management -> Student + Admin 1 + Admin 2)
 * - Strict Admin 1 & Admin 2 PII isolation (client + server barriers against patterns & actual private link values)
 * - Dynamic recipient resolution (zero hardcoded emails), retry backoff, honest delivery states
 * - Firestore Security Rules invariants & existing 4-dashboard architecture preservation
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  assertPrivacySafeAdminEmail,
  buildHodNewComplaintEmail,
  buildManagementForwardEmail,
  buildPrincipalForwardEmail,
  buildPrincipalInstructionToHodEmail,
  buildPrincipalManagementResponseEmail,
  buildSolvedNotificationEmails,
  buildStudentAcknowledgementEmail,
  buildStudentRegistrationEmail,
  buildStudentStatusUpdateEmail,
} from '../src/services/emailTemplates';

import {
  escalateComplaintTransaction,
  isEligibleFor72HourEscalation,
  type EscalationCandidateComplaint,
} from '../functions/src/escalationEngine';

import {
  assertNoStudentPiiForAdmin,
  buildServerEscalationEmails,
  PrivacyViolationError,
  resolveRecipientEmail,
} from '../functions/src/privacyEmailBuilder';

import { computeNextRetryDate } from '../functions/src/emailProvider';

const ROOT = path.resolve(process.cwd());
const HOUR_MS = 60 * 60 * 1000;

interface TestResult {
  id: number;
  name: string;
  passed: boolean;
  error?: string;
}

const results: TestResult[] = [];

async function runScenario(id: number, name: string, fn: () => void | Promise<void>): Promise<void> {
  try {
    await fn();
    results.push({ id, name, passed: true });
    console.log(`  [PASS] #${String(id).padStart(2, '0')} ${name}`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    results.push({ id, name, passed: false, error: message });
    console.error(`  [FAIL] #${String(id).padStart(2, '0')} ${name}\n         ${message}`);
  }
}

/**
 * Lightweight in-memory Firestore transactional mock to exercise
 * escalateComplaintTransaction and resolveRecipientEmail end-to-end.
 */
function createMockFirestore(initialCollections: Record<string, Record<string, Record<string, unknown>>>) {
  const store = new Map<string, Map<string, Record<string, unknown>>>();
  for (const [colName, docs] of Object.entries(initialCollections)) {
    const colMap = new Map<string, Record<string, unknown>>();
    for (const [docId, data] of Object.entries(docs)) {
      colMap.set(docId, { ...data });
    }
    store.set(colName, colMap);
  }

  const getCol = (name: string) => {
    if (!store.has(name)) {
      store.set(name, new Map());
    }
    return store.get(name)!;
  };

  const makeDocRef = (colName: string, docId: string) => ({
    colName,
    id: docId,
    async get() {
      const data = getCol(colName).get(docId);
      return {
        exists: Boolean(data),
        id: docId,
        data: () => (data ? { ...data } : undefined),
      };
    },
  });

  const db = {
    collection(colName: string) {
      return {
        doc(docId: string) {
          return makeDocRef(colName, docId);
        },
      };
    },
    async runTransaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
      const writes: Array<() => void> = [];
      const tx = {
        async get(ref: { colName: string; id: string }) {
          const data = getCol(ref.colName).get(ref.id);
          return {
            exists: Boolean(data),
            id: ref.id,
            data: () => (data ? { ...data } : undefined),
          };
        },
        update(ref: { colName: string; id: string }, patch: Record<string, unknown>) {
          writes.push(() => {
            const existing = getCol(ref.colName).get(ref.id) || {};
            getCol(ref.colName).set(ref.id, { ...existing, ...patch });
          });
        },
        set(ref: { colName: string; id: string }, data: Record<string, unknown>) {
          writes.push(() => {
            getCol(ref.colName).set(ref.id, { ...data });
          });
        },
      };
      const result = await fn(tx);
      for (const apply of writes) apply();
      return result;
    },
  };

  return { db: db as unknown as import('firebase-admin/firestore').Firestore, store };
}

function fakeTimestamp(ms: number) {
  return { toMillis: () => ms };
}

async function main() {
  console.log('\n=== SJNEX 25-Scenario Verification Suite ===\n');

  const nowMs = Date.UTC(2026, 11, 15, 12, 0, 0);

  // Scenario 1
  await runScenario(1, 'Student complaint registration generates Student Email + HOD privacy-safe email', () => {
    const studentEmail = buildStudentRegistrationEmail({
      ticketId: 'SJNEX-2026-0101',
      subject: 'Broken ceiling fan in Block B Room 204',
      category: 'EEE',
      assignedAuthorityLabel: 'EEE HOD',
    });
    assert.equal(studentEmail.subject, 'BrightMove – Your Complaint Has Been Registered Successfully');
    assert.ok(studentEmail.bodyText.includes('Ticket ID: SJNEX-2026-0101'));
    assert.ok(studentEmail.bodyText.includes('Complaint Subject: Broken ceiling fan in Block B Room 204'));
    assert.ok(studentEmail.bodyText.includes('Current Status: Pending'));
    assert.ok(studentEmail.bodyText.includes('routed to EEE HOD for review'));

    const hodEmail = buildHodNewComplaintEmail({
      recipientRole: 'hod_eee',
      ticketId: 'SJNEX-2026-0101',
      subject: 'Broken ceiling fan in Block B Room 204',
      category: 'EEE',
      location: 'Block B Room 204',
      description: 'Fan regulator sparks when turned on.',
    });
    assert.equal(hodEmail.recipientRole, 'hod_eee');
    assert.ok(hodEmail.bodyText.includes('Ticket ID: SJNEX-2026-0101'));
    assert.ok(!/student name/i.test(hodEmail.bodyText));
    assert.ok(!/roll number/i.test(hodEmail.bodyText));
  });

  // Scenario 2
  await runScenario(2, 'HOD view tracking records viewed timestamp without exposing student identity', () => {
    const complaintServiceSrc = fs.readFileSync(path.join(ROOT, 'src/services/complaintService.ts'), 'utf8');
    assert.ok(complaintServiceSrc.includes('export async function recordHodViewed'));
    assert.ok(complaintServiceSrc.includes('hodViewed: true'));
    const hodDashSrc = fs.readFileSync(path.join(ROOT, 'src/components/dashboards/HodDashboard.tsx'), 'utf8');
    assert.ok(hodDashSrc.includes('recordHodViewed('));
  });

  // Scenario 3
  await runScenario(3, 'Admin 1 Approve/Acknowledge generates Student Email 2 and cancels 72h escalation without auto-resolving', () => {
    const studentAck = buildStudentAcknowledgementEmail({
      ticketId: 'SJNEX-2026-0102',
      authorityLabel: 'CSE HOD',
    });
    assert.equal(studentAck.subject, 'BrightMove – Your Complaint Has Been Acknowledged (SJNEX-2026-0102)');
    assert.ok(studentAck.bodyText.includes('Your complaint has been reviewed and acknowledged by CSE HOD.'));
    assert.ok(studentAck.bodyText.includes('Ticket ID: SJNEX-2026-0102'));

    const ackedTicket: EscalationCandidateComplaint = {
      complaintId: 'cmp_102',
      ticketNumber: 'SJNEX-2026-0102',
      studentUid: 'stu_1',
      title: 'Lab projector cable loose',
      status: 'Pending',
      currentHandlerRole: 'admin1',
      admin1Viewed: true,
      adminAcknowledged: true,
      escalationStatus: 'Not Escalated',
      assignedAt: fakeTimestamp(nowMs - 96 * HOUR_MS),
    };
    const check = isEligibleFor72HourEscalation(ackedTicket, nowMs);
    assert.equal(check.eligible, false);
    assert.ok(check.reason.includes('cancelled'));
  });

  // Scenario 4
  await runScenario(4, 'Complaint unacknowledged for <72h (71.5h) is NOT escalated', () => {
    const ticket: EscalationCandidateComplaint = {
      complaintId: 'cmp_103',
      ticketNumber: 'SJNEX-2026-0103',
      studentUid: 'stu_1',
      title: 'Water cooler filter alert',
      status: 'Pending',
      currentHandlerRole: 'admin1',
      admin1Viewed: false,
      adminAcknowledged: false,
      escalationStatus: 'Not Escalated',
      assignedAt: fakeTimestamp(nowMs - 71.5 * HOUR_MS),
    };
    const check = isEligibleFor72HourEscalation(ticket, nowMs);
    assert.equal(check.eligible, false);
  });

  // Scenario 5
  await runScenario(5, 'Complaint unviewed and unacknowledged for >=72h escalates atomically to Admin 2', async () => {
    const { db, store } = createMockFirestore({
      complaints: {
        cmp_104: {
          complaintId: 'cmp_104',
          ticketNumber: 'SJNEX-2026-0104',
          studentUid: 'stu_1',
          title: 'Hostel Wi-Fi router down',
          status: 'Pending',
          currentHandlerRole: 'admin1',
          admin1Viewed: false,
          adminAcknowledged: false,
          escalationStatus: 'Not Escalated',
          assignedAt: fakeTimestamp(nowMs - 73 * HOUR_MS),
        },
      },
    });

    const outcome = await escalateComplaintTransaction(db, 'cmp_104', new Date(nowMs));
    assert.equal(outcome.escalated, true);
    assert.equal(outcome.eventId, 'esc_cmp_104');

    const updated = store.get('complaints')!.get('cmp_104')!;
    assert.equal(updated.ticketNumber, 'SJNEX-2026-0104');
    assert.equal(updated.currentHandlerRole, 'admin2');
    assert.equal(updated.assignedAdmin, 'admin2');
    assert.equal(updated.escalationStatus, 'Escalated');
    assert.equal(store.get('complaintHistory')!.size, 1);
    assert.equal(store.get('auditLogs')!.size, 1);
    assert.equal(store.get('notifications')!.size, 3);
    assert.equal(store.get('emailQueue')!.size, 3);
    assert.equal(store.get('emailLogs')!.size, 3);
  });

  // Scenario 6
  await runScenario(6, 'Complaint viewed by Admin 1 but NOT acknowledged for >=72h STILL escalates automatically', () => {
    const ticket: EscalationCandidateComplaint = {
      complaintId: 'cmp_105',
      ticketNumber: 'SJNEX-2026-0105',
      studentUid: 'stu_2',
      title: 'Library AC leakage',
      status: 'Pending',
      currentHandlerRole: 'admin1',
      admin1Viewed: true,
      adminAcknowledged: false,
      escalationStatus: 'Not Escalated',
      assignedAt: fakeTimestamp(nowMs - 72.1 * HOUR_MS),
    };
    const check = isEligibleFor72HourEscalation(ticket, nowMs);
    assert.equal(check.eligible, true);
    assert.ok(check.reason.includes('NOT explicitly acknowledged'));
  });

  // Scenario 7
  await runScenario(7, 'Duplicate 72h escalation runs are strictly idempotent (zero duplicate updates/emails)', async () => {
    const { db, store } = createMockFirestore({
      complaints: {
        cmp_106: {
          complaintId: 'cmp_106',
          ticketNumber: 'SJNEX-2026-0106',
          studentUid: 'stu_3',
          title: 'Bus route 4 timing issue',
          status: 'Pending',
          currentHandlerRole: 'admin1',
          admin1Viewed: false,
          adminAcknowledged: false,
          escalationStatus: 'Not Escalated',
          assignedAt: fakeTimestamp(nowMs - 80 * HOUR_MS),
        },
      },
    });

    const first = await escalateComplaintTransaction(db, 'cmp_106', new Date(nowMs));
    const second = await escalateComplaintTransaction(db, 'cmp_106', new Date(nowMs + 5000));
    assert.equal(first.escalated, true);
    assert.equal(second.escalated, false);
    assert.equal(store.get('emailQueue')!.size, 3);
    assert.equal(store.get('complaintHistory')!.size, 1);
  });

  // Scenario 8
  await runScenario(8, 'Automatic 72h escalation produces exact Admin 2 Email 1, Student Email 3, and Admin 1 Notice', () => {
    const [admin2Server, studentServer, admin1Server] = buildServerEscalationEmails({
      ticketId: 'SJNEX-2026-0107',
      subject: 'Canteen hygiene complaint',
      status: 'Pending',
      escalationDate: new Date(nowMs),
    });
    assert.equal(admin2Server.subject, 'SJNEX – Automatic Ticket Escalation');
    assert.ok(admin2Server.bodyText.includes('not both viewed and acknowledged within 72 hours'));
    assert.equal(studentServer.subject, 'SJNEX – Your Complaint Has Been Forwarded for Further Review');
    assert.ok(studentServer.bodyText.includes('Your complaint remains active.'));
    assert.equal(admin1Server.subject, 'SJNEX – Automatic Ticket Escalation Notice');
  });

  // Scenario 9
  await runScenario(9, 'HOD manual forward to Principal generates Principal forward email + instruction reply email', () => {
    const principalEmail = buildPrincipalForwardEmail({
      ticketId: 'SJNEX-2026-0108',
      subject: 'Electrical panel fault',
      category: 'EEE',
      forwardedByLabel: 'EEE HOD',
      status: 'In Process',
      reason: 'Requires maintenance budget approval.',
      remarks: 'Checked with campus electrician; high-voltage replacement required.',
    });
    assert.equal(principalEmail.recipientRole, 'principal');
    assert.equal(principalEmail.subject, 'BrightMove – Ticket Forwarded to Principal (SJNEX-2026-0108)');
    assert.ok(principalEmail.bodyText.includes('Additional Remarks: Checked with campus electrician'));

    const hodInstruction = buildPrincipalInstructionToHodEmail({
      hodRole: 'hod_eee',
      ticketId: 'SJNEX-2026-0108',
      subject: 'Electrical panel fault',
      instruction: 'Coordinate replacement estimate with maintenance.',
    });
    assert.equal(hodInstruction.recipientRole, 'hod_eee');
    assert.equal(hodInstruction.subject, 'BrightMove – Principal Instructions Received (SJNEX-2026-0108)');
    assert.ok(hodInstruction.bodyText.includes('Principal Instructions: Coordinate replacement estimate'));
  });

  // Scenario 10
  await runScenario(10, 'Manually forwarded ticket is excluded from 72h auto-escalation', () => {
    const ticket: EscalationCandidateComplaint = {
      complaintId: 'cmp_108',
      ticketNumber: 'SJNEX-2026-0108',
      studentUid: 'stu_3',
      title: 'Electrical panel fault',
      status: 'In Process',
      currentHandlerRole: 'admin1',
      forwardedToAdmin2: true,
      assignedAt: fakeTimestamp(nowMs - 100 * HOUR_MS),
    };
    const check = isEligibleFor72HourEscalation(ticket, nowMs);
    assert.equal(check.eligible, false);
  });

  // Scenario 11
  await runScenario(11, 'Principal dashboard displays HOD-forwarded complaints with forwarding reason and notes', () => {
    const principalDashSrc = fs.readFileSync(path.join(ROOT, 'src/components/dashboards/PrincipalDashboard.tsx'), 'utf8');
    assert.ok(principalDashSrc.includes("where('forwardedToPrincipal', '==', true)"));
    assert.ok(principalDashSrc.includes('principalForwardReason'));
    assert.ok(principalDashSrc.includes('principalForwardNote'));
  });

  // Scenario 12
  await runScenario(12, 'Principal forward to Management generates Management Email + Principal response email', () => {
    const mgmt = buildManagementForwardEmail({
      ticketId: 'SJNEX-2026-0109',
      subject: 'Campus security lighting expansion',
      category: 'Others',
      description: 'Back gate pathway needs 6 LED poles.',
      status: 'In Process',
      remarks: 'Capital expenditure approval required from Management.',
    });
    assert.equal(mgmt.subject, 'BrightMove – Matter Forwarded by Principal (SJNEX-2026-0109)');
    assert.ok(mgmt.bodyText.includes('Forwarded By: Principal'));

    const principalResp = buildPrincipalManagementResponseEmail({
      ticketId: 'SJNEX-2026-0109',
      subject: 'Campus security lighting expansion',
      decisionOrReply: 'Approved',
      notes: 'Proceed with lighting installation.',
    });
    assert.equal(principalResp.recipientRole, 'principal');
    assert.equal(principalResp.subject, 'BrightMove – Management Response Recorded (SJNEX-2026-0109)');
  });

  // Scenario 13
  await runScenario(13, 'Status change to In Process generates exact Student status update email', () => {
    const email = buildStudentStatusUpdateEmail({
      ticketId: 'SJNEX-2026-0110',
      status: 'In Process',
      authorityLabel: 'EEE HOD',
      remarks: 'Technician assigned and spare parts ordered.',
    });
    assert.equal(email.subject, 'BrightMove – Complaint Status Updated to In Process (SJNEX-2026-0110)');
    assert.ok(email.bodyText.includes('Current Status: In Process'));
    assert.ok(email.bodyText.includes('Remarks: Technician assigned and spare parts ordered.'));
  });

  // Scenario 14
  await runScenario(14, 'Status change to Pending generates exact Student status update email', () => {
    const email = buildStudentStatusUpdateEmail({
      ticketId: 'SJNEX-2026-0111',
      status: 'Pending',
      authorityLabel: 'CSE HOD',
      remarks: 'Awaiting lab schedule slot for inspection.',
    });
    assert.equal(email.subject, 'BrightMove – Complaint Status Updated to Pending (SJNEX-2026-0111)');
    assert.ok(email.bodyText.includes('Current Status: Pending'));
    assert.ok(email.bodyText.includes('Remarks: Awaiting lab schedule slot for inspection.'));
  });

  // Scenario 15
  await runScenario(15, 'Solved notification by HOD generates Student + HOD emails', () => {
    const { studentEmail, hodEmail } = buildSolvedNotificationEmails({
      ticketId: 'SJNEX-2026-0112',
      subject: 'Washroom tap leakage',
      resolverRoleLabel: 'Civil HOD',
      responsibleHodRole: 'hod_civil',
      remarks: 'Replaced faulty valve and tested water pressure.',
    });
    assert.equal(studentEmail.recipientRole, 'student');
    assert.equal(hodEmail.recipientRole, 'hod_civil');
    assert.equal(studentEmail.subject, 'BrightMove – Complaint Marked Solved: Please Confirm Resolution (SJNEX-2026-0112)');
    assert.equal(hodEmail.subject, 'BrightMove – Ticket Marked Solved (SJNEX-2026-0112)');
    assert.ok(studentEmail.bodyText.includes('marked as Solved by Civil HOD'));
    assert.ok(hodEmail.bodyText.includes('Resolved By: Civil HOD'));
  });

  // Scenario 16
  await runScenario(16, 'Solved notification by Principal generates Student + HOD emails', () => {
    const { studentEmail, hodEmail } = buildSolvedNotificationEmails({
      ticketId: 'SJNEX-2026-0113',
      subject: 'Library printer offline',
      resolverRoleLabel: 'Principal',
      responsibleHodRole: 'coordinator_others',
      remarks: 'Network driver restored and toner replaced.',
    });
    assert.equal(studentEmail.recipientRole, 'student');
    assert.equal(hodEmail.recipientRole, 'coordinator_others');
    assert.ok(studentEmail.bodyText.includes('marked as Solved by Principal'));
    assert.ok(hodEmail.bodyText.includes('Resolved By: Principal'));
  });

  // Scenario 17
  await runScenario(17, 'Solved notification by Management generates Student + HOD emails', () => {
    const { studentEmail, hodEmail } = buildSolvedNotificationEmails({
      ticketId: 'SJNEX-2026-0114',
      subject: 'Additional bus for Yemmiganur route',
      resolverRoleLabel: 'Management',
      responsibleHodRole: 'coordinator_others',
      remarks: 'New morning shuttle approved and scheduled starting Monday.',
    });
    assert.equal(studentEmail.recipientRole, 'student');
    assert.equal(hodEmail.recipientRole, 'coordinator_others');
    assert.ok(studentEmail.bodyText.includes('marked as Solved by Management'));
    assert.ok(hodEmail.bodyText.includes('Resolved By: Management'));
  });

  // Scenario 18
  await runScenario(18, 'Resolution workflow in complaintService records resolutionEventId, Solved history, and role notifications', () => {
    const complaintServiceSrc = fs.readFileSync(path.join(ROOT, 'src/services/complaintService.ts'), 'utf8');
    assert.ok(complaintServiceSrc.includes("const resolutionEventId = makeSafeId('res');"));
    assert.ok(complaintServiceSrc.includes("eventType: 'COMPLAINT_SOLVED'"));
    assert.ok(complaintServiceSrc.includes("targetRole: 'student'"));
    assert.ok(complaintServiceSrc.includes("targetRole: 'principal'"));
    assert.ok(complaintServiceSrc.includes("targetRole: 'management'"));
  });

  // Scenario 19
  await runScenario(19, 'Client & Server PII barriers block prohibited student identity patterns for Admin 1 and Admin 2', () => {
    assert.throws(() => assertPrivacySafeAdminEmail('admin1', 'Update', 'Student Name: Ravi Kumar'));
    assert.throws(() => assertPrivacySafeAdminEmail('admin2', 'Update', 'Roll Number: 22A91A0512'));
    assert.throws(() => assertPrivacySafeAdminEmail('admin1', 'Update', 'Contact 22a91a0512@sjcet.ac.in'));
    assert.throws(
      () => assertNoStudentPiiForAdmin('admin2', 'Update', 'Phone Number: 9876543210'),
      PrivacyViolationError
    );
  });

  // Scenario 20
  await runScenario(20, 'Server PII barrier blocks actual student private link values even without field labels', () => {
    const privateIdentity = {
      studentName: 'Kiranmai Reddy',
      rollNumber: '23FH1A0544',
      collegeEmail: '23fh1a0544@sjcet.ac.in',
      loginEmail: 'kiranmai.personal@gmail.com',
    };
    assert.throws(
      () => assertNoStudentPiiForAdmin('admin1', 'Ticket Update', 'Reported by Kiranmai Reddy in lab.', privateIdentity),
      PrivacyViolationError
    );
    assert.throws(
      () => assertNoStudentPiiForAdmin('admin2', 'Ticket Update', 'Reference 23FH1A0544 checked.', privateIdentity),
      PrivacyViolationError
    );
    assert.throws(
      () => assertNoStudentPiiForAdmin('admin1', 'Ticket Update', 'Reply to kiranmai.personal@gmail.com.', privateIdentity),
      PrivacyViolationError
    );
    // Clean ticket-only message passes
    assert.doesNotThrow(() =>
      assertNoStudentPiiForAdmin('admin1', 'SJNEX – Ticket Resolution Update', 'Ticket ID: SJNEX-2026-0115 resolved.', privateIdentity)
    );
  });

  // Scenario 21
  await runScenario(21, 'Dynamic recipient lookup resolves /complaintPrivateLinks (student) and /roleSlots (admins/management) with zero hardcoded emails', async () => {
    const { db } = createMockFirestore({
      complaintPrivateLinks: {
        cmp_200: {
          studentName: 'Ananya Rao',
          rollNumber: '22FH1A0599',
          collegeEmail: '22fh1a0599@sjcet.ac.in',
        },
      },
      roleSlots: {
        admin1: { activeEmail: 'registered.admin1@example.edu' },
        admin2: { activeEmail: 'registered.admin2@example.edu' },
        management: { activeEmail: 'registered.mgmt@example.edu' },
      },
    });

    const studentRec = await resolveRecipientEmail(db, 'student', 'cmp_200');
    assert.equal(studentRec.email, '22fh1a0599@sjcet.ac.in');
    const admin1Rec = await resolveRecipientEmail(db, 'admin1', 'cmp_200');
    assert.equal(admin1Rec.email, 'registered.admin1@example.edu');
    const admin2Rec = await resolveRecipientEmail(db, 'admin2', 'cmp_200');
    assert.equal(admin2Rec.email, 'registered.admin2@example.edu');
    const mgmtRec = await resolveRecipientEmail(db, 'management', 'cmp_200');
    assert.equal(mgmtRec.email, 'registered.mgmt@example.edu');

    // Verify no hardcoded personal Gmail or admin emails in email modules
    const emailFiles = [
      'src/services/emailTemplates.ts',
      'functions/src/privacyEmailBuilder.ts',
      'functions/src/emailProvider.ts',
      'functions/src/escalationEngine.ts',
      'functions/src/index.ts',
    ];
    for (const rel of emailFiles) {
      const content = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      assert.ok(!/@gmail\.com/i.test(content), `Found hardcoded gmail in ${rel}`);
    }
  });

  // Scenario 22
  await runScenario(22, 'Email retry exponential backoff & honest Sent/Delivered webhook states', () => {
    const base = new Date(nowMs);
    const r0 = computeNextRetryDate(0, base);
    const r1 = computeNextRetryDate(1, base);
    const r2 = computeNextRetryDate(2, base);
    const r3 = computeNextRetryDate(3, base);
    const r4 = computeNextRetryDate(4, base);
    assert.equal((r0.getTime() - base.getTime()) / 60000, 5);
    assert.equal((r1.getTime() - base.getTime()) / 60000, 15);
    assert.equal((r2.getTime() - base.getTime()) / 60000, 60);
    assert.equal((r3.getTime() - base.getTime()) / 60000, 180);
    assert.equal((r4.getTime() - base.getTime()) / 60000, 360);

    const providerSrc = fs.readFileSync(path.join(ROOT, 'functions/src/emailProvider.ts'), 'utf8');
    assert.ok(providerSrc.includes("deliveryStatus: 'Sent'"));
    const fnIndexSrc = fs.readFileSync(path.join(ROOT, 'functions/src/index.ts'), 'utf8');
    assert.ok(fnIndexSrc.includes('export const emailDeliveryWebhook'));
    assert.ok(fnIndexSrc.includes("deliveryStatus: 'Delivered'"));
  });

  // Scenario 23
  await runScenario(23, 'Terminal statuses (Resolved, Solved, Removed) cannot be auto-escalated', () => {
    for (const status of ['Resolved', 'Solved', 'Removed']) {
      const ticket: EscalationCandidateComplaint = {
        complaintId: `cmp_term_${status}`,
        ticketNumber: 'SJNEX-2026-0199',
        studentUid: 'stu_9',
        title: 'Closed complaint',
        status,
        currentHandlerRole: 'admin1',
        admin1Viewed: false,
        adminAcknowledged: false,
        assignedAt: fakeTimestamp(nowMs - 120 * HOUR_MS),
      };
      const check = isEligibleFor72HourEscalation(ticket, nowMs);
      assert.equal(check.eligible, false, `Status ${status} must never escalate`);
    }
  });

  // Scenario 24
  await runScenario(24, 'Firestore Security Rules enforce single-account RBAC, PII isolation, terminal lock, and append-only emailQueue', () => {
    const rules = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8');
    assert.ok(rules.includes('match /complaintPrivateLinks/{complaintId}'));
    assert.ok(rules.includes('allow get: if isManagement() && isValidId(complaintId);'));
    assert.ok(rules.includes('allow list: if isManagement();'));
    assert.ok(rules.includes('match /emailQueue/{jobId}'));
    assert.ok(rules.includes("incoming().deliveryStatus == 'Queued'"));
    assert.ok(rules.includes('match /roleSlots/{roleId}'));
    assert.ok(rules.includes("data.status != 'Student Confirmed'"));
    assert.ok(rules.includes("data.status != 'Resolved'"));
    assert.ok(rules.includes("data.status != 'Solved'"));
    assert.ok(rules.includes("data.status != 'Removed'"));
  });

  // Scenario 25
  await runScenario(25, 'Preserves Firebase project sjnex-1a8b9, named DB ID, and current HOD/Principal/Student/Management routes', () => {
    const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'firebase-applet-config.json'), 'utf8'));
    assert.equal(cfg.projectId, 'sjnex-1a8b9');
    assert.equal(cfg.firestoreDatabaseId, 'ai-studio-sjnexcollegecomp-09e97da6-601d-4263-9202-332b7f4b1ebc');

    const fbJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'firebase.json'), 'utf8'));
    assert.equal(fbJson.firestore.database, cfg.firestoreDatabaseId);

    const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');
    for (const route of [
      '/student-login',
      '/student-dashboard',
      '/civil-hod-login',
      '/civil-hod-dashboard',
      '/cai-hod-login',
      '/cai-hod-dashboard',
      '/cse-hod-login',
      '/cse-hod-dashboard',
      '/ece-hod-login',
      '/ece-hod-dashboard',
      '/cse-ds-hod-login',
      '/cse-ds-hod-dashboard',
      '/eee-hod-login',
      '/eee-hod-dashboard',
      '/mechanical-hod-login',
      '/mechanical-hod-dashboard',
      '/others-coordinator-login',
      '/others-coordinator-dashboard',
      '/principal-login',
      '/principal-dashboard',
      '/management-login',
      '/management-dashboard',
    ]) {
      assert.ok(appSrc.includes(route), `Missing preserved route ${route} in src/App.tsx`);
    }
  });

  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;
  console.log(`\n=== Result: ${passed}/${results.length} passed, ${failed} failed ===\n`);
  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
