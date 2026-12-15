import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signOut,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile,
  EmailAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  linkWithCredential,
  updatePassword,
} from 'firebase/auth';
import { doc, getDoc, updateDoc, writeBatch, serverTimestamp } from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  BOOTSTRAPPED_MANAGEMENT_EMAIL,
  handleFirestoreError,
  OperationType,
} from '../firebase/config';
import {
  BLUEPRINT_LIMITS,
  LEGAL_POLICY_VERSION,
  LoginPortalType,
  UserProfile,
  UserRoleRecord,
  UserRoleType,
  isValidCollegeEmail,
  normalizeCollegeEmail,
  roleLabel,
} from '../types/sjnex';

export interface PendingStudentDetails {
  fullName: string;
  collegeEmail: string;
  rollNumber: string;
  department: string;
  academicYear: string;
  section: string;
  privacyPolicyAccepted: boolean;
  termsAccepted: boolean;
}

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  loadingProfile: boolean;
  profile: UserProfile | null;
  roleRecord: UserRoleRecord | null;
  role: UserRoleType | null;
  needsEmailVerification: boolean;
  needsProfileCompletion: boolean;
  authError: string | null;
  clearAuthError: () => void;
  loginWithEmail: (email: string, password: string, expectedPortal?: LoginPortalType) => Promise<void>;
  registerStudent: (
    email: string,
    password: string,
    details: PendingStudentDetails
  ) => Promise<{ verificationSent: boolean }>;
  loginWithGoogle: (expectedPortal?: LoginPortalType) => Promise<void>;
  sendResetEmail: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshVerificationStatus: () => Promise<boolean>;
  completeStudentProfile: (details: PendingStudentDetails) => Promise<void>;
  refreshProfile: () => Promise<void>;
  hasPasswordProvider: boolean;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  setPasswordForGoogleAccount: (newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
}

const PENDING_STUDENT_KEY = 'sjnex_pending_student_profile';

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [roleRecord, setRoleRecord] = useState<UserRoleRecord | null>(null);
  const [needsProfileCompletion, setNeedsProfileCompletion] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [providerVersion, setProviderVersion] = useState(0);
  const portalCheckInFlightRef = useRef(false);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const bootstrapManagementProfile = useCallback(async (firebaseUser: User) => {
    const uid = firebaseUser.uid;
    const email = (firebaseUser.email || BOOTSTRAPPED_MANAGEMENT_EMAIL).toLowerCase();
    const displayName = (firebaseUser.displayName || 'SJCET Management').slice(0, BLUEPRINT_LIMITS.fullName.max);

    const batch = writeBatch(db);
    batch.set(doc(db, 'userRoles', uid), {
      uid,
      role: 'management',
      email,
      displayName,
      isActive: true,
      assignedBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', uid), {
      uid,
      fullName: displayName,
      email,
      collegeEmail: '',
      rollNumber: '',
      department: 'Executive Management',
      academicYear: '',
      section: '',
      designation: 'Institutional Management Administrator',
      role: 'management',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `userRoles/${uid}`);
    }
  }, []);

  const createStudentDocs = useCallback(async (firebaseUser: User, details: PendingStudentDetails) => {
    const uid = firebaseUser.uid;
    const email = firebaseUser.email;
    if (!email) throw new Error('Verified email address is required.');

    if (!details.privacyPolicyAccepted || !details.termsAccepted) {
      throw new Error('You must read and accept both the Privacy Policy and Terms & Conditions to register.');
    }

    const fullName = details.fullName.trim().slice(0, BLUEPRINT_LIMITS.fullName.max);
    const collegeEmail = normalizeCollegeEmail(details.collegeEmail);
    if (!isValidCollegeEmail(collegeEmail)) {
      throw new Error('Please enter a valid College Email ending in @sjcet.ac.in (e.g., 25g31a3105@sjcet.ac.in).');
    }
    const rollNumber = details.rollNumber.trim().toUpperCase().slice(0, BLUEPRINT_LIMITS.rollNumber.max);
    const department = details.department.trim().slice(0, BLUEPRINT_LIMITS.department.max);
    const academicYear = details.academicYear.trim().slice(0, BLUEPRINT_LIMITS.academicYear.max);
    const section = details.section.trim().slice(0, BLUEPRINT_LIMITS.section.max);

    const existingRole = await getDoc(doc(db, 'userRoles', uid));
    const existingProfile = await getDoc(doc(db, 'users', uid));

    try {
      if (existingRole.exists() && existingProfile.exists()) {
        await updateDoc(doc(db, 'users', uid), {
          fullName,
          collegeEmail,
          rollNumber,
          department,
          academicYear,
          section,
          privacyPolicyAccepted: true,
          termsAccepted: true,
          policyAcceptedAt: serverTimestamp(),
          policyVersion: LEGAL_POLICY_VERSION,
          updatedAt: serverTimestamp(),
        });
      } else {
        const batch = writeBatch(db);
        if (!existingRole.exists()) {
          batch.set(doc(db, 'userRoles', uid), {
            uid,
            role: 'student',
            email,
            displayName: fullName,
            isActive: true,
            assignedBy: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        batch.set(doc(db, 'users', uid), {
          uid,
          fullName,
          email,
          collegeEmail,
          rollNumber,
          department,
          academicYear,
          section,
          designation: '',
          role: 'student',
          privacyPolicyAccepted: true,
          termsAccepted: true,
          policyAcceptedAt: serverTimestamp(),
          policyVersion: LEGAL_POLICY_VERSION,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      }
      try {
        sessionStorage.removeItem(PENDING_STUDENT_KEY);
      } catch {
        // Ignore storage errors
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
    }
  }, []);

  const loadUserIdentity = useCallback(
    async (firebaseUser: User) => {
      setLoadingProfile(true);
      setAuthError(null);
      try {
        if (!firebaseUser.emailVerified) {
          setProfile(null);
          setRoleRecord(null);
          setNeedsProfileCompletion(false);
          return;
        }

        const roleRef = doc(db, 'userRoles', firebaseUser.uid);
        const profileRef = doc(db, 'users', firebaseUser.uid);

        const [roleSnap, profileSnap] = await Promise.all([
          getDoc(roleRef).catch((err) => handleFirestoreError(err, OperationType.GET, `userRoles/${firebaseUser.uid}`)),
          getDoc(profileRef).catch((err) => handleFirestoreError(err, OperationType.GET, `users/${firebaseUser.uid}`)),
        ]);

        const isBootstrappedMgmt =
          (firebaseUser.email || '').toLowerCase() === BOOTSTRAPPED_MANAGEMENT_EMAIL.toLowerCase();

        if (!roleSnap.exists()) {
          if (isBootstrappedMgmt) {
            await bootstrapManagementProfile(firebaseUser);
            const [freshRole, freshProfile] = await Promise.all([getDoc(roleRef), getDoc(profileRef)]);
            setRoleRecord(freshRole.exists() ? (freshRole.data() as UserRoleRecord) : null);
            setProfile(freshProfile.exists() ? (freshProfile.data() as UserProfile) : null);
            setNeedsProfileCompletion(false);
            return;
          }

          // Check if student registration details were saved before email verification
          let savedPending: PendingStudentDetails | null = null;
          try {
            const raw = sessionStorage.getItem(PENDING_STUDENT_KEY);
            if (raw) savedPending = JSON.parse(raw) as PendingStudentDetails;
          } catch {
            savedPending = null;
          }

          if (
            savedPending &&
            savedPending.fullName &&
            savedPending.rollNumber &&
            isValidCollegeEmail(savedPending.collegeEmail || '') &&
            savedPending.privacyPolicyAccepted === true &&
            savedPending.termsAccepted === true
          ) {
            await createStudentDocs(firebaseUser, savedPending);
            const [freshRole, freshProfile] = await Promise.all([getDoc(roleRef), getDoc(profileRef)]);
            setRoleRecord(freshRole.exists() ? (freshRole.data() as UserRoleRecord) : null);
            setProfile(freshProfile.exists() ? (freshProfile.data() as UserProfile) : null);
            setNeedsProfileCompletion(false);
            return;
          }

          // Verified user without student profile yet (e.g., first-time Google Sign-In)
          setRoleRecord(null);
          setProfile(null);
          setNeedsProfileCompletion(true);
          return;
        }

        const loadedRole = roleSnap.data() as UserRoleRecord;
        if (!loadedRole.isActive) {
          setAuthError('Your SJNEX account has been deactivated by Management. Please contact the college office.');
          setRoleRecord(null);
          setProfile(null);
          setNeedsProfileCompletion(false);
          return;
        }

        setRoleRecord(loadedRole);
        if (profileSnap.exists()) {
          const loadedProfile = profileSnap.data() as UserProfile;
          const normalizedProfile: UserProfile = {
            ...loadedProfile,
            collegeEmail: loadedProfile.collegeEmail || '',
          };
          setProfile(normalizedProfile);
          // Prompt existing student accounts once if missing College Email or Privacy/Terms acceptance
          setNeedsProfileCompletion(
            loadedRole.role === 'student' &&
              (!isValidCollegeEmail(normalizedProfile.collegeEmail) ||
                normalizedProfile.privacyPolicyAccepted !== true ||
                normalizedProfile.termsAccepted !== true)
          );
        } else {
          // Fallback profile representation if role exists before profile write
          setProfile({
            uid: firebaseUser.uid,
            fullName: loadedRole.displayName || firebaseUser.displayName || 'SJNEX User',
            email: firebaseUser.email || loadedRole.email,
            collegeEmail: '',
            rollNumber: '',
            department: loadedRole.role === 'student' ? 'General' : 'Administration',
            academicYear: '',
            section: '',
            designation: '',
            role: loadedRole.role,
            createdAt: loadedRole.createdAt,
            updatedAt: loadedRole.updatedAt,
          });
          setNeedsProfileCompletion(loadedRole.role === 'student');
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to load account profile.';
        setAuthError(msg);
      } finally {
        setLoadingProfile(false);
      }
    },
    [bootstrapManagementProfile, createStudentDocs]
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (portalCheckInFlightRef.current) {
        return;
      }
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        await loadUserIdentity(firebaseUser);
      } else {
        setProfile(null);
        setRoleRecord(null);
        setNeedsProfileCompletion(false);
        setLoadingProfile(false);
      }
    });
    return unsubscribe;
  }, [loadUserIdentity]);

  const formatAuthError = useCallback((err: unknown, fallback: string): string => {
    const code = (err as { code?: string })?.code || '';
    const msg = err instanceof Error ? err.message : '';
    if (code === 'auth/network-request-failed' || msg.includes('auth/network-request-failed')) {
      return 'Network connection to Firebase failed. Please check your internet (or turn off VPN / Private DNS / Ad-blocker), refresh the page, or open the direct app URL in Chrome and try again.';
    }
    if (
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-not-found' ||
      code === 'auth/invalid-login-credentials'
    ) {
      return 'Invalid email or password. If you previously signed in with Google, your account does not have a portal password yet — click "Sign In with Google" below, then tap the Key (Set Password) button in the top bar to enable Email & Password login.';
    }
    if (code === 'auth/email-already-in-use') {
      return 'An account with this email already exists. Please switch to Sign In or use Forgot Password.';
    }
    if (code === 'auth/operation-not-allowed') {
      return 'Email/Password sign-in is currently disabled in Firebase Console. Please enable it in Firebase Authentication or use "Sign In with Google".';
    }
    if (code === 'auth/popup-blocked') {
      return 'Google Sign-In popup was blocked by your browser. Please allow popups or open the app directly in Chrome.';
    }
    if (code === 'auth/popup-closed-by-user') {
      return 'Google Sign-In window was closed before completing login. Please try again.';
    }
    if (code === 'auth/too-many-requests') {
      return 'Too many failed attempts. Please wait a few minutes before trying again or reset your password.';
    }
    if (code === 'auth/unauthorized-domain') {
      return 'This preview domain is not yet authorized in Firebase Authentication. Please open the app via the official app URL or add this domain in Firebase Console.';
    }
    return msg || fallback;
  }, []);

  const withNetworkRetry = useCallback(async <T,>(fn: () => Promise<T>): Promise<T> => {
    try {
      return await fn();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      const msg = err instanceof Error ? err.message : '';
      if (code === 'auth/network-request-failed' || msg.includes('auth/network-request-failed')) {
        await new Promise((resolve) => setTimeout(resolve, 900));
        return await fn();
      }
      throw err;
    }
  }, []);

  const verifyPortalAuthorization = useCallback(
    async (firebaseUser: User, expectedPortal?: LoginPortalType) => {
      if (!expectedPortal || !firebaseUser.emailVerified) {
        return;
      }

      const isBootstrapped =
        (firebaseUser.email || '').toLowerCase() === BOOTSTRAPPED_MANAGEMENT_EMAIL.toLowerCase();
      const roleSnap = await getDoc(doc(db, 'userRoles', firebaseUser.uid));

      if (roleSnap.exists() && roleSnap.data().isActive === false) {
        await signOut(auth);
        throw new Error(
          'Your SJNEX account has been deactivated by Management. Please contact the college office.'
        );
      }

      const actualRole: UserRoleType | null = roleSnap.exists()
        ? (roleSnap.data().role as UserRoleType)
        : isBootstrapped
          ? 'management'
          : null;

      if (expectedPortal === 'student') {
        if (actualRole && actualRole !== 'student') {
          await signOut(auth);
          throw new Error(
            `This account belongs to ${roleLabel(actualRole)}. Please switch to the "${roleLabel(actualRole)}" login tab above.`
          );
        }
        return;
      }

      // Privileged portals: strictly match admin1, admin2, or management
      if (actualRole !== expectedPortal) {
        await signOut(auth);
        if (actualRole) {
          throw new Error(
            `This account is authorized for ${roleLabel(actualRole)}, not ${roleLabel(expectedPortal)}. Please switch to the "${roleLabel(actualRole)}" login tab above.`
          );
        }
        throw new Error(
          `This email (${firebaseUser.email || 'account'}) does not have ${roleLabel(expectedPortal)} access yet. Ask SJCET Management to create or assign this account as ${roleLabel(expectedPortal)} inside Management Dashboard → Staff & Roles.`
        );
      }
    },
    []
  );

  const loginWithEmail = useCallback(
    async (email: string, password: string, expectedPortal?: LoginPortalType) => {
      setAuthError(null);
      portalCheckInFlightRef.current = true;
      try {
        let cred;
        try {
          cred = await withNetworkRetry(() => signInWithEmailAndPassword(auth, email.trim(), password));
        } catch (err) {
          throw new Error(formatAuthError(err, 'Unable to sign in. Please check your credentials.'));
        }

        await verifyPortalAuthorization(cred.user, expectedPortal);
        setUser(cred.user);
        setAuthReady(true);
        await loadUserIdentity(cred.user);
      } finally {
        portalCheckInFlightRef.current = false;
      }
    },
    [formatAuthError, loadUserIdentity, verifyPortalAuthorization, withNetworkRetry]
  );

  const registerStudent = useCallback(
    async (email: string, password: string, details: PendingStudentDetails) => {
      setAuthError(null);
      try {
        sessionStorage.setItem(PENDING_STUDENT_KEY, JSON.stringify(details));
      } catch {
        // Ignore storage error
      }
      let cred;
      try {
        cred = await withNetworkRetry(() => createUserWithEmailAndPassword(auth, email.trim(), password));
      } catch (err) {
        throw new Error(formatAuthError(err, 'Registration failed. Please try again.'));
      }
      await updateProfile(cred.user, { displayName: details.fullName.trim() }).catch(() => {});
      let verificationSent = false;
      try {
        await sendEmailVerification(cred.user);
        verificationSent = true;
      } catch {
        verificationSent = false;
      }
      return { verificationSent };
    },
    [formatAuthError, withNetworkRetry]
  );

  const loginWithGoogle = useCallback(
    async (expectedPortal?: LoginPortalType) => {
      setAuthError(null);
      portalCheckInFlightRef.current = true;
      try {
        let cred;
        try {
          cred = await signInWithPopup(auth, googleProvider);
        } catch (err) {
          throw new Error(formatAuthError(err, 'Google sign-in was cancelled or failed.'));
        }

        await verifyPortalAuthorization(cred.user, expectedPortal);
        setUser(cred.user);
        setAuthReady(true);
        await loadUserIdentity(cred.user);
      } finally {
        portalCheckInFlightRef.current = false;
      }
    },
    [formatAuthError, loadUserIdentity, verifyPortalAuthorization]
  );

  const sendResetEmail = useCallback(
    async (email: string) => {
      try {
        await withNetworkRetry(() => sendPasswordResetEmail(auth, email.trim()));
      } catch (err) {
        throw new Error(formatAuthError(err, 'Could not send password reset email.'));
      }
    },
    [formatAuthError, withNetworkRetry]
  );

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) throw new Error('No active user session.');
    try {
      await withNetworkRetry(() => sendEmailVerification(auth.currentUser!));
    } catch (err) {
      throw new Error(formatAuthError(err, 'Could not resend verification email.'));
    }
  }, [formatAuthError, withNetworkRetry]);

  const refreshVerificationStatus = useCallback(async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    const verified = auth.currentUser.emailVerified;
    setUser(auth.currentUser);
    if (verified) {
      await loadUserIdentity(auth.currentUser);
    }
    return verified;
  }, [loadUserIdentity]);

  const completeStudentProfile = useCallback(
    async (details: PendingStudentDetails) => {
      if (!auth.currentUser) throw new Error('Authentication required.');
      await createStudentDocs(auth.currentUser, details);
      await loadUserIdentity(auth.currentUser);
    },
    [createStudentDocs, loadUserIdentity]
  );

  const refreshProfile = useCallback(async () => {
    if (auth.currentUser) {
      await loadUserIdentity(auth.currentUser);
    }
  }, [loadUserIdentity]);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    const currentUser = auth.currentUser;
    if (!currentUser || !currentUser.email) {
      throw new Error('You must be signed in to change your password.');
    }
    if (!currentPassword) {
      throw new Error('Please enter your current password.');
    }
    if (newPassword.length < 6) {
      throw new Error('New password must be at least 6 characters long.');
    }
    if (currentPassword === newPassword) {
      throw new Error('New password must be different from your current password.');
    }

    try {
      const credential = EmailAuthProvider.credential(currentUser.email, currentPassword);
      await reauthenticateWithCredential(currentUser, credential);
      await updatePassword(currentUser, newPassword);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (
        code === 'auth/wrong-password' ||
        code === 'auth/invalid-credential' ||
        code === 'auth/invalid-login-credentials'
      ) {
        throw new Error('Current password is incorrect. Please try again.');
      }
      if (code === 'auth/weak-password') {
        throw new Error('New password is too weak. Please use at least 6 characters.');
      }
      if (code === 'auth/too-many-requests') {
        throw new Error('Too many failed attempts. Please wait a few minutes or use the reset email option.');
      }
      if (code === 'auth/requires-recent-login') {
        throw new Error('For security, please log out and sign in again before changing your password.');
      }
      throw new Error(err instanceof Error ? err.message : 'Unable to update password. Please try again.');
    }
  }, []);

  const setPasswordForGoogleAccount = useCallback(async (newPassword: string) => {
    const currentUser = auth.currentUser;
    if (!currentUser || !currentUser.email) {
      throw new Error('You must be signed in to set a portal password.');
    }
    if (newPassword.length < 6) {
      throw new Error('Password must be at least 6 characters long.');
    }

    const emailCred = EmailAuthProvider.credential(currentUser.email, newPassword);
    try {
      await linkWithCredential(currentUser, emailCred);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/requires-recent-login') {
        try {
          await reauthenticateWithPopup(currentUser, googleProvider);
          await linkWithCredential(currentUser, emailCred);
        } catch (reauthErr: unknown) {
          const reauthCode = (reauthErr as { code?: string })?.code || '';
          if (reauthCode === 'auth/popup-blocked') {
            throw new Error('Google verification popup was blocked. Please allow popups and try again.');
          }
          if (reauthCode === 'auth/popup-closed-by-user') {
            throw new Error('Google verification window was closed before completing. Please try again.');
          }
          throw new Error(
            reauthErr instanceof Error ? reauthErr.message : 'Could not verify your Google account to set password.'
          );
        }
      } else if (code === 'auth/provider-already-linked') {
        await currentUser.reload();
        setProviderVersion((v) => v + 1);
        throw new Error('A password is already linked to this account. You can now use Change Password.');
      } else if (code === 'auth/weak-password') {
        throw new Error('Password is too weak. Please use at least 6 characters.');
      } else if (code === 'auth/operation-not-allowed') {
        throw new Error(
          'Email/Password sign-in is disabled in Firebase Console. Please enable Authentication → Sign-in method → Email/Password in Firebase project sjnex-1a8b9.'
        );
      } else {
        throw new Error(err instanceof Error ? err.message : 'Unable to set portal password.');
      }
    }

    await currentUser.reload();
    await currentUser.getIdToken(true);
    setUser(auth.currentUser);
    setProviderVersion((v) => v + 1);
  }, []);

  const logout = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
  }, []);

  const needsEmailVerification = Boolean(user && !user.emailVerified);
  const role: UserRoleType | null = roleRecord?.role ?? null;
  // Depend on providerVersion so linking a password immediately updates UI without corrupting the Firebase User instance
  const hasPasswordProvider =
    providerVersion >= 0 &&
    Boolean(
      auth.currentUser?.providerData.some((p) => p.providerId === 'password') ??
        user?.providerData.some((p) => p.providerId === 'password')
    );

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        loadingProfile,
        profile,
        roleRecord,
        role,
        needsEmailVerification,
        needsProfileCompletion,
        authError,
        clearAuthError,
        loginWithEmail,
        registerStudent,
        loginWithGoogle,
        sendResetEmail,
        resendVerificationEmail,
        refreshVerificationStatus,
        completeStudentProfile,
        refreshProfile,
        hasPasswordProvider,
        changePassword,
        setPasswordForGoogleAccount,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
