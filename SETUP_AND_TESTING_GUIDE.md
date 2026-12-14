# SJNEX – Firebase Setup, Governance, Testing & Deployment Guide

**Project:** SJNEX – Smart College Complaint Management & Resolution System  
**Institution:** St. John's College of Engineering and Technology (SJCET), Yemmiganur, Andhra Pradesh, India  
**Developed By:** B. Vaishnavi, II-CAI (2025–2026)  
**Firebase Project ID:** `sjnex-1a8b9` (Strict ₹0 Spark Tier)

---

## 14-Step Setup Verification Checklist

1. **Verify Existing Firebase Project:** Connected directly to `sjnex-1a8b9` via `firebase-applet-config.json`. No second project created; Blaze billing not activated.
2. **Verify Cloud Firestore Connection:** Initialized via `getFirestore(app, firebaseConfig.firestoreDatabaseId)` with startup connectivity check (`testConnection()`).
3. **Verify Firebase Authentication:** Ensure **Email/Password** and **Google** providers are enabled in Firebase Console → Authentication → Sign-in method for `sjnex-1a8b9`.
4. **Verify Required 10 Firestore Collections:** Modeled in `firebase-blueprint.json`:
   - `users` (private profiles; no phone numbers)
   - `userRoles` (authoritative RBAC assignments)
   - `complaints` (privacy-safe workflow documents; zero student PII)
   - `complaintPrivateLinks` (Management-only student identity mapping)
   - `complaintHistory` (append-only chronological timeline)
   - `counters` (transactional yearly ticket counter `SJNEX-YYYY-XXXX`)
   - `approvalRequests` (Admin 2 → Management formal escalations)
   - `notifications` (role-scoped real-time alerts)
   - `auditLogs` (immutable governance trail)
   - `emailLogs` (transparent ₹0 email template event log)
5. **Deploy Hardened Firestore Rules:** Lint-verified with `@firebase/eslint-plugin-security-rules` (0 errors) and deployed to `sjnex-1a8b9`.
6. **Verify Firestore Indexes:** Core queries use single-field equality filters to avoid runtime missing-index failures. Optional composite indexes are provided in `firestore.indexes.json`.
7. **Initial Management Account:** Bootstrapped securely for verified email `v490vaishu@gmail.com`. Sign in via Google or verified Email/Password to enter the Management Dashboard immediately.
8. **Provision Admin 1 & Admin 2 Accounts:** Open **Management Dashboard → Staff & Roles → Provision Staff Account** to create Admin 1 and Admin 2 credentials without logging out.
9. **Test Student Registration & Login:** Open **Student Portal → Register Student Account**, submit academic details (no phone number), verify email via link, and sign in.
10. **Test All Four Dashboards:** Verify separate sidebar navigation, status cards, and permissions across Student, Admin 1, Admin 2, and Management portals.
11. **Test Complete Workflows:**
    - **Direct Workflow A:** Student → Admin 1 → In Process / Solved → Notifications to Student, Admin 2, Management.
    - **Direct Workflow B:** Student → Admin 1 → Forward to Admin 2 → Admin 2 Direct Solve → Notifications to Student, Admin 1, Management.
    - **Main Approval Workflow:** Student → Admin 1 → Admin 2 → Request Management Approval → Management Approve/Reject (ticket stays open!) → Admin 2 Forward Decision to Admin 1 → Admin 1 Final Resolution → Student Notification.
12. **Verify Role Privacy Isolation:** Confirm Admin 1 and Admin 2 never see student name, roll number, or email, and receive `PERMISSION_DENIED` on direct reads of `users/{studentUid}` or `complaintPrivateLinks/{id}`.
13. **Verify Real-Time Notifications:** Confirm notification bell badge increments live and toggles read/unread with timestamps.
14. **Document Unavailable Paid Features (₹0 Policy):**
    - **Firebase Storage photo uploads:** Disabled to avoid Blaze billing upgrade; replaced with structured Evidence Notes in Firestore.
    - **Automated SMTP / Cloud Functions email dispatch:** Disabled under Spark ₹0 policy; all email templates are recorded in `emailLogs` with honest `pending_free_tier` status while live in-app Firestore notifications deliver immediately.

## Build & Deployment Commands
- Local build check: `npm run build`
- Type check: `npm run lint`
- Firestore rules security lint: `npx eslint firestore.rules`
