import * as crypto from 'crypto';
import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore, Timestamp } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions/v2';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { onRequest } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { defineSecret, defineString } from 'firebase-functions/params';
import {
  FIRESTORE_DATABASE_ID,
  FUNCTIONS_REGION,
  FUNCTIONS_TIMEZONE,
  MAX_EMAIL_RETRIES,
} from './config';
import {
  computeNextRetryDate,
  EmailProviderConfig,
  sendEmailViaProvider,
} from './emailProvider';
import {
  escalateComplaintTransaction,
  EscalationCandidateComplaint,
  isEligibleFor72HourEscalation,
} from './escalationEngine';
import {
  assertNoStudentPiiForAdmin,
  PrivacyViolationError,
  RecipientRole,
  resolveRecipientEmail,
} from './privacyEmailBuilder';

const app = initializeApp();
const db = getFirestore(app, FIRESTORE_DATABASE_ID);

// Server-side Secret Manager & non-secret configuration parameters
const EMAIL_PROVIDER = defineString('EMAIL_PROVIDER', { default: 'resend' });
const EMAIL_FROM = defineString('EMAIL_FROM', {
  default: 'SJNEX Notifications <notifications@sjcet.ac.in>',
});
const SMTP_HOST = defineString('SMTP_HOST', { default: '' });
const SMTP_PORT = defineString('SMTP_PORT', { default: '465' });
const SMTP_USER = defineString('SMTP_USER', { default: '' });

const RESEND_API_KEY = defineSecret('RESEND_API_KEY');
const SMTP_PASS = defineSecret('SMTP_PASS');
const EMAIL_WEBHOOK_SECRET = defineSecret('EMAIL_WEBHOOK_SECRET');

function buildRuntimeEmailConfig(): EmailProviderConfig {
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

interface EmailQueueDoc {
  jobId: string;
  eventId: string;
  eventType: string;
  complaintId: string;
  ticketNumber: string;
  recipientRole: RecipientRole;
  subject: string;
  bodyText: string;
  deliveryStatus: 'Queued' | 'Sent' | 'Delivered' | 'Failed';
  retryCount: number;
  maxRetries: number;
}

/**
 * Dispatches a single emailQueue/{jobId} job safely with:
 * - Dynamic Firestore email resolution (zero hardcoded emails)
 * - Runtime Admin 1 / Admin 2 PII leak prevention against complaintPrivateLinks
 * - Honest delivery status updates (Sent / Failed, NEVER fabricated Delivered)
 * - Isolation from complaint documents (email failures NEVER corrupt complaints)
 */
async function dispatchEmailJob(jobId: string, data: EmailQueueDoc): Promise<void> {
  if (data.deliveryStatus === 'Sent' || data.deliveryStatus === 'Delivered') {
    return;
  }

  const queueRef = db.collection('emailQueue').doc(jobId);
  const logRef = db.collection('emailLogs').doc(jobId);

  try {
    const { email: toEmail, studentIdentity } = await resolveRecipientEmail(
      db,
      data.recipientRole,
      data.complaintId
    );

    // Hard server-side PII barrier for Admin 1 & Admin 2 before calling any external provider
    assertNoStudentPiiForAdmin(
      data.recipientRole,
      data.subject,
      data.bodyText,
      studentIdentity
    );

    const providerConfig = buildRuntimeEmailConfig();
    const result = await sendEmailViaProvider(providerConfig, {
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
        sentAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      }),
      logRef.set(
        {
          deliveryStatus: 'Sent',
          providerMessageId: result.providerMessageId,
          reason: `Accepted by ${result.providerName} provider (Message ID: ${result.providerMessageId}). Awaiting provider webhook for Delivered confirmation.`,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      ),
    ]);

    logger.info('SJNEX email dispatched to provider', {
      jobId,
      ticketNumber: data.ticketNumber,
      recipientRole: data.recipientRole,
      providerName: result.providerName,
      providerMessageId: result.providerMessageId,
    });
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    const isPrivacyError = err instanceof PrivacyViolationError;
    const nextRetryCount = (data.retryCount || 0) + 1;
    const maxRetries = data.maxRetries || MAX_EMAIL_RETRIES;
    const canRetry = !isPrivacyError && nextRetryCount < maxRetries;
    const nextRetryAt = canRetry ? Timestamp.fromDate(computeNextRetryDate(nextRetryCount - 1)) : null;

    await Promise.all([
      queueRef.update({
        deliveryStatus: 'Failed',
        retryCount: nextRetryCount,
        lastError: errorMessage.slice(0, 1000),
        nextRetryAt,
        updatedAt: FieldValue.serverTimestamp(),
      }),
      logRef.set(
        {
          deliveryStatus: 'Failed',
          retryCount: nextRetryCount,
          reason: isPrivacyError
            ? `Blocked by privacy barrier: ${errorMessage.slice(0, 240)}`
            : `Attempt ${nextRetryCount}/${maxRetries} failed: ${errorMessage.slice(0, 220)}`,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      ),
    ]);

    logger.error('SJNEX email dispatch failed (complaint record preserved)', {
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
export const escalateUnacknowledgedComplaints = onSchedule(
  {
    schedule: 'every 30 minutes',
    region: FUNCTIONS_REGION,
    timeZone: FUNCTIONS_TIMEZONE,
    retryCount: 2,
  },
  async () => {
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
      const candidate = docSnap.data() as EscalationCandidateComplaint;
      const preview = isEligibleFor72HourEscalation(candidate, now.getTime());
      if (!preview.eligible) {
        continue;
      }

      const txResult = await escalateComplaintTransaction(db, docSnap.id, now);
      if (txResult.escalated) {
        escalated += 1;
        logger.info('Auto-escalated complaint to Admin 2 after 72h', {
          complaintId: docSnap.id,
          ticketNumber: candidate.ticketNumber,
          eventId: txResult.eventId,
        });
      }
    }

    logger.info('72-hour escalation scan completed', { scanned, escalated });
  }
);

/**
 * 2. REAL-TIME EMAIL QUEUE DISPATCHER
 * Triggered immediately whenever a workflow event writes to /emailQueue/{jobId}.
 */
export const processEmailQueueJob = onDocumentCreated(
  {
    document: 'emailQueue/{jobId}',
    database: FIRESTORE_DATABASE_ID,
    region: FUNCTIONS_REGION,
    secrets: [RESEND_API_KEY, SMTP_PASS],
  },
  async (event) => {
    const snap = event.data;
    if (!snap) return;
    const jobId = event.params.jobId;
    const data = snap.data() as EmailQueueDoc;
    await dispatchEmailJob(jobId, data);
  }
);

/**
 * 3. FAILED EMAIL RETRY WORKER
 * Retries transiently failed email jobs with exponential backoff without ever duplicating Sent jobs.
 */
export const retryFailedEmailJobs = onSchedule(
  {
    schedule: 'every 15 minutes',
    region: FUNCTIONS_REGION,
    timeZone: FUNCTIONS_TIMEZONE,
    secrets: [RESEND_API_KEY, SMTP_PASS],
  },
  async () => {
    const nowTs = Timestamp.now();
    const snapshot = await db
      .collection('emailQueue')
      .where('deliveryStatus', '==', 'Failed')
      .where('nextRetryAt', '<=', nowTs)
      .limit(50)
      .get();

    for (const docSnap of snapshot.docs) {
      const data = docSnap.data() as EmailQueueDoc;
      if ((data.retryCount || 0) >= (data.maxRetries || MAX_EMAIL_RETRIES)) {
        continue;
      }
      await dispatchEmailJob(docSnap.id, data);
    }
  }
);

/**
 * 4. PROVIDER DELIVERY WEBHOOK
 * The ONLY path that transitions deliveryStatus from "Sent" -> "Delivered".
 * Verifies shared secret via constant-time comparison.
 */
export const emailDeliveryWebhook = onRequest(
  {
    region: FUNCTIONS_REGION,
    secrets: [EMAIL_WEBHOOK_SECRET],
  },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Method Not Allowed' });
      return;
    }

    const expectedSecret = EMAIL_WEBHOOK_SECRET.value();
    const receivedSecret = String(req.headers['x-sjnex-webhook-secret'] || '');
    if (
      !expectedSecret ||
      receivedSecret.length !== expectedSecret.length ||
      !crypto.timingSafeEqual(Buffer.from(receivedSecret), Buffer.from(expectedSecret))
    ) {
      res.status(401).json({ error: 'Unauthorized webhook signature' });
      return;
    }

    const eventType = String(req.body?.type || req.body?.event || '').toLowerCase();
    const providerMessageId = String(
      req.body?.data?.email_id || req.body?.providerMessageId || ''
    ).trim();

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
          deliveredAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        }),
        db.collection('emailLogs').doc(jobDoc.id).set(
          {
            deliveryStatus: 'Delivered',
            reason: `Delivery confirmed by provider webhook (${providerMessageId}).`,
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        ),
      ]);
    } else if (isBounced) {
      await Promise.all([
        jobDoc.ref.update({
          deliveryStatus: 'Failed',
          lastError: `Provider webhook reported bounce/failure (${eventType}).`,
          updatedAt: FieldValue.serverTimestamp(),
        }),
        db.collection('emailLogs').doc(jobDoc.id).set(
          {
            deliveryStatus: 'Failed',
            reason: `Provider reported bounce/failure (${eventType}).`,
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        ),
      ]);
    }

    res.status(200).json({ ok: true, jobId: jobDoc.id, eventType });
  }
);
