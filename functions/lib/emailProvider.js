"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.computeNextRetryDate = computeNextRetryDate;
exports.sendEmailViaProvider = sendEmailViaProvider;
const nodemailer_1 = __importDefault(require("nodemailer"));
const config_1 = require("./config");
function computeNextRetryDate(retryCount, fromDate = new Date()) {
    const index = Math.min(Math.max(0, retryCount), config_1.RETRY_BACKOFF_MINUTES.length - 1);
    const minutes = config_1.RETRY_BACKOFF_MINUTES[index];
    return new Date(fromDate.getTime() + minutes * 60 * 1000);
}
/**
 * Dispatches an email through the configured provider (Resend API or SMTP).
 * Honestly returns `deliveryStatus: 'Sent'` on provider acceptance —
 * NEVER fabricates `'Delivered'` without a verified provider webhook event.
 */
async function sendEmailViaProvider(config, req) {
    if (!req.to || !req.to.includes('@')) {
        throw new Error('Invalid recipient email address.');
    }
    if (config.provider === 'resend') {
        if (!config.resendApiKey) {
            throw new Error('RESEND_API_KEY secret is not configured in Firebase Functions Secret Manager.');
        }
        const response = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${config.resendApiKey}`,
                'Content-Type': 'application/json',
                'Idempotency-Key': req.idempotencyKey,
            },
            body: JSON.stringify({
                from: config.from,
                to: [req.to],
                subject: req.subject,
                text: req.text,
            }),
        });
        if (!response.ok) {
            const errorBody = await response.text().catch(() => '');
            throw new Error(`Resend API error (${response.status}): ${errorBody.slice(0, 300)}`);
        }
        const json = (await response.json());
        return {
            providerName: 'resend',
            providerMessageId: String(json.id || `resend_${Date.now()}`),
            deliveryStatus: 'Sent',
        };
    }
    // SMTP transport via Nodemailer
    if (!config.smtpHost || !config.smtpUser || !config.smtpPass) {
        throw new Error('SMTP credentials (SMTP_HOST, SMTP_USER, SMTP_PASS) are not configured.');
    }
    const transporter = nodemailer_1.default.createTransport({
        host: config.smtpHost,
        port: config.smtpPort || 465,
        secure: config.smtpSecure !== false,
        auth: {
            user: config.smtpUser,
            pass: config.smtpPass,
        },
    });
    const info = await transporter.sendMail({
        from: config.from,
        to: req.to,
        subject: req.subject,
        text: req.text,
        headers: {
            'X-SJNEX-Idempotency-Key': req.idempotencyKey,
        },
    });
    return {
        providerName: 'smtp',
        providerMessageId: String(info.messageId || `smtp_${Date.now()}`),
        deliveryStatus: 'Sent',
    };
}
//# sourceMappingURL=emailProvider.js.map