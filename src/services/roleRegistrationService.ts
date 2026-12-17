import { User } from 'firebase/auth';
import { doc, getDoc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase/config';
import {
  ActivePrivilegedRoleType,
  BLUEPRINT_LIMITS,
  HOD_ROLE_META,
  PrivilegedRoleType,
  RoleSlotRecord,
  UserRoleRecord,
  isHodRole,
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
  if (isHodRole(role)) {
    return `This email is not registered as ${HOD_ROLE_META[role].label}.`;
  }
  if (role === 'principal') return 'This email is not registered as Principal.';
  if (role === 'management') return 'This email is not registered as Management.';
  if (role === 'admin1') return 'This email is not registered as Admin 1.';
  if (role === 'admin2') return 'This email is not registered as Admin 2.';
  return `This email is not registered as ${roleLabel(role)}.`;
}

export type RoleSlotCheckResult =
  | { status: 'vacant' }
  | { status: 'owned'; slot: RoleSlotRecord }
  | { status: 'occupied_by_other' };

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

function getDefaultDepartmentForRole(role: ActivePrivilegedRoleType): string {
  if (isHodRole(role)) return HOD_ROLE_META[role].department;
  if (role === 'principal') return 'Office of the Principal';
  return 'Executive Management';
}

function getDefaultDesignationForRole(role: ActivePrivilegedRoleType): string {
  if (isHodRole(role)) return HOD_ROLE_META[role].designation;
  if (role === 'principal') return 'Principal — Escalation & Institutional Review';
  return 'Institutional Management Administrator';
}

/**
 * Atomic, race-free first-time registration of a singleton privileged role slot
 * (/roleSlots/hod_civil ... /roleSlots/coordinator_others, /roleSlots/principal, /roleSlots/management).
 */
export async function claimInitialRoleSlotAtomically(
  role: ActivePrivilegedRoleType,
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
    options?.department?.trim() || getDefaultDepartmentForRole(role)
  ).slice(0, BLUEPRINT_LIMITS.department.max);
  const designation = (
    options?.designation?.trim() || getDefaultDesignationForRole(role)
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

      if (slotSnap.exists()) {
        const currentSlot = slotSnap.data() as RoleSlotRecord;
        if (currentSlot.activeUid !== uid) {
          throw new Error(getDeniedRoleMessage(role));
        }
        return;
      }

      if (existingRoleSnap.exists()) {
        const existingRole = existingRoleSnap.data() as UserRoleRecord;
        if (existingRole.role !== role || !existingRole.isActive) {
          throw new Error(getDeniedRoleMessage(role));
        }
      }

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
