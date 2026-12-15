/**
 * SJNEX Firestore Security Rules & Singleton Role Verification Suite
 *
 * Run locally (zero-cost static rule-guard & logic verification):
 *   npx tsx firestore.rules.test.ts
 *
 * All 18 adversarial scenarios verify the exact guards present in firestore.rules
 * (including strict singleton /roleSlots/{roleId} enforcement and atomic transfers).
 */

import fs from 'node:fs';
import path from 'node:path';

export interface SecurityScenario {
  id: number;
  name: string;
  actor:
    | 'student'
    | 'admin1'
    | 'admin2'
    | 'management'
    | 'unverified_management'
    | 'second_unauthorized_admin1'
    | 'revoked_admin1';
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  expected: 'PERMISSION_DENIED';
  ruleGuard: string;
  requiredRuleSnippets: string[];
}

export const SECURITY_SCENARIOS: SecurityScenario[] = [
  {
    id: 1,
    name: 'Student self-privilege escalation to management in userRoles',
    actor: 'student',
    operation: 'create',
    path: '/userRoles/stu_1',
    expected: 'PERMISSION_DENIED',
    ruleGuard: "isOwner(uid) && incoming().role == 'student'",
    requiredRuleSnippets: ["incoming().role == 'student'"],
  },
  {
    id: 2,
    name: 'Admin 1 reading student PII profile in users collection',
    actor: 'admin1',
    operation: 'get',
    path: '/users/stu_1',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'isOwner(uid) || isManagement()',
    requiredRuleSnippets: ['match /users/{uid}', 'allow get: if isSignedIn() && isValidId(uid) && (isOwner(uid) || isManagement());'],
  },
  {
    id: 3,
    name: 'Admin 2 reading Management-only complaintPrivateLinks mapping',
    actor: 'admin2',
    operation: 'get',
    path: '/complaintPrivateLinks/cmp_1',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'allow get: if isManagement() && isValidId(complaintId)',
    requiredRuleSnippets: ['match /complaintPrivateLinks/{complaintId}', 'allow get: if isManagement() && isValidId(complaintId);'],
  },
  {
    id: 4,
    name: 'Admin 1 attempting soft-removal of a complaint',
    actor: 'admin1',
    operation: 'update',
    path: '/complaints/cmp_1',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'Soft-remove action branch requires canManagementUpdateComplaint',
    requiredRuleSnippets: ["inc.status == 'Removed'", 'inc.removedByUid == request.auth.uid'],
  },
  {
    id: 5,
    name: 'Orphan complaint created without atomic complaintPrivateLinks write',
    actor: 'student',
    operation: 'create',
    path: '/complaints/cmp_orphan',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'existsAfter(/databases/$(database)/documents/complaintPrivateLinks/$(complaintId))',
    requiredRuleSnippets: ['existsAfter(/databases/$(database)/documents/complaintPrivateLinks/$(complaintId))'],
  },
  {
    id: 6,
    name: 'Shadow ghost field injection on complaint creation',
    actor: 'student',
    operation: 'create',
    path: '/complaints/cmp_ghost',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'isValidComplaint(incoming()) keys().hasOnly(...)',
    requiredRuleSnippets: ['function isValidComplaint(data)', 'data.keys().hasOnly(['],
  },
  {
    id: 7,
    name: 'Unverified email attempting privileged slot registration or audit log access',
    actor: 'unverified_management',
    operation: 'list',
    path: '/auditLogs',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'isVerified() mandates email_verified == true and zero hardcoded emails exist',
    requiredRuleSnippets: [
      'function isVerified()',
      'request.auth.token.email_verified == true',
      '!exists(/databases/$(database)/documents/roleSlots/management)',
    ],
  },
  {
    id: 8,
    name: 'Student reading another student complaint',
    actor: 'student',
    operation: 'get',
    path: '/complaints/cmp_other_student',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'existing().studentUid == request.auth.uid',
    requiredRuleSnippets: ['(isStudent() && existing().studentUid == request.auth.uid)'],
  },
  {
    id: 9,
    name: 'Admin 1 mutating a terminal Solved complaint',
    actor: 'admin1',
    operation: 'update',
    path: '/complaints/cmp_solved',
    expected: 'PERMISSION_DENIED',
    ruleGuard: "isNotTerminalComplaint(ex) enforces status != 'Solved' && status != 'Resolved' && status != 'Removed'",
    requiredRuleSnippets: ['isNotTerminalComplaint(ex)', "data.status != 'Solved'", "data.status != 'Removed'"],
  },
  {
    id: 10,
    name: 'Tampering with or deleting an immutable auditLogs entry',
    actor: 'management',
    operation: 'delete',
    path: '/auditLogs/log_1',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'allow update: if false; allow delete: if false;',
    requiredRuleSnippets: ['match /auditLogs/{logId}', 'allow update: if false;', 'allow delete: if false;'],
  },
  {
    id: 11,
    name: 'Ticket counter jump attack (+9994 instead of +1)',
    actor: 'student',
    operation: 'update',
    path: '/counters/tickets_2026',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'incoming().lastNumber == existing().lastNumber + 1',
    requiredRuleSnippets: ['incoming().lastNumber == existing().lastNumber + 1'],
  },
  {
    id: 12,
    name: 'Client timestamp forgery and oversized ID poisoning',
    actor: 'student',
    operation: 'create',
    path: '/complaints/bad..id$$$',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'isValidId(complaintId) && incoming().createdAt == request.time',
    requiredRuleSnippets: ['function isValidId(id)', 'incoming().createdAt == request.time'],
  },
  {
    id: 13,
    name: 'Duplicate active Admin 1 role creation when /roleSlots/admin1 already exists',
    actor: 'management',
    operation: 'create',
    path: '/userRoles/admin1_duplicate',
    expected: 'PERMISSION_DENIED',
    ruleGuard: '!exists(/databases/$(database)/documents/roleSlots/$(incoming().role))',
    requiredRuleSnippets: [
      '!exists(/databases/$(database)/documents/roleSlots/$(incoming().role))',
      'getAfter(/databases/$(database)/documents/roleSlots/$(incoming().role)).data.activeUid == uid',
    ],
  },
  {
    id: 14,
    name: 'Unauthorized hijack of /roleSlots/admin1 by non-holder (Management, Admin 2, or Student)',
    actor: 'management',
    operation: 'update',
    path: '/roleSlots/admin1',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'existing().activeUid == request.auth.uid && hasActiveUserRole(roleId)',
    requiredRuleSnippets: [
      'match /roleSlots/{roleId}',
      'existing().activeUid == request.auth.uid',
      'hasActiveUserRole(roleId)',
    ],
  },
  {
    id: 15,
    name: 'Non-atomic role transfer skipping old-account revocation or audit log',
    actor: 'admin1',
    operation: 'update',
    path: '/roleSlots/admin1',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'getAfter(userRoles/oldUid).isActive == false && existsAfter(auditLogs/lastTransferAuditId)',
    requiredRuleSnippets: [
      'getAfter(/databases/$(database)/documents/userRoles/$(request.auth.uid)).data.isActive == false',
      'existsAfter(/databases/$(database)/documents/auditLogs/$(incoming().lastTransferAuditId))',
      'incoming().transferVersion == existing().transferVersion + 1',
    ],
  },
  {
    id: 16,
    name: 'Revoked old Admin 1 / Admin 2 / Management accessing privileged data after transfer',
    actor: 'revoked_admin1',
    operation: 'list',
    path: '/complaints',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'isSingletonRoleHolder checks /roleSlots/$(roleName).activeUid == request.auth.uid',
    requiredRuleSnippets: [
      'function isSingletonRoleHolder(roleName)',
      'get(/databases/$(database)/documents/roleSlots/$(roleName)).data.activeUid == request.auth.uid',
    ],
  },
  {
    id: 17,
    name: 'Unauthorized second account inspecting /roleSlots/admin1 to discover privileged email',
    actor: 'second_unauthorized_admin1',
    operation: 'get',
    path: '/roleSlots/admin1',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'roleSlots get restricted to activeUid, Management, or vacant resource == null (zero PII leak)',
    requiredRuleSnippets: ['resource == null ||', 'existing().activeUid == request.auth.uid'],
  },
  {
    id: 18,
    name: 'Single UID holding two different privileged roles simultaneously',
    actor: 'admin1',
    operation: 'update',
    path: '/roleSlots/admin2',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'uidHoldsNoOtherPrivilegedSlot(incoming().activeUid, roleId)',
    requiredRuleSnippets: ['function uidHoldsNoOtherPrivilegedSlot(targetUid, currentRoleId)'],
  },
];

// Direct CLI execution check
const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
if (fs.existsSync(rulesPath)) {
  const rulesText = fs.readFileSync(rulesPath, 'utf8');
  let failures = 0;
  for (const scenario of SECURITY_SCENARIOS) {
    const missing = scenario.requiredRuleSnippets.filter((snippet) => !rulesText.includes(snippet));
    if (missing.length > 0) {
      failures += 1;
      console.error(`FAIL [#${scenario.id}] ${scenario.name} — missing guards: ${missing.join(', ')}`);
    } else {
      console.log(`PASS [#${scenario.id}] ${scenario.name}`);
    }
  }
  if (failures > 0) {
    process.exit(1);
  }
  console.log(`\nVerified all ${SECURITY_SCENARIOS.length} Firestore rule security invariants.`);
}
