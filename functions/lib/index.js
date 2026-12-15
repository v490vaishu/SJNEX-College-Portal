"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.emailDeliveryWebhook = exports.retryFailedEmailJobs = exports.processEmailQueueJob = exports.escalateUnacknowledgedComplaints = void 0;
const crypto = __importStar(require("crypto"));
const app_1 = require("firebase-admin/app");
const firestore_1 = require("firebase-admin/firestore");
const v2_1 = require("firebase-functions/v2");
const firestore_2 = require("firebase-functions/v2/firestore");
const https_1 = require("firebase-functions/v2/https");
const scheduler_1 = require("firebase-functions/v2/scheduler");
const params_1 = require("firebase-functions/params");
const config_1 = require("./config");
const emailProvider_1 = require("./emailProvider");
const escalationEngine_1 = require("./escalationEngine");
const privacyEmailBuilder_1 = require("./privacyEmailBuilder");
const app = (0, app_1.initializeApp)();
const db = (0, firestore_1.getFirestore)(app, config_1.FIRESTORE_DATABASE_ID);
// Server-side Secret Manager & non-secret configuration parameters
const EMAIL_PROVIDER = (0, params_1.defineString)('EMAIL_PROVIDER', { default: 'resend' });
const EMAIL_FROM = (0, params_1.defineString)('EMAIL_FROM', {
    default: 'SJNEX Notifications <notifications@sjcet.ac.in>',
});
const SMTP_HOST = (0, params_1.defineString)('SMTP_HOST', { default: '' });
const SMTP_PORT = (0, params_1.defineString)('SMTP_PORT', { default: '465' });
const SMTP_USER = (0, params_1.defineString)('SMTP_USER', { default: '' });
const RESEND_API_KEY = (0, params_1.defineSecret)('RESEND_API_KEY');
const SMTP_PASS = (0, params_1.defineSecret)('SMTP_PASS');
const EMAIL_WEBHOOK_SECRET = (0, params_1.defineSecret)('EMAIL_WEBHOOK_SECRET');
function buildRuntimeEmailConfig() {
    const providerRaw = (EMAIL_PROVIDER.value() || 'resend').toLowerCase();
    const provider = providerRaw === 'smtp' ? 'smtp' : 'resend';
    return {
        provider,
        from: EMAIL_FROM.value(),
        resendApiKey: provider === 'resend' ? RESEND_API_KEY.value() : undefined,
        smtpHost: SMTP_HOST.value() || undefined,
        smtpPort: Number(SMTP_PORT.value() || 465),
        smtpSecure: Number(SMTP_PORT.value() || 465) === 465,
        smtpUser: SMTP_USER.value() || undefined,
        smtpPass: provider === 'smtp' ? SMTP_PASS.value() : undefined,
    };
}
/**
 * Dispatches a single emailQueue/{jobId} job safely with:
 * - Dynamic Firestore email resolution (zero hardcoded emails)
 * - Runtime Admin 1 / Admin 2 PII leak prevention against complaintPrivateLinks
 * - Honest delivery status updates (Sent / Failed, NEVER fabricated Delivered)
 * - Isolation from complaint documents (email failures NEVER corrupt complaints)
 */
async function dispatchEmailJob(jobId, data) {
    if (data.deliveryStatus === 'Sent' || data.deliveryStatus === 'Delivered') {
        return;
    }
    const queueRef = db.collection('emailQueue').doc(jobId);
    const logRef = db.collection('emailLogs').doc(jobId);
    try {
        const { email: toEmail, studentIdentity } = await (0, privacyEmailBuilder_1.resolveRecipientEmail)(db, data.recipientRole, data.complaintId);
        // Hard server-side PII barrier for Admin 1 & Admin 2 before calling any external provider
        (0, privacyEmailBuilder_1.assertNoStudentPiiForAdmin)(data.recipientRole, data.subject, data.bodyText, studentIdentity);
        const providerConfig = buildRuntimeEmailConfig();
        const result = await (0, emailProvider_1.sendEmailViaProvider)(providerConfig, {
            to: toEmail,
            subject: data.subject,
            text: data.bodyText,
            idempotencyKey: jobId,
        });
        await Promise.all([
            queueRef.update({
                deliveryStatus: 'Sent',
                providerName: result.providerName,
                providerMessageId: result.providerMessageId,
                lastError: '',
                sentAt: firestore_1.FieldValue.serverTimestamp(),
                updatedAt: firestore_1.FieldValue.serverTimestamp(),
            }),
            logRef.set({
                deliveryStatus: 'Sent',
                providerMessageId: result.providerMessageId,
                reason: `Accepted by ${result.providerName} provider (Message ID: ${result.providerMessageId}). Awaiting provider webhook for Delivered confirmation.`,
                updatedAt: firestore_1.FieldValue.serverTimestamp(),
            }, { merge: true }),
        ]);
        v2_1.logger.info('SJNEX email dispatched to provider', {
            jobId,
            ticketNumber: data.ticketNumber,
            recipientRole: data.recipientRole,
            providerName: result.providerName,
            providerMessageId: result.providerMessageId,
        });
    }
    catch (err) {
        const errorMessage = err instanceof Error ? err.message : String(err);
        const isPrivacyError = err instanceof privacyEmailBuilder_1.PrivacyViolationError;
        const nextRetryCount = (data.retryCount || 0) + 1;
        const maxRetries = data.maxRetries || config_1.MAX_EMAIL_RETRIES;
        const canRetry = !isPrivacyError && nextRetryCount < maxRetries;
        const nextRetryAt = canRetry ? firestore_1.Timestamp.fromDate((0, emailProvider_1.computeNextRetryDate)(nextRetryCount - 1)) : null;
        await Promise.all([
            queueRef.update({
                deliveryStatus: 'Failed',
                retryCount: nextRetryCount,
                lastError: errorMessage.slice(0, 1000),
                nextRetryAt,
                updatedAt: firestore_1.FieldValue.serverTimestamp(),
            }),
            logRef.set({
                deliveryStatus: 'Failed',
                retryCount: nextRetryCount,
                reason: isPrivacyError
                    ? `Blocked by privacy barrier: ${errorMessage.slice(0, 240)}`
                    : `Attempt ${nextRetryCount}/${maxRetries} failed: ${errorMessage.slice(0, 220)}`,
                updatedAt: firestore_1.FieldValue.serverTimestamp(),
            }, { merge: true }),
        ]);
        v2_1.logger.error('SJNEX email dispatch failed (complaint record preserved)', {
            jobId,
            ticketNumber: data.ticketNumber,
            recipientRole: data.recipientRole,
            retryCount: nextRetryCount,
            canRetry,
            error: errorMessage,
        });
    }
}
/**
 * 1. SERVER-SIDE 72-HOUR AUTOMATIC ESCALATION SCHEDULER
 * Runs every 30 minutes on Google Cloud Scheduler (Asia/Kolkata).
 * Escalates complaints assigned to Admin 1 where 72 hours have elapsed and
 * Admin 1 has NOT both viewed AND explicitly acknowledged the ticket.
 */
exports.escalateUnacknowledgedComplaints = (0, scheduler_1.onSchedule)({
    schedule: 'every 30 minutes',
    region: config_1.FUNCTIONS_REGION,
    timeZone: config_1.FUNCTIONS_TIMEZONE,
    retryCount: 2,
}, async () => {
    const now = new Date();
    const snapshot = await db
        .collection('complaints')
        .where('isRemoved', '==', false)
        .where('currentHandlerRole', '==', 'admin1')
        .limit(200)
        .get();
    let scanned = 0;
    let escalated = 0;
    for (const docSnap of snapshot.docs) {
        scanned += 1;
        const candidate = docSnap.data();
        const preview = (0, escalationEngine_1.isEligibleFor72HourEscalation)(candidate, now.getTime());
        if (!preview.eligible) {
            continue;
        }
        const txResult = await (0, escalationEngine_1.escalateComplaintTransaction)(db, docSnap.id, now);
        if (txResult.escalated) {
            escalated += 1;
            v2_1.logger.info('Auto-escalated complaint to Admin 2 after 72h', {
                complaintId: docSnap.id,
                ticketNumber: candidate.ticketNumber,
                eventId: txResult.eventId,
            });
        }
    }
    v2_1.logger.info('72-hour escalation scan completed', { scanned, escalated });
});
/**
 * 2. REAL-TIME EMAIL QUEUE DISPATCHER
 * Triggered immediately whenever a workflow event writes to /emailQueue/{jobId}.
 */
exports.processEmailQueueJob = (0, firestore_2.onDocumentCreated)({
    document: 'emailQueue/{jobId}',
    database: config_1.FIRESTORE_DATABASE_ID,
    region: config_1.FUNCTIONS_REGION,
    secrets: [RESEND_API_KEY, SMTP_PASS],
}, async (event) => {
    const snap = event.data;
    if (!snap)
        return;
    const jobId = event.params.jobId;
    const data = snap.data();
    await dispatchEmailJob(jobId, data);
});
/**
 * 3. FAILED EMAIL RETRY WORKER
 * Retries transiently failed email jobs with exponential backoff without ever duplicating Sent jobs.
 */
exports.retryFailedEmailJobs = (0, scheduler_1.onSchedule)({
    schedule: 'every 15 minutes',
    region: config_1.FUNCTIONS_REGION,
    timeZone: config_1.FUNCTIONS_TIMEZONE,
    secrets: [RESEND_API_KEY, SMTP_PASS],
}, async () => {
    const nowTs = firestore_1.Timestamp.now();
    const snapshot = await db
        .collection('emailQueue')
        .where('deliveryStatus', '==', 'Failed')
        .where('nextRetryAt', '<=', nowTs)
        .limit(50)
        .get();
    for (const docSnap of snapshot.docs) {
        const data = docSnap.data();
        if ((data.retryCount || 0) >= (data.maxRetries || config_1.MAX_EMAIL_RETRIES)) {
            continue;
        }
        await dispatchEmailJob(docSnap.id, data);
    }
});
/**
 * 4. PROVIDER DELIVERY WEBHOOK
 * The ONLY path that transitions deliveryStatus from "Sent" -> "Delivered".
 * Verifies shared secret via constant-time comparison.
 */
exports.emailDeliveryWebhook = (0, https_1.onRequest)({
    region: config_1.FUNCTIONS_REGION,
    secrets: [EMAIL_WEBHOOK_SECRET],
}, async (req, res) => {
    if (req.method !== 'POST') {
        res.status(405).json({ error: 'Method Not Allowed' });
        return;
    }
    const expectedSecret = EMAIL_WEBHOOK_SECRET.value();
    const receivedSecret = String(req.headers['x-sjnex-webhook-secret'] || '');
    if (!expectedSecret ||
        receivedSecret.length !== expectedSecret.length ||
        !crypto.timingSafeEqual(Buffer.from(receivedSecret), Buffer.from(expectedSecret))) {
        res.status(401).json({ error: 'Unauthorized webhook signature' });
        return;
    }
    const eventType = String(req.body?.type || req.body?.event || '').toLowerCase();
    const providerMessageId = String(req.body?.data?.email_id || req.body?.providerMessageId || '').trim();
    if (!providerMessageId) {
        res.status(400).json({ error: 'Missing providerMessageId' });
        return;
    }
    const querySnap = await db
        .collection('emailQueue')
        .where('providerMessageId', '==', providerMessageId)
        .limit(1)
        .get();
    if (querySnap.empty) {
        res.status(404).json({ error: 'Matching emailQueue job not found' });
        return;
    }
    const jobDoc = querySnap.docs[0];
    const isDelivered = eventType.includes('delivered');
    const isBounced = eventType.includes('bounced') || eventType.includes('failed');
    if (isDelivered) {
        await Promise.all([
            jobDoc.ref.update({
                deliveryStatus: 'Delivered',
                deliveredAt: firestore_1.FieldValue.serverTimestamp(),
                updatedAt: firestore_1.FieldValue.serverTimestamp(),
            }),
            db.collection('emailLogs').doc(jobDoc.id).set({
                deliveryStatus: 'Delivered',
                reason: `Delivery confirmed by provider webhook (${providerMessageId}).`,
                updatedAt: firestore_1.FieldValue.serverTimestamp(),
            }, { merge: true }),
        ]);
    }
    else if (isBounced) {
        await Promise.all([
            jobDoc.ref.update({
                deliveryStatus: 'Failed',
                lastError: `Provider webhook reported bounce/failure (${eventType}).`,
                updatedAt: firestore_1.FieldValue.serverTimestamp(),
            }),
            db.collection('emailLogs').doc(jobDoc.id).set({
                deliveryStatus: 'Failed',
                reason: `Provider reported bounce/failure (${eventType}).`,
                updatedAt: firestore_1.FieldValue.serverTimestamp(),
            }, { merge: true }),
        ]);
    }
    res.status(200).json({ ok: true, jobId: jobDoc.id, eventType });
});
//# sourceMappingURL=index.js.map