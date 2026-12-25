import { initializeApp, getApps, deleteApp, FirebaseApp } from 'firebase/app';
import {
  ActionCodeSettings,
  User,
  getAuth,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signOut,
  verifyBeforeUpdateEmail,
} from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIRESTORE_DATABASE_ID = firebaseConfig.firestoreDatabaseId;

const app = getApps().find((a) => a.name === '[DEFAULT]') ?? initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<{ online: boolean; message: string }> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return { online: true, message: 'Connected to Cloud Firestore.' };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return { online: false, message: 'Firestore client is offline. Verify Firebase configuration.' };
    }
    // Permission denied on /test/connection still proves active online connectivity to the database
    return { online: true, message: 'Connected to Cloud Firestore (security rules active).' };
  }
}

// Run startup connectivity check
void testConnection();

const CONTINUE_URL_FALLBACK_CODES = new Set([
  'auth/unauthorized-continue-uri',
  'auth/invalid-continue-uri',
  'auth/missing-continue-uri',
  'auth/invalid-dynamic-link-domain',
  'auth/argument-error',
]);

function buildVerificationActionCodeSettings(continueRoute?: string): ActionCodeSettings | null {
  if (typeof window === 'undefined' || !window.location?.origin) {
    return null;
  }
  const origin = window.location.origin;
  if (!/^https?:\/\//i.test(origin)) {
    return null;
  }
  const path = continueRoute && continueRoute.startsWith('/') ? continueRoute : '/';
  return {
    url: `${origin}${path}`,
    handleCodeInApp: false,
  };
}

/**
 * Sends a Firebase email verification link using ActionCodeSettings when possible,
 * and safely falls back to default sendEmailVerification if the continue URL domain
 * is not yet authorized in Firebase Console.
 */
export async function sendVerificationEmailWithFallback(
  targetUser: User,
  continueRoute?: string
): Promise<void> {
  const actionCodeSettings = buildVerificationActionCodeSettings(continueRoute);
  if (!actionCodeSettings) {
    await sendEmailVerification(targetUser);
    return;
  }

  try {
    await sendEmailVerification(targetUser, actionCodeSettings);
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    if (CONTINUE_URL_FALLBACK_CODES.has(code)) {
      await sendEmailVerification(targetUser);
      return;
    }
    throw err;
  }
}

/**
 * Sends a Firebase email-change verification link to the new email address
 * using ActionCodeSettings when possible, with safe fallback if the continue
 * URL domain is not yet authorized in Firebase Console.
 */
export async function sendEmailChangeVerificationWithFallback(
  targetUser: User,
  newEmail: string,
  continueRoute?: string
): Promise<void> {
  const cleanEmail = newEmail.trim().toLowerCase();
  const actionCodeSettings = buildVerificationActionCodeSettings(continueRoute);
  if (!actionCodeSettings) {
    await verifyBeforeUpdateEmail(targetUser, cleanEmail);
    return;
  }

  try {
    await verifyBeforeUpdateEmail(targetUser, cleanEmail, actionCodeSettings);
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    if (CONTINUE_URL_FALLBACK_CODES.has(code)) {
      await verifyBeforeUpdateEmail(targetUser, cleanEmail);
      return;
    }
    throw err;
  }
}

/**
 * Uses an isolated secondary Firebase App instance so Management can create a
 * new HOD/Coordinator or Principal Firebase Auth account without signing out
 * the active Management session (100% Spark/free-tier compatible).
 */
export async function createStaffAuthAccountWithoutSignOut(
  email: string,
  tempPassword: string,
  continueRoute?: string
): Promise<{ uid: string; verificationSent: boolean; verificationError?: string }> {
  const secondaryName = `sjnex-staff-provisioner-${Date.now()}`;
  let secondaryApp: FirebaseApp | null = null;
  try {
    secondaryApp = initializeApp(firebaseConfig, secondaryName);
    const secondaryAuth = getAuth(secondaryApp);
    const credential = await createUserWithEmailAndPassword(secondaryAuth, email.trim(), tempPassword);
    let verificationSent = false;
    let verificationError: string | undefined;
    try {
      await sendVerificationEmailWithFallback(credential.user, continueRoute);
      verificationSent = true;
    } catch (verifyErr: unknown) {
      verificationSent = false;
      const vCode = (verifyErr as { code?: string })?.code || '';
      if (vCode === 'auth/too-many-requests') {
        verificationError = 'Verification email rate limit reached. Ask the user to resend after signing in.';
      } else if (vCode === 'auth/network-request-failed') {
        verificationError = 'Network error while sending the verification email. Ask the user to resend after signing in.';
      } else {
        verificationError = 'Verification email could not be sent automatically. Ask the user to tap Resend Verification Email on first sign-in.';
      }
    }
    const uid = credential.user.uid;
    await signOut(secondaryAuth);
    return { uid, verificationSent, verificationError };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/email-already-in-use') {
      throw new Error(
        `An account for ${email.trim()} already exists in authentication. Sign in directly through that Branch HOD/Coordinator or Principal login page with an unassigned account, or use a fresh institutional email.`
      );
    }
    if (code === 'auth/operation-not-allowed') {
      throw new Error(
        'Email/Password sign-in is currently disabled for this portal. Please enable Authentication → Sign-in method → Email/Password in Firebase Console.'
      );
    }
    if (code === 'auth/invalid-email') {
      throw new Error('Please enter a valid email address.');
    }
    if (code === 'auth/weak-password') {
      throw new Error('Temporary password is too weak. Please enter at least 6 characters.');
    }
    throw err;
  } finally {
    if (secondaryApp) {
      try {
        await deleteApp(secondaryApp);
      } catch {
        // Ignore cleanup errors
      }
    }
  }
}
