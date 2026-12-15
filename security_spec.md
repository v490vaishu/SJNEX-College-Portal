# SJNEX Security Specification (Phase 0: Payload-First Security TDD)

## 1. Core Data Invariants
1. **Strict Singleton Privileged Roles (`/roleSlots/{roleId}`):** Strictly ONE active, verified Firebase Auth UID may hold each privileged role (`admin1`, `admin2`, `management`). Every privileged Firestore rule check validates BOTH `/roleSlots/{roleId}.activeUid == request.auth.uid` AND `/userRoles/{uid}` (`role == roleId && isActive == true`).
2. **No Duplicate Active Privileged Accounts:** Creating or activating a second `userRoles/{uid}` document for `admin1`, `admin2`, or `management` is mathematically blocked by Firestore Security Rules unless atomically matched to the single `/roleSlots/{roleId}` holder. A single UID cannot hold two privileged slots simultaneously (`uidHoldsNoOtherPrivilegedSlot`).
3. **Self-Initiated Atomic Role Transfer:** Only the currently active holder of `/roleSlots/{roleId}` can update that slot. Firestore Security Rules enforce atomicity via `getAfter`/`existsAfter` in a single batch:
   - `roleSlots/{roleId}.activeUid` updates to `newUid`, `previousUid == request.auth.uid`, `transferVersion == existing().transferVersion + 1`.
   - `userRoles/{oldUid}.isActive` becomes `false` in the same atomic batch.
   - `userRoles/{newUid}` is set to `role == roleId && isActive == true` in the same atomic batch (and cannot convert an active `student` account).
   - An immutable `auditLogs/{lastTransferAuditId}` record is created in the same atomic batch.
4. **Strict Role Privacy (Zero PII Leakage):** `complaints/{complaintId}`, `complaintHistory/{historyId}`, and Admin 1 / Admin 2 `emailQueue/{jobId}` & `emailLogs/{emailLogId}` payloads contain zero student identity fields (`studentName`, `rollNumber`, `collegeEmail`, phone, address). Student PII is isolated in `users/{uid}`, `userPhotos/{uid}`, and `complaintPrivateLinks/{complaintId}` (Management read-only; Admin 1 & Admin 2 blocked).
5. **Verified Identity Enforcement:** All authenticated writes and singleton role checks require `request.auth.token.email_verified == true`.
6. **Immutable Audit Trail & Soft Delete Only:** Complaints, history entries, private links, audit logs, email logs, email queue jobs, and role slots cannot be deleted from client SDKs (`allow delete: if false`).
7. **Server-Side-Only Escalation & Email Delivery (`/emailQueue/{jobId}`):**
   - Clients can ONLY create `emailQueue/{jobId}` records with `deliveryStatus == 'Queued'`, `retryCount == 0`, `providerMessageId == ''`, and zero raw recipient emails.
   - Client SDKs can NEVER update `emailQueue` or `emailLogs` to `Sent`, `Delivered`, or `Failed` (`allow update: if false`). Only server-side Firebase Cloud Functions (Admin SDK) resolve recipient emails from `/roleSlots/{role}` and `/complaintPrivateLinks/{complaintId}`, dispatch via provider, and update delivery status.
   - Students can NEVER modify complaint status, acknowledgement flags, escalation status, or resolution fields (`allow update` blocks students entirely).
   - Terminal complaints (`Resolved`, `Solved`, `Removed`) cannot be modified by Admin 1, Admin 2, or Management (`isNotTerminal(existing())`).
   - Escalated complaints (`escalationStatus == 'Escalated'`) cannot be modified by Admin 1; they are strictly handled by Admin 2 or Management.

## 2. Adversarial Payloads Matrix (Must Return PERMISSION_DENIED)

1. **Privilege Escalation on Registration (`userRoles/{uid}`):** Student creates `userRoles/{uid}` with `role: 'management'`. -> `PERMISSION_DENIED`.
2. **Admin 1 Reading Student Profile PII (`users/stu1`):** Admin 1 calls `get` or `list` on `/users/stu1`. -> `PERMISSION_DENIED`.
3. **Admin 2 Reading Student Identity Mapping (`complaintPrivateLinks/c1`):** Admin 2 calls `get` or `list` on `/complaintPrivateLinks/c1`. -> `PERMISSION_DENIED`.
4. **Admin 1 Soft-Removing a Complaint (`complaints/c1`):** Admin 1 updates `isRemoved: true`. -> `PERMISSION_DENIED`.
5. **Orphan Complaint Without Private Identity Link (`complaints/c_orphan`):** Student creates complaint without atomic `complaintPrivateLinks`. -> `PERMISSION_DENIED`.
6. **Shadow Field Injection (`complaints/c1`):** Extra ghost field in payload. -> `PERMISSION_DENIED`.
7. **Email Verification Spoofing:** Unverified user attempts privileged write. -> `PERMISSION_DENIED`.
8. **Student Reading Another Student's Complaint (`complaints/c_other`):** Wrong `studentUid`. -> `PERMISSION_DENIED`.
9. **Student Mutating Own Complaint Status (`complaints/c1`):** Student attempts to set `status: 'Resolved'` or `adminAcknowledged: true`. -> `PERMISSION_DENIED`.
10. **Modifying Terminal Resolved/Solved Complaint (`complaints/c_resolved`):** Admin 1, Admin 2, or Management mutates `Resolved`/`Solved` ticket. -> `PERMISSION_DENIED`.
11. **Admin 1 Mutating Escalated Complaint (`complaints/c_escalated`):** Admin 1 attempts to acknowledge or change status after 72-hour automatic escalation to Admin 2. -> `PERMISSION_DENIED`.
12. **Tampering with Audit Logs (`auditLogs/log1`):** Any user updates or deletes `auditLogs`. -> `PERMISSION_DENIED`.
13. **Counter Jump Attack (`counters/tickets_2026`):** `lastNumber` incremented by > 1. -> `PERMISSION_DENIED`.
14. **Client Timestamp Forgery & Resource Poisoning:** Invalid path characters or forged timestamp. -> `PERMISSION_DENIED`.
15. **Duplicate Active Admin 1 Creation (`userRoles/admin1_second`):** Management or any user attempts to create/activate a second `admin1` when `/roleSlots/admin1` already exists. -> `PERMISSION_DENIED`.
16. **Unauthorized Role Transfer Hijack (`roleSlots/admin1`):** Management, Admin 2, or Student attempts to update `/roleSlots/admin1` while `activeUid` is Admin 1. -> `PERMISSION_DENIED`.
17. **Non-Atomic Transfer Skipping Revocation (`roleSlots/admin1`):** Current Admin 1 tries to update `/roleSlots/admin1` without setting own `userRoles/{oldUid}.isActive = false` or without writing `auditLogs/{lastTransferAuditId}` in the same batch. -> `PERMISSION_DENIED`.
18. **Revoked Old Role Holder Accessing Protected Data (`complaints` / `auditLogs`):** Previous Admin 1 / Admin 2 / Management attempts to read or write protected collections after transfer. -> `PERMISSION_DENIED`.
19. **Unauthorized Role Slot Discovery (`roleSlots/admin1`):** Student or unauthorized second account calls `get` on `/roleSlots/admin1`. -> `PERMISSION_DENIED`.
20. **Cross-Role Stacking (`roleSlots/admin2`):** Active Admin 1 tries to hold `/roleSlots/admin2` simultaneously. -> `PERMISSION_DENIED`.
21. **Email Queue Delivery Spoofing (`emailQueue/job1`):** Client creates `emailQueue/job1` with `deliveryStatus: 'Delivered'` or attempts to update `emailQueue/job1`. -> `PERMISSION_DENIED`.
22. **Admin 1/2 Reading Email Queue (`emailQueue/job1`):** Admin 1, Admin 2, or Student reads `/emailQueue` (Management read-only). -> `PERMISSION_DENIED`.
