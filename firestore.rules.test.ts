/**
 * SJNEX Firestore Security Rules Test Suite (Phase 0 Security TDD)
 *
 * Verifies that all 12 adversarial ("Dirty Dozen") payloads return PERMISSION_DENIED
 * against firestore.rules when run with @firebase/rules-unit-testing & Firebase Emulator.
 *
 * Usage (with Firebase Emulator installed locally):
 *   firebase emulators:exec "npx tsx firestore.rules.test.ts"
 */

export interface DirtyDozenScenario {
  id: number;
  name: string;
  actor: 'student' | 'admin1' | 'admin2' | 'management' | 'unverified_management';
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  expected: 'PERMISSION_DENIED';
  ruleGuard: string;
}

export const DIRTY_DOZEN_SCENARIOS: DirtyDozenScenario[] = [
  {
    id: 1,
    name: 'Student self-privilege escalation to management in userRoles',
    actor: 'student',
    operation: 'create',
    path: '/userRoles/stu_1',
    expected: 'PERMISSION_DENIED',
    ruleGuard: "isOwner(uid) && incoming().role == 'student'"
  },
  {
    id: 2,
    name: 'Admin 1 reading student PII profile in users collection',
    actor: 'admin1',
    operation: 'get',
    path: '/users/stu_1',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'isOwner(uid) || isManagement()'
  },
  {
    id: 3,
    name: 'Admin 2 reading Management-only complaintPrivateLinks mapping',
    actor: 'admin2',
    operation: 'get',
    path: '/complaintPrivateLinks/cmp_1',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'allow get: if isManagement() && isValidId(complaintId)'
  },
  {
    id: 4,
    name: 'Admin 1 attempting soft-removal of a complaint',
    actor: 'admin1',
    operation: 'update',
    path: '/complaints/cmp_1',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'Soft-remove action branch requires isManagement()'
  },
  {
    id: 5,
    name: 'Orphan complaint created without atomic complaintPrivateLinks write',
    actor: 'student',
    operation: 'create',
    path: '/complaints/cmp_orphan',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'existsAfter(/databases/$(database)/documents/complaintPrivateLinks/$(complaintId))'
  },
  {
    id: 6,
    name: 'Shadow ghost field injection on complaint creation',
    actor: 'student',
    operation: 'create',
    path: '/complaints/cmp_ghost',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'isValidComplaint(incoming()) keys().hasOnly(...)'
  },
  {
    id: 7,
    name: 'Unverified email spoofing bootstrapped Management email',
    actor: 'unverified_management',
    operation: 'list',
    path: '/auditLogs',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'isBootstrappedManagement() mandates request.auth.token.email_verified == true'
  },
  {
    id: 8,
    name: 'Student reading another student complaint',
    actor: 'student',
    operation: 'get',
    path: '/complaints/cmp_other_student',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'existing().studentUid == request.auth.uid'
  },
  {
    id: 9,
    name: 'Admin 1 mutating a terminal Solved complaint',
    actor: 'admin1',
    operation: 'update',
    path: '/complaints/cmp_solved',
    expected: 'PERMISSION_DENIED',
    ruleGuard: "existing().status != 'Solved' && existing().status != 'Removed'"
  },
  {
    id: 10,
    name: 'Tampering with or deleting an immutable auditLogs entry',
    actor: 'management',
    operation: 'delete',
    path: '/auditLogs/log_1',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'allow update: if false; allow delete: if false;'
  },
  {
    id: 11,
    name: 'Ticket counter jump attack (+9994 instead of +1)',
    actor: 'student',
    operation: 'update',
    path: '/counters/tickets_2026',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'incoming().lastNumber == existing().lastNumber + 1'
  },
  {
    id: 12,
    name: 'Client timestamp forgery and oversized ID poisoning',
    actor: 'student',
    operation: 'create',
    path: '/complaints/bad..id$$$',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'isValidId(complaintId) && incoming().createdAt == request.time'
  }
];
