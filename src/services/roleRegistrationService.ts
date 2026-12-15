import { User } from 'firebase/auth';
import { doc, getDoc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase/config';
import {
  BLUEPRINT_LIMITS,
  PrivilegedRoleType,
  RoleSlotRecord,
  UserRoleRecord,
  roleLabel,
} from '../types/sjnex';

function makeSafeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`;
}

export function getDeniedRoleMessage(role: PrivilegedRoleType): string {
  if (role === 'admin1') return 'This email is not registered as Admin 1.';
  if (role === 'admin2') return 'This email is not registered as Admin 2.';
  return 'This email is not registered as Management.';
}

export type RoleSlotCheckResult =
  | { status: 'vacant' }
  | { status: 'owned'; slot: RoleSlotRecord }
  | { status: 'occupied_by_other' };

/**
 * Privacy-safe check against /roleSlots/{role}:
 * - If unclaimed (resource == null): returns 'vacant' (zero PII).
 * - If claimed by this UID: returns 'owned' with slot metadata.
 * - If claimed by another UID: Firestore Rules return PERMISSION_DENIED,
 *   which maps to 'occupied_by_other' without ever exposing the authorized email/UID.
 */
export async function checkRoleSlotForUser(
  role: PrivilegedRoleType,
  currentUid: string
): Promise<RoleSlotCheckResult> {
  try {
    const snap = await getDoc(doc(db, 'roleSlots', role));
    if (!snap.exists()) {
      return { status: 'vacant' };
    }
    const slot = snap.data() as RoleSlotRecord;
    if (slot.activeUid === currentUid) {
      return { status: 'owned', slot };
    }
    return { status: 'occupied_by_other' };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    const msg = err instanceof Error ? err.message : '';
    if (
      code === 'permission-denied' ||
      msg.includes('permission-denied') ||
      msg.includes('Missing or insufficient permissions')
    ) {
      return { status: 'occupied_by_other' };
    }
    throw err;
  }
}

/**
 * Atomic, race-free first-time registration of a singleton privileged role slot
 * (/roleSlots/admin1, /roleSlots/admin2, or /roleSlots/management).
 *
 * Security guarantees enforced by BOTH this Firestore Transaction AND firestore.rules:
 * 1. Only a verified Firebase Auth user (email_verified == true) can execute this.
 * 2. Firestore serializable transaction guarantees two concurrent users CANNOT both claim the same role.
 * 3. A Student account or an account already holding another privileged role (e.g., Admin 1 trying Admin 2)
 *    is strictly rejected by both the transaction and server-side Security Rules.
 * 4. Creates roleSlots/{role}, userRoles/{uid} (if absent), users/{uid} (if absent),
 *    and an immutable auditLogs/{auditId} entry atomically in a single commit.
 */
export async function claimInitialRoleSlotAtomically(
  role: PrivilegedRoleType,
  firebaseUser: User,
  options?: {
    fullName?: string;
    department?: string;
    designation?: string;
  }
): Promise<RoleSlotRecord> {
  if (!firebaseUser.emailVerified || !firebaseUser.email) {
    throw new Error('A verified email address is required before registering an institutional role.');
  }

  const uid = firebaseUser.uid;
  const verifiedEmail = firebaseUser.email;
  const displayName = (
    options?.fullName?.trim() ||
    firebaseUser.displayName?.trim() ||
    verifiedEmail.split('@')[0] ||
    roleLabel(role)
  ).slice(0, BLUEPRINT_LIMITS.fullName.max);

  const safeDisplayName = displayName.length >= 2 ? displayName : roleLabel(role);
  const department = (
    options?.department?.trim() ||
    (role === 'management' ? 'Executive Management' : 'Administration & Campus Operations')
  ).slice(0, BLUEPRINT_LIMITS.department.max);
  const designation = (
    options?.designation?.trim() ||
    (role === 'admin1'
      ? 'Admin 1 — Intake & Operations Officer'
      : role === 'admin2'
        ? 'Admin 2 — Escalation & Review Officer'
        : 'Institutional Management Administrator')
  ).slice(0, BLUEPRINT_LIMITS.designation.max);

  const slotRef = doc(db, 'roleSlots', role);
  const userRoleRef = doc(db, 'userRoles', uid);
  const userProfileRef = doc(db, 'users', uid);
  const auditId = makeSafeId('aud');
  const auditRef = doc(db, 'auditLogs', auditId);

  try {
    await runTransaction(db, async (tx) => {
      const [slotSnap, existingRoleSnap, existingProfileSnap] = await Promise.all([
        tx.get(slotRef),
        tx.get(userRoleRef),
        tx.get(userProfileRef),
      ]);

      // 1. If slot is already claimed by someone else, reject immediately.
      if (slotSnap.exists()) {
        const currentSlot = slotSnap.data() as RoleSlotRecord;
        if (currentSlot.activeUid !== uid) {
          throw new Error(getDeniedRoleMessage(role));
        }
        // Already owned by this exact UID; nothing to overwrite.
        return;
      }

      // 2. Reject if this UID already holds a DIFFERENT role (student, another admin, etc.)
      if (existingRoleSnap.exists()) {
        const existingRole = existingRoleSnap.data() as UserRoleRecord;
        if (existingRole.role !== role || !existingRole.isActive) {
          throw new Error(getDeniedRoleMessage(role));
        }
      }

      // 3. Create singleton role slot (transferVersion = 1)
      tx.set(slotRef, {
        role,
        activeUid: uid,
        activeEmail: verifiedEmail,
        activeDisplayName: safeDisplayName,
        transferVersion: 1,
        previousUid: '',
        previousEmail: '',
        lastTransferAuditId: auditId,
        assignedByUid: uid,
        assignedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // 4. Create userRoles/{uid} if it does not already exist (preserves existing legacy role doc)
      if (!existingRoleSnap.exists()) {
        tx.set(userRoleRef, {
          uid,
          role,
          email: verifiedEmail,
          displayName: safeDisplayName,
          isActive: true,
          assignedBy: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      // 5. Create users/{uid} if it does not already exist (preserves existing profile doc)
      if (!existingProfileSnap.exists()) {
        tx.set(userProfileRef, {
          uid,
          fullName: safeDisplayName,
          email: verifiedEmail,
          collegeEmail: '',
          rollNumber: '',
          department,
          academicYear: '',
          section: '',
          designation,
          role,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      // 6. Write immutable governance audit log inside the exact same atomic transaction
      tx.set(auditRef, {
        logId: auditId,
        actorUid: uid,
        actorRole: role,
        action: 'INITIAL_ROLE_REGISTERED',
        targetType: 'role',
        targetId: role,
        ticketNumber: '',
        details: `Registered initial authorized ${roleLabel(role)} account (${verifiedEmail}, UID: ${uid}).`,
        createdAt: serverTimestamp(),
      });
    });

    const freshSlot = await getDoc(slotRef);
    if (!freshSlot.exists()) {
      throw new Error(getDeniedRoleMessage(role));
    }
    const slotData = freshSlot.data() as RoleSlotRecord;
    if (slotData.activeUid !== uid) {
      throw new Error(getDeniedRoleMessage(role));
    }
    return slotData;
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    const msg = err instanceof Error ? err.message : '';
    if (
      msg === getDeniedRoleMessage(role) ||
      code === 'permission-denied' ||
      code === 'already-exists' ||
      code === 'aborted' ||
      msg.includes('permission-denied') ||
      msg.includes('Missing or insufficient permissions')
    ) {
      throw new Error(getDeniedRoleMessage(role));
    }
    throw err;
  }
}
