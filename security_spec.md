# SJNEX Security Specification (Phase 0: Payload-First Security TDD)

## 1. Core Data Invariants
1. **Strict Role Privacy (Zero PII Leakage):** `complaints/{complaintId}` and `complaintHistory/{historyId}` contain zero student identity fields (`studentName`, `rollNumber`, `collegeEmail`, phone). Student PII is isolated in `users/{uid}` (owner or Management only) and `complaintPrivateLinks/{complaintId}` (Management read-only; student atomic create-only with matching complaint).
2. **No Self-Privilege Escalation:** Students can only create their own `userRoles/{uid}` with `role == 'student'` and `isActive == true`. Only Management (`v490vaishu@gmail.com` verified or active `management` role in `userRoles`) can assign or modify `admin1`, `admin2`, or `management` roles.
3. **Atomic Complaint + Identity Link Creation:** Creating `complaints/{complaintId}` MUST atomically create `complaintPrivateLinks/{complaintId}` via `existsAfter(...)`.
4. **Verified Identity Enforcement:** All authenticated writes and bootstrapped Management checks require `request.auth.token.email_verified == true`.
5. **Immutable Audit Trail & Soft Delete Only:** Complaints, history entries, private links, audit logs, and email logs cannot be deleted (`allow delete: if false`). Only Management can soft-remove a complaint with a mandatory removal reason (`removalReason.size() >= 5`).
6. **Terminal State Locking:** Once a complaint reaches `Solved` or `Removed`, Admin 1 and Admin 2 cannot modify it.
7. **Sequential Counter Integrity:** Ticket counters can only increment by exactly `+1` per transaction (`incoming().lastNumber == existing().lastNumber + 1`).
8. **Zero-Trust List Queries:** Every `allow list` validates `resource.data` or explicit RBAC role; blanket `isSignedIn()` list rules are strictly prohibited.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)

1. **Privilege Escalation on Registration (`userRoles/{uid}`):**
   - Payload: `{ "uid": "stu1", "role": "management", "email": "s@sjcet.edu", "displayName": "Stu", "isActive": true, "assignedBy": "stu1", "createdAt": "<SERVER_TIME>", "updatedAt": "<SERVER_TIME>" }`
   - Actor: Student (`stu1`)
   - Expected: `PERMISSION_DENIED`
2. **Admin 1 Reading Student Profile PII (`users/stu1`):**
   - Operation: `get` or `list` on `/users/stu1`
   - Actor: Admin 1
   - Expected: `PERMISSION_DENIED`
3. **Admin 2 Reading Student Identity Mapping (`complaintPrivateLinks/c1`):**
   - Operation: `get` or `list` on `/complaintPrivateLinks/c1`
   - Actor: Admin 2
   - Expected: `PERMISSION_DENIED`
4. **Admin 1 Soft-Removing a Complaint (`complaints/c1`):**
   - Payload: `{ "status": "Removed", "isRemoved": true, "removalReason": "Not needed", "removedByUid": "admin1_uid", "updatedAt": "<SERVER_TIME>" }`
   - Actor: Admin 1
   - Expected: `PERMISSION_DENIED`
5. **Orphan Complaint Without Private Identity Link (`complaints/c_orphan`):**
   - Payload: Valid complaint written alone without atomic `complaintPrivateLinks/c_orphan`
   - Actor: Student (`stu1`)
   - Expected: `PERMISSION_DENIED` (blocked by `existsAfter`)
6. **Shadow Field Injection (`complaints/c1`):**
   - Payload: Valid complaint creation + extra `"isPriorityVip": true` ghost field
   - Actor: Student (`stu1`)
   - Expected: `PERMISSION_DENIED` (blocked by `keys().hasOnly(...)`)
7. **Email Verification Spoofing (Unverified Bootstrapped Email):**
   - Actor: `email == "v490vaishu@gmail.com"`, `email_verified == false`
   - Operation: `list` on `/auditLogs`
   - Expected: `PERMISSION_DENIED`
8. **Student Reading Another Student's Complaint (`complaints/c_other`):**
   - Operation: `get` or unscoped `list` on `/complaints`
   - Actor: Student (`stu2`) where `studentUid == "stu1"`
   - Expected: `PERMISSION_DENIED`
9. **Modifying Terminal Solved Complaint (`complaints/c_solved`):**
   - Payload: `{ "status": "In Process", "updatedAt": "<SERVER_TIME>" }` on already `Solved` complaint
   - Actor: Admin 1
   - Expected: `PERMISSION_DENIED`
10. **Tampering with Audit Logs (`auditLogs/log1`):**
    - Operation: `update` or `delete` on `/auditLogs/log1`
    - Actor: Management / Admin 1 / Student
    - Expected: `PERMISSION_DENIED`
11. **Counter Jump Attack (`counters/tickets_2026`):**
    - Payload: `{ "year": 2026, "lastNumber": 9999, "updatedAt": "<SERVER_TIME>" }` when `existing.lastNumber == 5`
    - Actor: Student (`stu1`)
    - Expected: `PERMISSION_DENIED`
12. **Client Timestamp Forgery & Resource Poisoning (`complaints/c_long_id_...`):**
    - Payload: `createdAt` set to past date or `title` exceeding 150 chars or `complaintId` containing invalid path characters / >128 chars
    - Actor: Student (`stu1`)
    - Expected: `PERMISSION_DENIED`
