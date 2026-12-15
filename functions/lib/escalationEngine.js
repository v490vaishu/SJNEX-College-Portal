"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isEligibleFor72HourEscalation = isEligibleFor72HourEscalation;
exports.escalateComplaintTransaction = escalateComplaintTransaction;
const firestore_1 = require("firebase-admin/firestore");
const config_1 = require("./config");
const privacyEmailBuilder_1 = require("./privacyEmailBuilder");
/**
 * Pure server-side eligibility check for 72-hour automatic escalation.
 * Escalates ONLY if ALL conditions hold:
 *   1. Not removed and not terminal (Resolved / Solved / Removed)
 *   2. Still assigned to Admin 1 and not already escalated or manually forwarded
 *   3. NOT (admin1Viewed === true AND adminAcknowledged === true)
 *   4. At least 72 full hours elapsed since assignedAt (fallback createdAt for legacy docs)
 */
function isEligibleFor72HourEscalation(complaint, nowMs = Date.now()) {
    if (complaint.isRemoved === true) {
        return { eligible: false, reason: 'Complaint is soft-removed.', elapsedMs: 0 };
    }
    if ((0, config_1.isTerminalStatus)(complaint.status)) {
        return { eligible: false, reason: `Complaint is in terminal status (${complaint.status}).`, elapsedMs: 0 };
    }
    if (complaint.currentHandlerRole !== 'admin1') {
        return { eligible: false, reason: `Assigned to ${complaint.currentHandlerRole}, not admin1.`, elapsedMs: 0 };
    }
    if (complaint.escalationStatus === 'Escalated') {
        return { eligible: false, reason: 'Complaint already escalated.', elapsedMs: 0 };
    }
    if (complaint.forwardedToAdmin2 === true) {
        return { eligible: false, reason: 'Complaint already manually forwarded to Admin 2.', elapsedMs: 0 };
    }
    if (complaint.admin1Viewed === true && complaint.adminAcknowledged === true) {
        return {
            eligible: false,
            reason: 'Complaint was both viewed and acknowledged by Admin 1; 72-hour escalation cancelled.',
            elapsedMs: 0,
        };
    }
    const anchorTs = complaint.assignedAt || complaint.createdAt;
    if (!anchorTs || typeof anchorTs.toMillis !== 'function') {
        return { eligible: false, reason: 'Missing assignment/creation timestamp.', elapsedMs: 0 };
    }
    const elapsedMs = nowMs - anchorTs.toMillis();
    if (elapsedMs < config_1.ESCALATION_WINDOW_MS) {
        return {
            eligible: false,
            reason: `Only ${(elapsedMs / (60 * 60 * 1000)).toFixed(2)}h elapsed (< 72h).`,
            elapsedMs,
        };
    }
    const missingCondition = complaint.admin1Viewed !== true
        ? 'Not viewed or acknowledged within 72 hours.'
        : 'Viewed by Admin 1 but NOT explicitly acknowledged within 72 hours.';
    return {
        eligible: true,
        reason: missingCondition,
        elapsedMs,
    };
}
/**
 * Atomically escalates a single eligible complaint from Admin 1 to Admin 2 inside a Firestore
 * transaction. Guarantees zero duplicate escalations and zero duplicate escalation emails.
 */
async function escalateComplaintTransaction(db, complaintId, nowDate = new Date()) {
    const complaintRef = db.collection('complaints').doc(complaintId);
    const eventId = `esc_${complaintId}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
    return db.runTransaction(async (tx) => {
        const snap = await tx.get(complaintRef);
        if (!snap.exists) {
            return { escalated: false, reason: 'Complaint not found.' };
        }
        const data = snap.data();
        const check = isEligibleFor72HourEscalation(data, nowDate.getTime());
        if (!check.eligible) {
            return { escalated: false, reason: check.reason };
        }
        const preservedStatus = data.status === 'In Process' ? 'In Process' : 'Pending';
        const escalationReason = 'Not reviewed and acknowledged within 72 hours.';
        const remark = 'Automatically escalated from Admin 1 to Admin 2 because it was not both viewed and acknowledged within 72 hours.';
        // 1. Update complaint assignment atomically (preserves Ticket ID & all existing fields)
        tx.update(complaintRef, {
            status: preservedStatus,
            currentHandlerRole: 'admin2',
            assignedAdmin: 'admin2',
            escalationStatus: 'Escalated',
            escalatedAt: firestore_1.FieldValue.serverTimestamp(),
            escalationReason,
            escalationEventId: eventId,
            latestRemarks: remark,
            updatedAt: firestore_1.FieldValue.serverTimestamp(),
        });
        // 2. Append structured history event (idempotent doc ID)
        const historyId = `hist_${eventId}`;
        tx.set(db.collection('complaintHistory').doc(historyId), {
            historyId,
            eventId,
            complaintId: data.complaintId,
            ticketNumber: data.ticketNumber,
            studentUid: data.studentUid,
            stage: 'Automatic Escalation',
            eventType: 'AUTO_ESCALATED_72H',
            previousValue: 'Admin 1 (Unacknowledged after 72h)',
            newValue: 'Admin 2 (Auto-Escalated)',
            actorRole: 'system',
            actorUid: 'sjnex_scheduler',
            note: remark,
            remarks: check.reason,
            createdAt: firestore_1.FieldValue.serverTimestamp(),
        });
        // 3. Record immutable audit log
        const auditId = `aud_${eventId}`;
        tx.set(db.collection('auditLogs').doc(auditId), {
            logId: auditId,
            actorUid: 'sjnex_scheduler',
            actorRole: 'system',
            action: 'AUTO_ESCALATED_72H',
            targetType: 'complaint',
            targetId: data.complaintId,
            ticketNumber: data.ticketNumber,
            details: `Ticket ${data.ticketNumber} automatically escalated from Admin 1 to Admin 2 after 72 hours (${check.reason}).`,
            createdAt: firestore_1.FieldValue.serverTimestamp(),
        });
        // 4. In-app notifications for Admin 2, Student, and Admin 1
        const notifSpecs = [
            {
                suffix: 'admin2',
                targetRole: 'admin2',
                targetUid: 'role:admin2',
                title: `Auto-Escalated (72h): ${data.ticketNumber}`,
                message: `"${data.title}" was automatically escalated from Admin 1 after 72 hours without acknowledgement.`,
            },
            {
                suffix: 'student',
                targetRole: 'student',
                targetUid: data.studentUid,
                title: `Forwarded to Admin 2: ${data.ticketNumber}`,
                message: `Your complaint "${data.title}" was automatically escalated to Admin 2 for further review.`,
            },
            {
                suffix: 'admin1',
                targetRole: 'admin1',
                targetUid: 'role:admin1',
                title: `Ticket Escalated to Admin 2: ${data.ticketNumber}`,
                message: `"${data.title}" was automatically escalated to Admin 2 after 72 hours.`,
            },
        ];
        for (const n of notifSpecs) {
            const notificationId = `ntf_${eventId}_${n.suffix}`;
            tx.set(db.collection('notifications').doc(notificationId), {
                notificationId,
                targetRole: n.targetRole,
                targetUid: n.targetUid,
                complaintId: data.complaintId,
                ticketNumber: data.ticketNumber,
                eventType: 'AUTO_ESCALATED_72H',
                title: n.title,
                message: n.message,
                isRead: false,
                createdByUid: 'sjnex_scheduler',
                createdAt: firestore_1.FieldValue.serverTimestamp(),
            });
        }
        // 5. Enqueue idempotent emails (Admin 2 Email 1 + Student Email 3 + Admin 1 Escalation Notice)
        const emails = (0, privacyEmailBuilder_1.buildServerEscalationEmails)({
            ticketId: data.ticketNumber,
            subject: data.title,
            status: preservedStatus,
            escalationDate: nowDate,
        });
        for (const tpl of emails) {
            const jobId = `${eventId}_${tpl.recipientRole}`.slice(0, 128);
            tx.set(db.collection('emailQueue').doc(jobId), {
                jobId,
                eventId,
                eventType: 'AUTO_ESCALATED_72H',
                complaintId: data.complaintId,
                ticketNumber: data.ticketNumber,
                recipientRole: tpl.recipientRole,
                recipientLabel: tpl.recipientLabel,
                templateName: tpl.templateName,
                subject: tpl.subject,
                bodyText: tpl.bodyText,
                deliveryStatus: 'Queued',
                retryCount: 0,
                maxRetries: 5,
                providerName: '',
                providerMessageId: '',
                lastError: '',
                createdByUid: 'sjnex_scheduler',
                createdAt: firestore_1.FieldValue.serverTimestamp(),
                updatedAt: firestore_1.FieldValue.serverTimestamp(),
            });
            tx.set(db.collection('emailLogs').doc(jobId), {
                emailLogId: jobId,
                eventId,
                complaintId: data.complaintId,
                ticketNumber: data.ticketNumber,
                recipientRole: tpl.recipientRole,
                recipientLabel: tpl.recipientLabel,
                subject: tpl.subject,
                templateName: tpl.templateName,
                bodyPreview: tpl.bodyText.slice(0, 2000),
                deliveryStatus: 'Queued',
                reason: 'Queued by 72-hour automatic escalation scheduler.',
                retryCount: 0,
                providerMessageId: '',
                createdByUid: 'sjnex_scheduler',
                createdAt: firestore_1.FieldValue.serverTimestamp(),
                updatedAt: firestore_1.FieldValue.serverTimestamp(),
            });
        }
        return { escalated: true, reason: check.reason, eventId };
    });
}
//# sourceMappingURL=escalationEngine.js.map