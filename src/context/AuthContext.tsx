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
import { doc, getDoc, onSnapshot, updateDoc, writeBatch, serverTimestamp } from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase/config';
import {
  BLUEPRINT_LIMITS,
  LEGAL_POLICY_VERSION,
  LoginPortalType,
  PrivilegedRoleType,
  RoleSlotRecord,
  UserProfile,
  UserRoleRecord,
  UserRoleType,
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
  role: PrivilegedRoleType;
  fullName: string;
}

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  loadingProfile: boolean;
  profile: UserProfile | null;
  roleRecord: UserRoleRecord | null;
  roleSlot: RoleSlotRecord | null;
  role: UserRoleType | null;
  needsEmailVerification: boolean;
  needsProfileCompletion: boolean;
  pendingPrivilegedRole: PrivilegedRoleType | null;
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
    role: PrivilegedRoleType,
    email: string,
    password: string,
    fullName: string
  ) => Promise<{ verificationSent: boolean }>;
  loginWithGoogle: (
    expectedPortal: LoginPortalType,
    options?: { allowInitialSetup?: boolean }
  ) => Promise<void>;
  sendResetEmail: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshVerificationStatus: () => Promise<boolean>;
  completeStudentProfile: (details: PendingStudentDetails) => Promise<void>;
  refreshProfile: () => Promise<void>;
  hasPasswordProvider: boolean;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  setPasswordForGoogleAccount: (newPassword: string) => Promise<void>;
  logout: (redirectTo?: AppRoute) => Promise<void>;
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

function isPrivilegedRole(role: UserRoleType): role is PrivilegedRoleType {
  return role === 'admin1' || role === 'admin2' || role === 'management';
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
  const [providerVersion, setProviderVersion] = useState(0);
  const [pendingPrivilegedReg, setPendingPrivilegedReg] =
    useState<PendingPrivilegedRegistration | null>(null);

  const portalCheckInFlightRef = useRef(false);
  const pendingPrivilegedRegRef = useRef<PendingPrivilegedRegistration | null>(null);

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

  /**
   * Loads authoritative role & profile exclusively from Firestore (never localStorage/frontend state).
   * For privileged roles (admin1, admin2, management), verifies BOTH userRoles/{uid} AND /roleSlots/{role}.
   */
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

        // If a first-time Email/Password privileged registration just completed email verification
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

          // Verified user without student profile yet (e.g., first-time Student Google Sign-In)
          setRoleRecord(null);
          setProfile(null);
          setRoleSlot(null);
          setNeedsProfileCompletion(true);
          return null;
        }

        const loadedRole = roleSnap.data() as UserRoleRecord;
        if (!loadedRole.isActive) {
          setAuthError(
            'Your SJNEX account has been deactivated by Management. Please contact the college office.'
          );
          setRoleRecord(null);
          setProfile(null);
          setRoleSlot(null);
          setNeedsProfileCompletion(false);
          return null;
        }

        // Strict singleton /roleSlots/{role} check for all privileged roles
        if (isPrivilegedRole(loadedRole.role)) {
          const slotCheck = await checkRoleSlotForUser(loadedRole.role, firebaseUser.uid);
          if (slotCheck.status === 'owned') {
            setRoleSlot(slotCheck.slot);
          } else if (slotCheck.status === 'vacant') {
            // Seamless one-time atomic migration for an existing verified legacy role holder
            try {
              const boundSlot = await claimInitialRoleSlotAtomically(
                loadedRole.role,
                firebaseUser,
                { fullName: loadedRole.displayName }
              );
              setRoleSlot(boundSlot);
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
            // Another UID owns the authoritative singleton slot — reject immediately!
            await signOut(auth);
            setRoleRecord(null);
            setProfile(null);
            setRoleSlot(null);
            setNeedsProfileCompletion(false);
            setAuthError(getDeniedRoleMessage(loadedRole.role));
            return null;
          }
        } else {
          setRoleSlot(null);
        }

        setRoleRecord(loadedRole);
        if (profileSnap.exists()) {
          const loadedProfile = profileSnap.data() as UserProfile;
          const normalizedProfile: UserProfile = {
            ...loadedProfile,
            collegeEmail: loadedProfile.collegeEmail || '',
          };
          setProfile(normalizedProfile);
          setNeedsProfileCompletion(
            loadedRole.role === 'student' &&
              (!isValidCollegeEmail(normalizedProfile.collegeEmail) ||
                normalizedProfile.privacyPolicyAccepted !== true ||
                normalizedProfile.termsAccepted !== true)
          );
        } else {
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

  // Firebase Auth state listener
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
        setRoleSlot(null);
        setNeedsProfileCompletion(false);
        setLoadingProfile(false);
      }
    });
    return unsubscribe;
  }, [loadUserIdentity]);

  // Real-time session revocation watcher:
  // If userRoles/{uid} is deactivated OR /roleSlots/{role} is transferred away, revoke immediately.
  useEffect(() => {
    const uid = user?.uid;
    const currentRole = roleRecord?.role;
    if (!uid || !currentRole || !user?.emailVerified) return;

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
    if (isPrivilegedRole(currentRole)) {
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
          // If Firestore denies reading our own slot, another UID took ownership -> sign out immediately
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
  }, [user?.uid, user?.emailVerified, roleRecord?.role]);

  // Mobile/iframe session sync watcher:
  // If another tab/portal signed out or the mobile browser cleared the auth session while paused,
  // immediately clear stale React dashboard state and redirect to the role's login page.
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
      return 'Network connection to Firebase failed. Please check your internet (or disable VPN/Ad-blocker) and try again.';
    }
    if (
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-not-found' ||
      code === 'auth/invalid-login-credentials'
    ) {
      return 'Invalid email or password. If you have not created an account for this email yet, use First-Time Registration below (or click "Sign In with Google" if you previously signed in with Google).';
    }
    if (code === 'auth/email-already-in-use') {
      return 'An account with this email already exists in Firebase. Please switch to Sign In (or click "Sign In with Google" / "Forgot Password").';
    }
    if (code === 'auth/operation-not-allowed') {
      return 'Email/Password sign-in is currently disabled in Firebase Console. Enable Authentication → Sign-in method → Email/Password in project sjnex-1a8b9, or use "Sign In with Google".';
    }
    if (code === 'auth/popup-blocked') {
      return 'Google Sign-In popup was blocked by your browser. Please allow popups and try again.';
    }
    if (code === 'auth/popup-closed-by-user') {
      return 'Google Sign-In window was closed before completing login. Please try again.';
    }
    if (code === 'auth/too-many-requests') {
      return 'Too many failed attempts. Please wait a few minutes or reset your password.';
    }
    if (code === 'auth/unauthorized-domain') {
      return 'This domain is not yet authorized in Firebase Console → Authentication → Settings → Authorized domains.';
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

  /**
   * Authoritative per-portal verification and atomic first-time registration.
   * Guarantees:
   * - Admin 1, Admin 2, and Management are 100% independent singleton slots.
   * - First verified email to register for Admin 1 becomes the permanent Admin 1.
   * - First verified email to register for Admin 2 becomes the permanent Admin 2.
   * - Registering Admin 1 NEVER grants Admin 2 or Management.
   * - Any different email attempting to log in after registration is denied with the exact message.
   * - Students can NEVER access or claim privileged roles.
   */
  const verifyAndAuthorizePortal = useCallback(
    async (
      firebaseUser: User,
      expectedPortal: LoginPortalType,
      options?: { allowInitialSetup?: boolean; fullName?: string }
    ): Promise<void> => {
      if (!firebaseUser.emailVerified) {
        if (isPrivilegedRole(expectedPortal) && options?.allowInitialSetup) {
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
          'Your SJNEX account has been deactivated by Management. Please contact the college office.'
        );
      }

      // 1. STUDENT LOGIN PORTAL
      if (expectedPortal === 'student') {
        if (existingRoleDoc && existingRoleDoc.role !== 'student') {
          await signOut(auth);
          throw new Error(
            `This account is registered as ${roleLabel(existingRoleDoc.role)}. Please use the separate ${roleLabel(existingRoleDoc.role)} Login page (${getRoleLoginRoute(existingRoleDoc.role)}).`
          );
        }
        return;
      }

      // 2. PRIVILEGED PORTALS: Admin 1, Admin 2, or Management (STRICT SINGLETON)
      // Block any user who already holds a DIFFERENT role (e.g., student, or Admin 1 trying Admin 2)
      if (existingRoleDoc && existingRoleDoc.role !== expectedPortal) {
        await signOut(auth);
        throw new Error(getDeniedRoleMessage(expectedPortal));
      }

      const slotCheck = await checkRoleSlotForUser(expectedPortal, firebaseUser.uid);

      // Already registered as THIS exact privileged role -> Authorized!
      if (slotCheck.status === 'owned') {
        if (!existingRoleDoc || existingRoleDoc.role !== expectedPortal || !existingRoleDoc.isActive) {
          await signOut(auth);
          throw new Error(getDeniedRoleMessage(expectedPortal));
        }
        return;
      }

      // Slot already registered to a DIFFERENT Firebase UID -> Strictly Denied!
      if (slotCheck.status === 'occupied_by_other') {
        await signOut(auth);
        throw new Error(getDeniedRoleMessage(expectedPortal));
      }

      // Slot is VACANT (no account registered for this role yet):
      // - For Admin 1 & Admin 2: First verified email that logs in / registers atomically becomes the permanent Admin 1 / Admin 2.
      // - For Management: Existing legacy Management account binds automatically; brand-new Management account requires explicit secure initial setup confirmation (`allowInitialSetup`).
      if (
        expectedPortal === 'management' &&
        !existingRoleDoc &&
        !options?.allowInitialSetup
      ) {
        await signOut(auth);
        throw new Error(
          'Management is not initialized yet. Use "Secure Initial Management Setup" below to register the first authorized Management account.'
        );
      }

      try {
        await claimInitialRoleSlotAtomically(expectedPortal, firebaseUser, {
          fullName: options?.fullName || existingRoleDoc?.displayName || firebaseUser.displayName || undefined,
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
        await sendEmailVerification(cred.user);
        verificationSent = true;
      } catch {
        verificationSent = false;
      }
      return { verificationSent };
    },
    [formatAuthError, setPendingReg, withNetworkRetry]
  );

  const registerPrivilegedInitialAccount = useCallback(
    async (role: PrivilegedRoleType, email: string, password: string, fullName: string) => {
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
          await sendEmailVerification(cred.user);
          verificationSent = true;
        } catch {
          verificationSent = false;
        }

        setUser(cred.user);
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
    setProviderVersion((v) => v + 1);
    if (verified) {
      const resolvedRole = await loadUserIdentity(auth.currentUser);
      if (resolvedRole) {
        navigateToRoute(getRoleDashboardRoute(resolvedRole), { replace: true });
      }
    }
    return verified;
  }, [loadUserIdentity]);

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

  const logout = useCallback(
    async (redirectTo?: AppRoute) => {
      const lastRole = roleRecord?.role ?? pendingPrivilegedRegRef.current?.role ?? null;
      setAuthError(null);
      setPendingReg(null);
      setProfile(null);
      setRoleRecord(null);
      setRoleSlot(null);
      setNeedsProfileCompletion(false);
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

  const needsEmailVerification = Boolean(user && !user.emailVerified);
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
        needsEmailVerification,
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
        changePassword,
        setPasswordForGoogleAccount,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
