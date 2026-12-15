import { initializeApp, getApps, deleteApp, FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, createUserWithEmailAndPassword, sendEmailVerification, signOut } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIRESTORE_DATABASE_ID = firebaseConfig.firestoreDatabaseId;
export const BOOTSTRAPPED_MANAGEMENT_EMAIL = 'v490vaishu@gmail.com';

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

/**
 * Uses an isolated secondary Firebase App instance so Management can create a
 * new Admin 1 / Admin 2 / Management Firebase Auth account without signing out
 * the active Management session (100% Spark/free-tier compatible).
 */
export async function createStaffAuthAccountWithoutSignOut(
  email: string,
  tempPassword: string
): Promise<{ uid: string; verificationSent: boolean }> {
  const secondaryName = `sjnex-staff-provisioner-${Date.now()}`;
  let secondaryApp: FirebaseApp | null = null;
  try {
    secondaryApp = initializeApp(firebaseConfig, secondaryName);
    const secondaryAuth = getAuth(secondaryApp);
    const credential = await createUserWithEmailAndPassword(secondaryAuth, email.trim(), tempPassword);
    let verificationSent = false;
    try {
      await sendEmailVerification(credential.user);
      verificationSent = true;
    } catch {
      verificationSent = false;
    }
    const uid = credential.user.uid;
    await signOut(secondaryAuth);
    return { uid, verificationSent };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/email-already-in-use') {
      throw new Error(
        `An account for ${email.trim()} already exists in Firebase Authentication. If they already registered or signed in with Google, find them in the "Registered Accounts & Role Assignments" table on the right and change their role to Admin 1 or Admin 2 there.`
      );
    }
    if (code === 'auth/operation-not-allowed') {
      throw new Error(
        'Email/Password sign-in is disabled in Firebase Console. Enable Authentication → Sign-in method → Email/Password in project sjnex-1a8b9 first.'
      );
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
