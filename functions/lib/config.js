"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TERMINAL_STATUSES = exports.RETRY_BACKOFF_MINUTES = exports.MAX_EMAIL_RETRIES = exports.ESCALATION_WINDOW_MS = exports.ESCALATION_WINDOW_HOURS = exports.FUNCTIONS_TIMEZONE = exports.FUNCTIONS_REGION = exports.FIRESTORE_DATABASE_ID = exports.FIREBASE_PROJECT_ID = void 0;
exports.isTerminalStatus = isTerminalStatus;
exports.formatIstDateTime = formatIstDateTime;
exports.FIREBASE_PROJECT_ID = 'sjnex-1a8b9';
exports.FIRESTORE_DATABASE_ID = 'ai-studio-sjnexcollegecomp-09e97da6-601d-4263-9202-332b7f4b1ebc';
exports.FUNCTIONS_REGION = 'asia-south1';
exports.FUNCTIONS_TIMEZONE = 'Asia/Kolkata';
exports.ESCALATION_WINDOW_HOURS = 72;
exports.ESCALATION_WINDOW_MS = exports.ESCALATION_WINDOW_HOURS * 60 * 60 * 1000;
exports.MAX_EMAIL_RETRIES = 5;
exports.RETRY_BACKOFF_MINUTES = [5, 15, 60, 180, 360];
exports.TERMINAL_STATUSES = new Set(['Resolved', 'Solved', 'Removed']);
function isTerminalStatus(status) {
    return exports.TERMINAL_STATUSES.has(status);
}
function formatIstDateTime(date = new Date()) {
    return new Intl.DateTimeFormat('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
        timeZone: exports.FUNCTIONS_TIMEZONE,
    }).format(date);
}
//# sourceMappingURL=config.js.map