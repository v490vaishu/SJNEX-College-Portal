export const FIREBASE_PROJECT_ID = 'sjnex-1a8b9';
export const FIRESTORE_DATABASE_ID =
  'ai-studio-sjnexcollegecomp-09e97da6-601d-4263-9202-332b7f4b1ebc';

export const FUNCTIONS_REGION = 'asia-south1';
export const FUNCTIONS_TIMEZONE = 'Asia/Kolkata';

export const ESCALATION_WINDOW_HOURS = 72;
export const ESCALATION_WINDOW_MS = ESCALATION_WINDOW_HOURS * 60 * 60 * 1000;

export const MAX_EMAIL_RETRIES = 5;
export const RETRY_BACKOFF_MINUTES = [5, 15, 60, 180, 360] as const;

export const TERMINAL_STATUSES = new Set(['Resolved', 'Solved', 'Removed']);

export function isTerminalStatus(status: string): boolean {
  return TERMINAL_STATUSES.has(status);
}

export function formatIstDateTime(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: FUNCTIONS_TIMEZONE,
  }).format(date);
}
