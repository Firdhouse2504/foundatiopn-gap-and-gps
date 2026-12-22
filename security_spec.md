# Firestore Security Specification

## 1. Data Invariants
- Every document in `students/{studentUid}` is owned by `studentUid == request.auth.uid`, contains no email/PII beyond display name, and enforces `ownerId == request.auth.uid`.
- Every document in `studyActivities/{activityId}` and `quizAttempts/{attemptId}` is strictly append-only (no `update` or `delete` by students) and enforces `ownerId == request.auth.uid` and `createdAt == request.time`.
- Only verified authorized teachers (bootstrapped owner email `firdhouse.j0406@gmail.com` with `email_verified == true`, or a UID present in `/teachers/{uid}`) may list/read classroom-wide student profiles, study activities, and quiz attempts.
- Non-teachers may only `get` or `list` documents where `resource.data.ownerId == request.auth.uid`.
- All IDs match `^[a-zA-Z0-9_\\-]+$` and are `<= 128` characters; all strings have strict `.size()` bounds.

## 2. Adversarial Payloads ("Dirty Dozen")
1. **Identity Spoofing on Student Create:** `{ ownerId: "other-uid", ... }` -> DENIED (`ownerId == request.auth.uid`).
2. **Shadow Field Injection on Student Create:** `{ ownerId: uid, ..., isAdmin: true }` -> DENIED (`hasOnly` check).
3. **Oversized Document ID Poisoning:** `students/` + 200-char ID -> DENIED (`isValidId` check).
4. **Cross-Student Read:** Student A reads `/students/studentB` -> DENIED.
5. **Blanket List Query Scraping:** Student A lists `/quizAttempts` without `where('ownerId', '==', uid)` -> DENIED.
6. **Client Timestamp Forgery:** `createdAt: "2020-01-01T00:00:00Z"` -> DENIED (`createdAt == request.time`).
7. **Immutable Owner Tampering on Update:** Student updates `students/{uid}` changing `ownerId` -> DENIED.
8. **Invalid Enum Value Poisoning:** `grade: "Class 99"` or `eventType: "ARBITRARY"` -> DENIED.
9. **Oversized Summary String:** `summary` of 5,000 chars -> DENIED (`summary.size() <= 240`).
10. **Mutating Append-Only Quiz Attempt:** Student calls `update` or `delete` on `/quizAttempts/{id}` -> DENIED.
11. **Self-Promoting to Teacher:** Student creates `/teachers/{uid}` -> DENIED (`isTeacher()` required).
12. **Unverified Email Admin Spoof:** Unverified token claiming `firdhouse.j0406@gmail.com` with `email_verified: false` -> DENIED.
