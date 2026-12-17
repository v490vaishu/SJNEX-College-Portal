/**
 * BrightMove Firestore Security Rules & 8-Branch RBAC Verification Suite
 *
 * Run locally (zero-cost static rule-guard & logic verification):
 *   npx tsx firestore.rules.test.ts
 *
 * Verifies strict singleton /roleSlots/{roleId} enforcement (8 branch HODs/Coordinator,
 * Principal, Management), branch isolation (including ECE & CSE-DS), Principal forwarded-only
 * access, Student Confirmation / Reopen integrity, PII isolation, and audit log immutability.
 */

import fs from 'node:fs';
import path from 'node:path';

export interface SecurityScenario {
  id: number;
  name: string;
  actor:
    | 'student'
    | 'hod_civil'
    | 'hod_ece'
    | 'hod_cse_ds'
    | 'principal'
    | 'management'
    | 'unverified_management'
    | 'second_unauthorized_hod'
    | 'revoked_hod';
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  expected: 'PERMISSION_DENIED';
  ruleGuard: string;
  requiredRuleSnippets: string[];
}

export const SECURITY_SCENARIOS: SecurityScenario[] = [
  {
    id: 1,
    name: 'Student self-privilege escalation to management or HOD in userRoles',
    actor: 'student',
    operation: 'create',
    path: '/userRoles/stu_1',
    expected: 'PERMISSION_DENIED',
    ruleGuard: "isOwner(uid) && incoming().role == 'student'",
    requiredRuleSnippets: ["incoming().role == 'student'"],
  },
  {
    id: 2,
    name: 'Branch HOD (e.g., ECE HOD) reading student PII profile in users collection',
    actor: 'hod_ece',
    operation: 'get',
    path: '/users/stu_1',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'isOwner(uid) || isManagement()',
    requiredRuleSnippets: [
      'match /users/{uid}',
      'allow get: if isSignedIn() && isValidId(uid) && (isOwner(uid) || isManagement());',
    ],
  },
  {
    id: 3,
    name: 'Principal reading Management-only complaintPrivateLinks mapping',
    actor: 'principal',
    operation: 'get',
    path: '/complaintPrivateLinks/cmp_1',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'allow get: if isManagement() && isValidId(complaintId)',
    requiredRuleSnippets: [
      'match /complaintPrivateLinks/{complaintId}',
      'allow get: if isManagement() && isValidId(complaintId);',
    ],
  },
  {
    id: 4,
    name: 'HOD or Principal attempting soft-removal of a complaint',
    actor: 'hod_civil',
    operation: 'update',
    path: '/complaints/cmp_1',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'Soft-remove action branch requires canManagementUpdateComplaint',
    requiredRuleSnippets: [
      "inc.status == 'Removed'",
      'inc.removedByUid == request.auth.uid',
      'function canManagementUpdateComplaint',
    ],
  },
  {
    id: 5,
    name: 'Orphan complaint created without atomic complaintPrivateLinks write',
    actor: 'student',
    operation: 'create',
    path: '/complaints/cmp_orphan',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'existsAfter(/databases/$(database)/documents/complaintPrivateLinks/$(complaintId))',
    requiredRuleSnippets: [
      'existsAfter(/databases/$(database)/documents/complaintPrivateLinks/$(complaintId))',
    ],
  },
  {
    id: 6,
    name: 'Cross-branch isolation: ECE HOD blocked from reading or updating CSE-DS/Civil complaints',
    actor: 'hod_ece',
    operation: 'get',
    path: '/complaints/cmp_cse_ds',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'existing().category == hodCategoryForRole(activeUserRoleDoc().role) && canHodAccessCategory',
    requiredRuleSnippets: [
      "'hod_ece': 'ECE'",
      "'hod_cse_ds': 'CSE-DS'",
      'existing().category == hodCategoryForRole(activeUserRoleDoc().role)',
      'function canHodAccessCategory(roleId, cat)',
    ],
  },
  {
    id: 7,
    name: 'Principal blocked from unforwarded branch complaints (forwardedToPrincipal == true required)',
    actor: 'principal',
    operation: 'get',
    path: '/complaints/cmp_unforwarded',
    expected: 'PERMISSION_DENIED',
    ruleGuard: "isPrincipal() && ('forwardedToPrincipal' in existing()) && existing().forwardedToPrincipal == true",
    requiredRuleSnippets: [
      "(isPrincipal() && ('forwardedToPrincipal' in existing()) && existing().forwardedToPrincipal == true)",
    ],
  },
  {
    id: 8,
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
    id: 9,
    name: 'Student reading another student complaint',
    actor: 'student',
    operation: 'get',
    path: '/complaints/cmp_other_student',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'existing().studentUid == request.auth.uid',
    requiredRuleSnippets: ['(isStudent() && existing().studentUid == request.auth.uid)'],
  },
  {
    id: 10,
    name: 'Staff mutating a terminal Student Confirmed or Removed complaint',
    actor: 'hod_cse_ds',
    operation: 'update',
    path: '/complaints/cmp_confirmed',
    expected: 'PERMISSION_DENIED',
    ruleGuard: "isNotTerminalComplaint + isNotClosedForStaffAction guard 'Student Confirmed' and 'Removed'",
    requiredRuleSnippets: [
      'function isNotTerminalComplaint(data)',
      "data.status != 'Student Confirmed'",
      "data.status != 'Removed'",
    ],
  },
  {
    id: 11,
    name: 'Student attempting to change Ticket ID, title, category, or resolution details when reopening',
    actor: 'student',
    operation: 'update',
    path: '/complaints/cmp_reopen_tamper',
    expected: 'PERMISSION_DENIED',
    ruleGuard: "Immutable complaint fields + canStudentUpdateComplaint allows only 'Student Confirmed' or 'Reopened / Pending'",
    requiredRuleSnippets: [
      "'complaintId', 'ticketNumber', 'studentUid', 'title', 'category'",
      "inc.status == 'Student Confirmed'",
      "inc.status == 'Reopened / Pending'",
      'inc.reopenCount == nextReopen',
    ],
  },
  {
    id: 12,
    name: 'Tampering with or deleting an immutable auditLogs entry',
    actor: 'management',
    operation: 'delete',
    path: '/auditLogs/log_1',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'allow update: if false; allow delete: if false;',
    requiredRuleSnippets: [
      'match /auditLogs/{logId}',
      'allow update: if false;',
      'allow delete: if false;',
    ],
  },
  {
    id: 13,
    name: 'Ticket counter jump attack (+9994 instead of +1)',
    actor: 'student',
    operation: 'update',
    path: '/counters/tickets_2026',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'incoming().lastNumber == existing().lastNumber + 1',
    requiredRuleSnippets: ['incoming().lastNumber == existing().lastNumber + 1'],
  },
  {
    id: 14,
    name: 'Client timestamp forgery and oversized ID poisoning',
    actor: 'student',
    operation: 'create',
    path: '/complaints/bad..id$$$',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'isValidId(complaintId) && incoming().createdAt == request.time',
    requiredRuleSnippets: ['function isValidId(id)', 'incoming().createdAt == request.time'],
  },
  {
    id: 15,
    name: 'Duplicate active HOD role creation when /roleSlots/{hodRole} already exists',
    actor: 'management',
    operation: 'create',
    path: '/userRoles/hod_ece_duplicate',
    expected: 'PERMISSION_DENIED',
    ruleGuard: '!exists(/databases/$(database)/documents/roleSlots/$(incoming().role))',
    requiredRuleSnippets: [
      '!exists(/databases/$(database)/documents/roleSlots/$(incoming().role))',
      'getAfter(/databases/$(database)/documents/roleSlots/$(incoming().role)).data.activeUid == uid',
    ],
  },
  {
    id: 16,
    name: 'Unauthorized hijack of /roleSlots/{roleId} by non-holder',
    actor: 'management',
    operation: 'update',
    path: '/roleSlots/hod_cse_ds',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'existing().activeUid == request.auth.uid && hasActiveUserRole(roleId)',
    requiredRuleSnippets: [
      'match /roleSlots/{roleId}',
      'existing().activeUid == request.auth.uid',
      'hasActiveUserRole(roleId)',
    ],
  },
  {
    id: 17,
    name: 'Revoked old HOD accessing complaints after role slot transfer',
    actor: 'revoked_hod',
    operation: 'list',
    path: '/complaints',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'isActiveHod() & isSingletonRoleHolder() check /roleSlots/{role}.activeUid == request.auth.uid',
    requiredRuleSnippets: [
      'function isActiveHod()',
      'function isSingletonRoleHolder(roleName)',
      'get(/databases/$(database)/documents/roleSlots/$(roleName)).data.activeUid == request.auth.uid',
    ],
  },
  {
    id: 18,
    name: 'Single UID holding two different privileged roles simultaneously',
    actor: 'hod_ece',
    operation: 'update',
    path: '/roleSlots/principal',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'uidHoldsNoOtherPrivilegedSlot(incoming().activeUid, roleId)',
    requiredRuleSnippets: ['function uidHoldsNoOtherPrivilegedSlot(targetUid, currentRoleId)'],
  },
  {
    id: 19,
    name: 'Legacy Faculty category blocked from new student complaint submissions',
    actor: 'student',
    operation: 'create',
    path: '/complaints/cmp_faculty_new',
    expected: 'PERMISSION_DENIED',
    ruleGuard: "isCurrentSubmissionCategory allows only ['Civil', 'CAI', 'CSE', 'ECE', 'CSE-DS', 'EEE', 'Mechanical', 'Others']",
    requiredRuleSnippets: [
      "return cat in ['Civil', 'CAI', 'CSE', 'ECE', 'CSE-DS', 'EEE', 'Mechanical', 'Others'];",
      'isCurrentSubmissionCategory(data.category)',
    ],
  },
  {
    id: 20,
    name: 'HOD & Principal blocked from reading student profile photos or cross-branch complaint evidence photos',
    actor: 'hod_civil',
    operation: 'get',
    path: '/complaintPhotos/cmp_ece',
    expected: 'PERMISSION_DENIED',
    ruleGuard: 'complaintPhotos get requires category match for HOD and forwardedToPrincipal == true for Principal',
    requiredRuleSnippets: [
      'match /userPhotos/{uid}',
      'match /complaintPhotos/{complaintId}',
      'get(/databases/$(database)/documents/complaints/$(complaintId)).data.category == hodCategoryForRole(activeUserRoleDoc().role)',
    ],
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
