import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signOut,
  sendPasswordResetEmail,
  updateProfile,
  EmailAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  linkWithCredential,
  updatePassword,
} from 'firebase/auth';
import { doc, getDoc, onSnapshot, updateDoc, writeBatch, serverTimestamp } from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  sendVerificationEmailWithFallback,
  sendEmailChangeVerificationWithFallback,
} from '../firebase/config';
import {
  ActivePrivilegedRoleType,
  BLUEPRINT_LIMITS,
  LEGAL_POLICY_VERSION,
  LoginPortalType,
  RoleSlotRecord,
  UserProfile,
  UserRoleRecord,
  UserRoleType,
  isActivePrivilegedRole,
  isValidCollegeEmail,
  normalizeCollegeEmail,
  roleLabel,
} from '../types/sjnex';
import {
  checkRoleSlotForUser,
  claimInitialRoleSlotAtomically,
  getDeniedRoleMessage,
} from '../services/roleRegistrationService';
import { AppRoute, getRoleDashboardRoute, getRoleLoginRoute, navigateToRoute } from '../utils/router';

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

interface PendingPrivilegedRegistration {
  role: ActivePrivilegedRoleType;
  fullName: string;
}

export type EmailVerificationSendStatus = 'sent' | 'failed' | 'unknown';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  loadingProfile: boolean;
  profile: UserProfile | null;
  roleRecord: UserRoleRecord | null;
  roleSlot: RoleSlotRecord | null;
  role: UserRoleType | null;
  emailVerified: boolean;
  needsEmailVerification: boolean;
  emailVerificationStatus: EmailVerificationSendStatus;
  emailVerificationError: string | null;
  needsProfileCompletion: boolean;
  pendingPrivilegedRole: ActivePrivilegedRoleType | null;
  authError: string | null;
  clearAuthError: () => void;
  loginWithEmail: (
    email: string,
    password: string,
    expectedPortal: LoginPortalType,
    options?: { allowInitialSetup?: boolean; fullName?: string }
  ) => Promise<void>;
  registerStudent: (
    email: string,
    password: string,
    details: PendingStudentDetails
  ) => Promise<{ verificationSent: boolean }>;
  registerPrivilegedInitialAccount: (
    role: ActivePrivilegedRoleType,
    email: string,
    password: string,
    fullName: string
  ) => Promise<{ verificationSent: boolean }>;
  loginWithGoogle: (
    expectedPortal: LoginPortalType,
    options?: { allowInitialSetup?: boolean }
  ) => Promise<void>;
  sendResetEmail: (email: string) => Promise<void>;
  resendVerificationEmail: (continueRoute?: AppRoute) => Promise<void>;
  refreshVerificationStatus: (options?: { silent?: boolean }) => Promise<boolean>;
  completeStudentProfile: (details: PendingStudentDetails) => Promise<void>;
  refreshProfile: () => Promise<void>;
  hasPasswordProvider: boolean;
  emailSyncWarning: string | null;
  clearEmailSyncWarning: () => void;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  setPasswordForGoogleAccount: (newPassword: string) => Promise<void>;
  requestEmailChange: (
    newEmail: string,
    options?: { currentPassword?: string; continueRoute?: AppRoute }
  ) => Promise<{ newEmail: string; usedGoogleReauth: boolean }>;
  syncVerifiedEmailToFirestore: () => Promise<{ synced: boolean; email: string | null }>;
  logout: (redirectTo?: AppRoute) => Promise<void>;
}

const PENDING_STUDENT_KEY = 'brightmove_pending_student_profile';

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
  const [roleSlot, setRoleSlot] = useState<RoleSlotRecord | null>(null);
  const [needsProfileCompletion, setNeedsProfileCompletion] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [emailVerificationStatus, setEmailVerificationStatus] =
    useState<EmailVerificationSendStatus>('unknown');
  const [emailVerificationError, setEmailVerificationError] = useState<string | null>(null);
  const [emailSyncWarning, setEmailSyncWarning] = useState<string | null>(null);
  const [providerVersion, setProviderVersion] = useState(0);
  const [pendingPrivilegedReg, setPendingPrivilegedReg] =
    useState<PendingPrivilegedRegistration | null>(null);

  const portalCheckInFlightRef = useRef(false);
  const pendingPrivilegedRegRef = useRef<PendingPrivilegedRegistration | null>(null);
  const verificationCheckInFlightRef = useRef(false);
  const lastSilentVerifyCheckRef = useRef(0);

  const setPendingReg = useCallback((next: PendingPrivilegedRegistration | null) => {
    pendingPrivilegedRegRef.current = next;
    setPendingPrivilegedReg(next);
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const createStudentDocs = useCallback(async (firebaseUser: User, details: PendingStudentDetails) => {
    const uid = firebaseUser.uid;
    const email = firebaseUser.email;
    if (!email) throw new Error('Verified email address is required.');

    if (!details.privacyPolicyAccepted || !details.termsAccepted) {
      throw new Error(
        'You must read and accept both the Privacy Policy and Terms & Conditions to register.'
      );
    }

    const fullName = details.fullName.trim().slice(0, BLUEPRINT_LIMITS.fullName.max);
    const collegeEmail = normalizeCollegeEmail(details.collegeEmail);
    if (!isValidCollegeEmail(collegeEmail)) {
      throw new Error(
        'Please enter a valid College Email ending in @sjcet.ac.in (e.g., 25g31a3105@sjcet.ac.in).'
      );
    }
    const rollNumber = details.rollNumber.trim().toUpperCase().slice(0, BLUEPRINT_LIMITS.rollNumber.max);
    const department = details.department.trim().slice(0, BLUEPRINT_LIMITS.department.max);
    const academicYear = details.academicYear.trim().slice(0, BLUEPRINT_LIMITS.academicYear.max);
    const section = details.section.trim().slice(0, BLUEPRINT_LIMITS.section.max);

    const existingRole = await getDoc(doc(db, 'userRoles', uid));
    const existingProfile = await getDoc(doc(db, 'users', uid));

    if (existingRole.exists() && existingRole.data().role !== 'student') {
      throw new Error(
        `This account is registered as ${roleLabel(existingRole.data().role as UserRoleType)} and cannot be registered as a student.`
      );
    }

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
    async (firebaseUser: User): Promise<UserRoleType | null> => {
      setLoadingProfile(true);
      setAuthError(null);
      try {
        if (!firebaseUser.emailVerified) {
          setProfile(null);
          setRoleRecord(null);
          setRoleSlot(null);
          setNeedsProfileCompletion(false);
          return null;
        }

        const roleRef = doc(db, 'userRoles', firebaseUser.uid);
        const profileRef = doc(db, 'users', firebaseUser.uid);

        const [roleSnap, profileSnap] = await Promise.all([
          getDoc(roleRef).catch((err) =>
            handleFirestoreError(err, OperationType.GET, `userRoles/${firebaseUser.uid}`)
          ),
          getDoc(profileRef).catch((err) =>
            handleFirestoreError(err, OperationType.GET, `users/${firebaseUser.uid}`)
          ),
        ]);

        const pendingPriv = pendingPrivilegedRegRef.current;
        if (!roleSnap.exists() && pendingPriv) {
          try {
            const claimedSlot = await claimInitialRoleSlotAtomically(
              pendingPriv.role,
              firebaseUser,
              { fullName: pendingPriv.fullName }
            );
            setPendingReg(null);
            const [freshRole, freshProfile] = await Promise.all([
              getDoc(roleRef),
              getDoc(profileRef),
            ]);
            setRoleRecord(freshRole.exists() ? (freshRole.data() as UserRoleRecord) : null);
            setProfile(freshProfile.exists() ? (freshProfile.data() as UserProfile) : null);
            setRoleSlot(claimedSlot);
            setNeedsProfileCompletion(false);
            return pendingPriv.role;
          } catch (claimErr) {
            setPendingReg(null);
            await signOut(auth);
            setRoleRecord(null);
            setProfile(null);
            setRoleSlot(null);
            setNeedsProfileCompletion(false);
            setAuthError(
              claimErr instanceof Error
                ? claimErr.message
                : getDeniedRoleMessage(pendingPriv.role)
            );
            return null;
          }
        }

        if (!roleSnap.exists()) {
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
            const [freshRole, freshProfile] = await Promise.all([
              getDoc(roleRef),
              getDoc(profileRef),
            ]);
            setRoleRecord(freshRole.exists() ? (freshRole.data() as UserRoleRecord) : null);
            setProfile(freshProfile.exists() ? (freshProfile.data() as UserProfile) : null);
            setRoleSlot(null);
            setNeedsProfileCompletion(false);
            return 'student';
          }

          setRoleRecord(null);
          setProfile(null);
          setRoleSlot(null);
          setNeedsProfileCompletion(true);
          return null;
        }

        const loadedRole = roleSnap.data() as UserRoleRecord;
        if (!loadedRole.isActive) {
          setAuthError(
            'Your BrightMove account has been deactivated by Management. Please contact the college office.'
          );
          setRoleRecord(null);
          setProfile(null);
          setRoleSlot(null);
          setNeedsProfileCompletion(false);
          return null;
        }

        let finalRole = loadedRole;
        let finalSlot: RoleSlotRecord | null = null;

        if (isActivePrivilegedRole(loadedRole.role)) {
          const slotCheck = await checkRoleSlotForUser(loadedRole.role, firebaseUser.uid);
          if (slotCheck.status === 'owned') {
            finalSlot = slotCheck.slot;
          } else if (slotCheck.status === 'vacant') {
            try {
              const boundSlot = await claimInitialRoleSlotAtomically(
                loadedRole.role,
                firebaseUser,
                { fullName: loadedRole.displayName }
              );
              finalSlot = boundSlot;
            } catch (bindErr) {
              await signOut(auth);
              setRoleRecord(null);
              setProfile(null);
              setRoleSlot(null);
              setAuthError(
                bindErr instanceof Error ? bindErr.message : getDeniedRoleMessage(loadedRole.role)
              );
              return null;
            }
          } else {
            await signOut(auth);
            setRoleRecord(null);
            setProfile(null);
            setRoleSlot(null);
            setNeedsProfileCompletion(false);
            setAuthError(getDeniedRoleMessage(loadedRole.role));
            return null;
          }
        }

        const hasProfileDoc = profileSnap.exists();
        let finalProfile: UserProfile = hasProfileDoc
          ? {
              ...(profileSnap.data() as UserProfile),
              collegeEmail: (profileSnap.data() as UserProfile).collegeEmail || '',
            }
          : {
              uid: firebaseUser.uid,
              fullName: loadedRole.displayName || firebaseUser.displayName || 'BrightMove User',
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
            };

        // Synchronize verified Firebase Auth email to permitted Firestore records
        // without changing UID, role, permissions, complaints, or history.
        const verifiedAuthEmail = firebaseUser.email?.trim() || '';
        const authEmailLower = verifiedAuthEmail.toLowerCase();
        if (firebaseUser.emailVerified && verifiedAuthEmail) {
          const needsRoleSync = (finalRole.email || '').trim().toLowerCase() !== authEmailLower;
          const needsProfileSync =
            hasProfileDoc && (finalProfile.email || '').trim().toLowerCase() !== authEmailLower;
          const needsSlotSync = Boolean(
            finalSlot &&
              finalSlot.activeUid === firebaseUser.uid &&
              (finalSlot.activeEmail || '').trim().toLowerCase() !== authEmailLower
          );

          if (needsRoleSync || needsProfileSync || needsSlotSync) {
            try {
              const batch = writeBatch(db);
              if (needsProfileSync) {
                batch.update(profileRef, {
                  email: verifiedAuthEmail,
                  updatedAt: serverTimestamp(),
                });
              }
              if (needsRoleSync) {
                batch.update(roleRef, {
                  email: verifiedAuthEmail,
                  updatedAt: serverTimestamp(),
                });
              }
              if (needsSlotSync && finalSlot) {
                batch.update(doc(db, 'roleSlots', finalSlot.role), {
                  activeEmail: verifiedAuthEmail,
                  updatedAt: serverTimestamp(),
                });
              }
              await batch.commit();
              if (needsProfileSync) {
                finalProfile = { ...finalProfile, email: verifiedAuthEmail };
              }
              if (needsRoleSync) {
                finalRole = { ...finalRole, email: verifiedAuthEmail };
              }
              if (needsSlotSync && finalSlot) {
                finalSlot = { ...finalSlot, activeEmail: verifiedAuthEmail };
              }
              setEmailSyncWarning(null);
            } catch {
              setEmailSyncWarning(
                'Your sign-in email was verified, but synchronizing it to your BrightMove profile record failed. Please retry from Change Email Address in your account settings.'
              );
            }
          } else {
            setEmailSyncWarning(null);
          }
        }

        setRoleSlot(finalSlot);
        setRoleRecord(finalRole);
        setProfile(finalProfile);
        if (hasProfileDoc) {
          setNeedsProfileCompletion(
            finalRole.role === 'student' &&
              (!isValidCollegeEmail(finalProfile.collegeEmail) ||
                finalProfile.privacyPolicyAccepted !== true ||
                finalProfile.termsAccepted !== true)
          );
        } else {
          setNeedsProfileCompletion(loadedRole.role === 'student');
        }
        return loadedRole.role;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to load account profile.';
        setAuthError(msg);
        return null;
      } finally {
        setLoadingProfile(false);
      }
    },
    [createStudentDocs, setPendingReg]
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (portalCheckInFlightRef.current) {
        return;
      }
      setUser(firebaseUser);
      setEmailVerified(Boolean(firebaseUser?.emailVerified));
      setAuthReady(true);
      if (firebaseUser) {
        if (firebaseUser.emailVerified) {
          setEmailVerificationStatus('unknown');
          setEmailVerificationError(null);
        }
        await loadUserIdentity(firebaseUser);
      } else {
        setProfile(null);
        setRoleRecord(null);
        setRoleSlot(null);
        setNeedsProfileCompletion(false);
        setEmailVerificationStatus('unknown');
        setEmailVerificationError(null);
        setLoadingProfile(false);
      }
    });
    return unsubscribe;
  }, [loadUserIdentity]);

  useEffect(() => {
    const uid = user?.uid;
    const currentRole = roleRecord?.role;
    if (!uid || !currentRole || !emailVerified) return;

    const unsubRole = onSnapshot(
      doc(db, 'userRoles', uid),
      (snap) => {
        if (!snap.exists()) return;
        const fresh = snap.data() as UserRoleRecord;
        if (!fresh.isActive || fresh.role !== currentRole) {
          void signOut(auth).then(() => {
            setAuthError('Your role access was revoked or updated. Please sign in again.');
            navigateToRoute(getRoleLoginRoute(currentRole), { replace: true });
          });
        }
      },
      () => {
        // Permission denied means access revoked
      }
    );

    let unsubSlot: (() => void) | null = null;
    if (isActivePrivilegedRole(currentRole)) {
      unsubSlot = onSnapshot(
        doc(db, 'roleSlots', currentRole),
        (snap) => {
          if (snap.exists()) {
            const slot = snap.data() as RoleSlotRecord;
            if (slot.activeUid !== uid) {
              void signOut(auth).then(() => {
                setAuthError(getDeniedRoleMessage(currentRole));
                navigateToRoute(getRoleLoginRoute(currentRole), { replace: true });
              });
            } else {
              setRoleSlot(slot);
            }
          }
        },
        () => {
          void signOut(auth).then(() => {
            setAuthError(getDeniedRoleMessage(currentRole));
            navigateToRoute(getRoleLoginRoute(currentRole), { replace: true });
          });
        }
      );
    }

    return () => {
      unsubRole();
      if (unsubSlot) unsubSlot();
    };
  }, [user?.uid, emailVerified, roleRecord?.role]);

  useEffect(() => {
    if (!user) return;
    const currentRole = roleRecord?.role ?? null;

    const verifyActiveSession = async () => {
      if (portalCheckInFlightRef.current) return;
      if (document.visibilityState === 'hidden') return;
      await auth.authStateReady();
      if (!auth.currentUser) {
        setUser(null);
        setProfile(null);
        setRoleRecord(null);
        setRoleSlot(null);
        setNeedsProfileCompletion(false);
        setAuthError(
          'Your login session expired or was signed out in another tab. Please sign in again.'
        );
        if (currentRole) {
          navigateToRoute(getRoleLoginRoute(currentRole), { replace: true });
        }
      }
    };

    const handleVisibilityOrFocus = () => {
      void verifyActiveSession();
    };

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, [user, roleRecord?.role]);

  const formatAuthError = useCallback((err: unknown, fallback: string): string => {
    const code = (err as { code?: string })?.code || '';
    const msg = err instanceof Error ? err.message : '';
    if (code === 'auth/network-request-failed' || msg.includes('auth/network-request-failed')) {
      return 'Network connection failed. Please check your internet connection (or disable VPN/Ad-blocker) and try again.';
    }
    if (code === 'auth/account-exists-with-different-credential') {
      return 'An account with this email already exists using a different sign-in method. Please sign in with your Email & Password first (or use Forgot Password), then link your Google account from account settings.';
    }
    if (code === 'auth/invalid-email') {
      return 'Please enter a valid email address.';
    }
    if (code === 'auth/user-disabled') {
      return 'This account has been disabled. Please contact the St. Johns College of Engineering & Technology (Autonomous) office for assistance.';
    }
    if (code === 'auth/weak-password') {
      return 'Password is too weak. Please choose a password with at least 6 characters.';
    }
    if (
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-not-found' ||
      code === 'auth/invalid-login-credentials'
    ) {
      return 'Invalid email or password. If you have not created an account yet, use Registration below (or click "Continue with Google" if you previously signed in with Google).';
    }
    if (code === 'auth/email-already-in-use') {
      return 'An account with this email already exists. Please switch to Sign In, use "Forgot Password?", or click "Continue with Google".';
    }
    if (code === 'auth/operation-not-allowed') {
      return 'Email/Password sign-in is currently disabled for this portal. Please enable Email/Password under Firebase Console → Authentication → Sign-in method, or use "Continue with Google".';
    }
    if (code === 'auth/popup-blocked') {
      return 'Google Sign-In popup was blocked by your browser. Please allow popups for this site and try again.';
    }
    if (code === 'auth/popup-closed-by-user') {
      return 'Google Sign-In window was closed before completing sign-in. Please try again.';
    }
    if (code === 'auth/too-many-requests') {
      return 'Too many requests in a short time. Please wait a couple of minutes before trying again.';
    }
    if (code === 'auth/unauthorized-domain') {
      return 'This site domain is not yet listed under Firebase Console → Authentication → Settings → Authorized domains.';
    }
    if (
      code === 'auth/internal-error' ||
      msg.includes('auth/internal-error') ||
      msg.includes('DB_TIMEOUT')
    ) {
      return 'The authentication service timed out briefly. Please wait a few seconds and try again.';
    }
    return msg || fallback;
  }, []);

  const withNetworkRetry = useCallback(async <T,>(fn: () => Promise<T>): Promise<T> => {
    try {
      return await fn();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      const msg = err instanceof Error ? err.message : '';
      const isTransient =
        code === 'auth/network-request-failed' ||
        msg.includes('auth/network-request-failed') ||
        code === 'auth/internal-error' ||
        msg.includes('auth/internal-error') ||
        msg.includes('DB_TIMEOUT');
      if (isTransient) {
        await new Promise((resolve) => setTimeout(resolve, 1200));
        return await fn();
      }
      throw err;
    }
  }, []);

  const verifyAndAuthorizePortal = useCallback(
    async (
      firebaseUser: User,
      expectedPortal: LoginPortalType,
      options?: { allowInitialSetup?: boolean; fullName?: string }
    ): Promise<void> => {
      if (!firebaseUser.emailVerified) {
        if (isActivePrivilegedRole(expectedPortal) && options?.allowInitialSetup) {
          setPendingReg({
            role: expectedPortal,
            fullName: options.fullName || firebaseUser.displayName || roleLabel(expectedPortal),
          });
        }
        return;
      }

      const roleSnap = await getDoc(doc(db, 'userRoles', firebaseUser.uid));
      const existingRoleDoc = roleSnap.exists() ? (roleSnap.data() as UserRoleRecord) : null;

      if (existingRoleDoc && !existingRoleDoc.isActive) {
        await signOut(auth);
        throw new Error(
          'Your BrightMove account has been deactivated by Management. Please contact the college office.'
        );
      }

      if (expectedPortal === 'student') {
        if (existingRoleDoc && existingRoleDoc.role !== 'student') {
          await signOut(auth);
          throw new Error(
            `This account is registered as ${roleLabel(existingRoleDoc.role)}. Please use the dedicated ${roleLabel(existingRoleDoc.role)} Login page (${getRoleLoginRoute(existingRoleDoc.role)}).`
          );
        }
        return;
      }

      if (existingRoleDoc && existingRoleDoc.role !== expectedPortal) {
        await signOut(auth);
        throw new Error(getDeniedRoleMessage(expectedPortal));
      }

      const slotCheck = await checkRoleSlotForUser(expectedPortal, firebaseUser.uid);

      if (slotCheck.status === 'owned') {
        if (!existingRoleDoc || existingRoleDoc.role !== expectedPortal || !existingRoleDoc.isActive) {
          await signOut(auth);
          throw new Error(getDeniedRoleMessage(expectedPortal));
        }
        return;
      }

      if (slotCheck.status === 'occupied_by_other') {
        await signOut(auth);
        throw new Error(getDeniedRoleMessage(expectedPortal));
      }

      if (!existingRoleDoc && !options?.allowInitialSetup) {
        await signOut(auth);
        if (expectedPortal === 'management') {
          throw new Error(
            'Management is not initialized yet. Use "Secure Initial Management Setup" below to register the first authorized Management account.'
          );
        }
        throw new Error(
          `The ${roleLabel(expectedPortal)} slot is not registered to this account. Authorized first-time officers must use "Activate Vacant Slot" below.`
        );
      }

      try {
        await claimInitialRoleSlotAtomically(expectedPortal, firebaseUser, {
          fullName:
            options?.fullName ||
            existingRoleDoc?.displayName ||
            firebaseUser.displayName ||
            undefined,
        });
      } catch (err) {
        await signOut(auth);
        throw new Error(
          err instanceof Error ? err.message : getDeniedRoleMessage(expectedPortal)
        );
      }
    },
    [setPendingReg]
  );

  const loginWithEmail = useCallback(
    async (
      email: string,
      password: string,
      expectedPortal: LoginPortalType,
      options?: { allowInitialSetup?: boolean; fullName?: string }
    ) => {
      setAuthError(null);
      portalCheckInFlightRef.current = true;
      try {
        let cred;
        try {
          cred = await withNetworkRetry(() =>
            signInWithEmailAndPassword(auth, email.trim(), password)
          );
        } catch (err) {
          throw new Error(
            formatAuthError(err, 'Unable to sign in. Please check your credentials.')
          );
        }

        await verifyAndAuthorizePortal(cred.user, expectedPortal, options);
        setUser(cred.user);
        setEmailVerified(Boolean(cred.user.emailVerified));
        if (!cred.user.emailVerified) {
          setEmailVerificationStatus('unknown');
          setEmailVerificationError(null);
        }
        setAuthReady(true);
        const resolvedRole = await loadUserIdentity(cred.user);
        if (resolvedRole) {
          navigateToRoute(getRoleDashboardRoute(resolvedRole), { replace: true });
        }
      } finally {
        portalCheckInFlightRef.current = false;
      }
    },
    [formatAuthError, loadUserIdentity, verifyAndAuthorizePortal, withNetworkRetry]
  );

  const registerStudent = useCallback(
    async (email: string, password: string, details: PendingStudentDetails) => {
      setAuthError(null);
      setPendingReg(null);
      try {
        sessionStorage.setItem(PENDING_STUDENT_KEY, JSON.stringify(details));
      } catch {
        // Ignore storage error
      }
      let cred;
      try {
        cred = await withNetworkRetry(() =>
          createUserWithEmailAndPassword(auth, email.trim(), password)
        );
      } catch (err) {
        throw new Error(formatAuthError(err, 'Registration failed. Please try again.'));
      }
      await updateProfile(cred.user, { displayName: details.fullName.trim() }).catch(() => {});
      let verificationSent = false;
      try {
        await sendVerificationEmailWithFallback(cred.user, getRoleLoginRoute('student'));
        verificationSent = true;
        setEmailVerificationStatus('sent');
        setEmailVerificationError(null);
      } catch (err) {
        verificationSent = false;
        setEmailVerificationStatus('failed');
        setEmailVerificationError(
          formatAuthError(
            err,
            'We could not send the verification email right now. Please tap "Resend Verification Email" below.'
          )
        );
      }
      setUser(cred.user);
      setEmailVerified(Boolean(cred.user.emailVerified));
      setAuthReady(true);
      return { verificationSent };
    },
    [formatAuthError, setPendingReg, withNetworkRetry]
  );

  const registerPrivilegedInitialAccount = useCallback(
    async (role: ActivePrivilegedRoleType, email: string, password: string, fullName: string) => {
      setAuthError(null);
      const cleanName = fullName.trim().slice(0, BLUEPRINT_LIMITS.fullName.max);
      if (cleanName.length < 2) {
        throw new Error('Please enter your full name (at least 2 characters).');
      }
      if (password.length < 6) {
        throw new Error('Password must be at least 6 characters.');
      }

      portalCheckInFlightRef.current = true;
      try {
        let cred;
        try {
          cred = await withNetworkRetry(() =>
            createUserWithEmailAndPassword(auth, email.trim(), password)
          );
        } catch (err) {
          throw new Error(formatAuthError(err, 'Unable to register account.'));
        }

        await updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
        setPendingReg({ role, fullName: cleanName });

        let verificationSent = false;
        try {
          await sendVerificationEmailWithFallback(cred.user, getRoleLoginRoute(role));
          verificationSent = true;
          setEmailVerificationStatus('sent');
          setEmailVerificationError(null);
        } catch (err) {
          verificationSent = false;
          setEmailVerificationStatus('failed');
          setEmailVerificationError(
            formatAuthError(
              err,
              'We could not send the verification email right now. Please tap "Resend Verification Email" below.'
            )
          );
        }

        setUser(cred.user);
        setEmailVerified(Boolean(cred.user.emailVerified));
        setAuthReady(true);
        setProfile(null);
        setRoleRecord(null);
        setRoleSlot(null);
        setNeedsProfileCompletion(false);
        return { verificationSent };
      } finally {
        portalCheckInFlightRef.current = false;
      }
    },
    [formatAuthError, setPendingReg, withNetworkRetry]
  );

  const loginWithGoogle = useCallback(
    async (expectedPortal: LoginPortalType, options?: { allowInitialSetup?: boolean }) => {
      setAuthError(null);
      portalCheckInFlightRef.current = true;
      try {
        let cred;
        try {
          cred = await signInWithPopup(auth, googleProvider);
        } catch (err) {
          throw new Error(formatAuthError(err, 'Google sign-in was cancelled or failed.'));
        }

        await verifyAndAuthorizePortal(cred.user, expectedPortal, options);
        setUser(cred.user);
        setEmailVerified(Boolean(cred.user.emailVerified));
        if (cred.user.emailVerified) {
          setEmailVerificationStatus('unknown');
          setEmailVerificationError(null);
        }
        setAuthReady(true);
        const resolvedRole = await loadUserIdentity(cred.user);
        if (resolvedRole) {
          navigateToRoute(getRoleDashboardRoute(resolvedRole), { replace: true });
        }
      } finally {
        portalCheckInFlightRef.current = false;
      }
    },
    [formatAuthError, loadUserIdentity, verifyAndAuthorizePortal]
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

  const resendVerificationEmail = useCallback(
    async (continueRoute?: AppRoute) => {
      if (!auth.currentUser) throw new Error('No active user session. Please sign in again.');
      try {
        await withNetworkRetry(() =>
          sendVerificationEmailWithFallback(auth.currentUser!, continueRoute)
        );
        setEmailVerificationStatus('sent');
        setEmailVerificationError(null);
      } catch (err) {
        const message = formatAuthError(
          err,
          'Could not resend verification email right now. Please wait a moment and try again.'
        );
        setEmailVerificationStatus('failed');
        setEmailVerificationError(message);
        throw new Error(message);
      }
    },
    [formatAuthError, withNetworkRetry]
  );

  const refreshVerificationStatus = useCallback(
    async (options?: { silent?: boolean }): Promise<boolean> => {
      if (!auth.currentUser) return false;
      if (verificationCheckInFlightRef.current) return Boolean(auth.currentUser.emailVerified);
      verificationCheckInFlightRef.current = true;
      try {
        await auth.currentUser.reload();
        const verified = Boolean(auth.currentUser.emailVerified);
        if (verified) {
          await auth.currentUser.getIdToken(true);
        }
        setUser(auth.currentUser);
        setEmailVerified(verified);
        setProviderVersion((v) => v + 1);
        if (verified) {
          setEmailVerificationStatus('unknown');
          setEmailVerificationError(null);
          const resolvedRole = await loadUserIdentity(auth.currentUser);
          if (resolvedRole) {
            navigateToRoute(getRoleDashboardRoute(resolvedRole), { replace: true });
          }
        }
        return verified;
      } catch (err) {
        if (options?.silent) {
          return false;
        }
        throw new Error(
          formatAuthError(err, 'Unable to check email verification status. Please try again.')
        );
      } finally {
        verificationCheckInFlightRef.current = false;
      }
    },
    [formatAuthError, loadUserIdentity]
  );

  // Automatically re-check verification when returning from the email inbox tab
  useEffect(() => {
    if (!user || emailVerified) return;

    const handleReturnToTab = () => {
      if (document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now - lastSilentVerifyCheckRef.current < 4000) return;
      lastSilentVerifyCheckRef.current = now;
      void refreshVerificationStatus({ silent: true });
    };

    document.addEventListener('visibilitychange', handleReturnToTab);
    window.addEventListener('focus', handleReturnToTab);
    return () => {
      document.removeEventListener('visibilitychange', handleReturnToTab);
      window.removeEventListener('focus', handleReturnToTab);
    };
  }, [user, emailVerified, refreshVerificationStatus]);

  const completeStudentProfile = useCallback(
    async (details: PendingStudentDetails) => {
      await auth.authStateReady();
      if (!auth.currentUser) {
        throw new Error('Your login session expired. Please sign in again.');
      }
      await createStudentDocs(auth.currentUser, details);
      const resolvedRole = await loadUserIdentity(auth.currentUser);
      if (resolvedRole) {
        navigateToRoute(getRoleDashboardRoute(resolvedRole), { replace: true });
      }
    },
    [createStudentDocs, loadUserIdentity]
  );

  const refreshProfile = useCallback(async () => {
    await auth.authStateReady();
    if (auth.currentUser) {
      await loadUserIdentity(auth.currentUser);
    }
  }, [loadUserIdentity]);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    await auth.authStateReady();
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
        throw new Error('Too many failed attempts. Please wait a few minutes or reset your password.');
      }
      if (code === 'auth/requires-recent-login') {
        throw new Error('For security, please log out and sign in again before changing your password.');
      }
      throw new Error(
        err instanceof Error ? err.message : 'Unable to update password. Please try again.'
      );
    }
  }, []);

  const setPasswordForGoogleAccount = useCallback(async (newPassword: string) => {
    await auth.authStateReady();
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
            reauthErr instanceof Error
              ? reauthErr.message
              : 'Could not verify your Google account to set password.'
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
          'Email/Password sign-in is disabled in Firebase Console. Please enable Authentication → Sign-in method → Email/Password in project sjnex-1a8b9.'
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

  const requestEmailChange = useCallback(
    async (
      newEmail: string,
      options?: { currentPassword?: string; continueRoute?: AppRoute }
    ): Promise<{ newEmail: string; usedGoogleReauth: boolean }> => {
      await auth.authStateReady();
      const currentUser = auth.currentUser;
      if (!currentUser || !currentUser.email) {
        throw new Error('You must be signed in to change your email address.');
      }
      if (!currentUser.emailVerified) {
        throw new Error('Please verify your current email address before requesting an email change.');
      }

      const cleanNewEmail = newEmail.trim().toLowerCase();
      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (
        !cleanNewEmail ||
        cleanNewEmail.length < BLUEPRINT_LIMITS.email.min ||
        cleanNewEmail.length > BLUEPRINT_LIMITS.email.max ||
        !emailPattern.test(cleanNewEmail)
      ) {
        throw new Error('Please enter a valid new email address.');
      }
      if (cleanNewEmail === currentUser.email.trim().toLowerCase()) {
        throw new Error('The new email address must be different from your current email address.');
      }

      const hasPassword = currentUser.providerData.some((p) => p.providerId === 'password');

      try {
        if (hasPassword) {
          const currentPassword = options?.currentPassword || '';
          if (!currentPassword) {
            throw new Error('Please enter your current password to verify your identity.');
          }
          const credential = EmailAuthProvider.credential(currentUser.email, currentPassword);
          await reauthenticateWithCredential(currentUser, credential);
        } else {
          const reauthCred = await reauthenticateWithPopup(currentUser, googleProvider);
          if (reauthCred.user.uid !== currentUser.uid) {
            throw new Error('Google verification must use your currently signed-in account.');
          }
        }

        await sendEmailChangeVerificationWithFallback(
          currentUser,
          cleanNewEmail,
          options?.continueRoute
        );

        return { newEmail: cleanNewEmail, usedGoogleReauth: !hasPassword };
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code || '';
        if (
          code === 'auth/wrong-password' ||
          code === 'auth/invalid-credential' ||
          code === 'auth/invalid-login-credentials'
        ) {
          throw new Error('Current password is incorrect. Please try again.');
        }
        if (code === 'auth/email-already-in-use') {
          throw new Error(
            'This email address is already registered to another account. Please use a different email address.'
          );
        }
        if (code === 'auth/invalid-email' || code === 'auth/invalid-new-email') {
          throw new Error('Please enter a valid email address.');
        }
        if (code === 'auth/requires-recent-login') {
          throw new Error(
            'For security, please sign out and sign in again before changing your email address.'
          );
        }
        if (code === 'auth/too-many-requests') {
          throw new Error(
            'Too many attempts. Please wait a few minutes before requesting another email change.'
          );
        }
        if (code === 'auth/network-request-failed') {
          throw new Error(
            'Network error while contacting authentication servers. Please check your connection and try again.'
          );
        }
        if (code === 'auth/expired-action-code' || code === 'auth/invalid-action-code') {
          throw new Error(
            'The verification link has expired or is no longer valid. Please request a new email change.'
          );
        }
        if (code === 'auth/operation-not-allowed') {
          throw new Error(
            'Email address change is currently unavailable. Please verify Email/Password authentication settings in Firebase Console.'
          );
        }
        if (code === 'auth/popup-blocked') {
          throw new Error(
            'Google verification popup was blocked. Please allow popups in your browser and try again.'
          );
        }
        if (code === 'auth/popup-closed-by-user') {
          throw new Error('Google verification window was closed before completing. Please try again.');
        }
        if (code === 'auth/user-mismatch') {
          throw new Error(
            'Please verify using the exact Google account currently signed in to BrightMove.'
          );
        }
        throw new Error(
          err instanceof Error
            ? err.message
            : 'Unable to request email address change. Please try again.'
        );
      }
    },
    []
  );

  const syncVerifiedEmailToFirestore = useCallback(async (): Promise<{
    synced: boolean;
    email: string | null;
  }> => {
    await auth.authStateReady();
    const currentUser = auth.currentUser;
    if (!currentUser) {
      throw new Error('Your session expired. Please sign in again with your verified email address.');
    }

    try {
      await currentUser.reload();
      await currentUser.getIdToken(true);
    } catch {
      throw new Error(
        'Your email may have changed already. Please sign out and sign back in using your new verified email address.'
      );
    }

    const refreshedEmail = currentUser.email?.trim() || null;
    if (!currentUser.emailVerified || !refreshedEmail) {
      setEmailVerified(Boolean(currentUser.emailVerified));
      return { synced: false, email: refreshedEmail };
    }

    setUser(currentUser);
    setEmailVerified(true);
    setProviderVersion((v) => v + 1);
    const resolved = await loadUserIdentity(currentUser);
    return { synced: Boolean(resolved), email: refreshedEmail };
  }, [loadUserIdentity]);

  const clearEmailSyncWarning = useCallback(() => setEmailSyncWarning(null), []);

  const logout = useCallback(
    async (redirectTo?: AppRoute) => {
      const lastRole = roleRecord?.role ?? pendingPrivilegedRegRef.current?.role ?? null;
      setAuthError(null);
      setPendingReg(null);
      setProfile(null);
      setRoleRecord(null);
      setRoleSlot(null);
      setNeedsProfileCompletion(false);
      setEmailVerified(false);
      setEmailVerificationStatus('unknown');
      setEmailVerificationError(null);
      setEmailSyncWarning(null);
      await signOut(auth);
      if (redirectTo) {
        navigateToRoute(redirectTo, { replace: true });
      } else if (lastRole) {
        navigateToRoute(getRoleLoginRoute(lastRole), { replace: true });
      } else {
        navigateToRoute('/', { replace: true });
      }
    },
    [roleRecord?.role, setPendingReg]
  );

  const needsEmailVerification = Boolean(user && !emailVerified);
  const role: UserRoleType | null = roleRecord?.role ?? null;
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
        roleSlot,
        role,
        emailVerified,
        needsEmailVerification,
        emailVerificationStatus,
        emailVerificationError,
        needsProfileCompletion,
        pendingPrivilegedRole: pendingPrivilegedReg?.role ?? null,
        authError,
        clearAuthError,
        loginWithEmail,
        registerStudent,
        registerPrivilegedInitialAccount,
        loginWithGoogle,
        sendResetEmail,
        resendVerificationEmail,
        refreshVerificationStatus,
        completeStudentProfile,
        refreshProfile,
        hasPasswordProvider,
        emailSyncWarning,
        clearEmailSyncWarning,
        changePassword,
        setPasswordForGoogleAccount,
        requestEmailChange,
        syncVerifiedEmailToFirestore,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
