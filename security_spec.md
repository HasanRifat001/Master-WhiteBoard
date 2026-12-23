# Tutor's Tracker — Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict Ownership (PII Isolation):** Every document in `tutor_batches`, `tutor_students`, `tutor_sessions`, and `tutor_payments` contains `ownerId == request.auth.uid`. No user may read, list, create, update, or delete another user's documents.
2. **Verified Identity:** All read/write operations require `request.auth != null && request.auth.token.email_verified == true`.
3. **Referential Integrity:**
   - Creating a `tutor_students` or `tutor_sessions` document requires the referenced `batchId` document to exist and belong to `request.auth.uid`.
   - Creating a `tutor_payments` document requires the referenced `studentId` document to exist and belong to `request.auth.uid`.
4. **Immutability:** `ownerId` and `createdAt` can never change on update. `batchId` on sessions and `studentId` on payments cannot be re-pointed after creation.
5. **Temporal Integrity:** `createdAt == request.time` on create; `updatedAt == request.time` on both create and update.
6. **Bounded Fields & Anti-Shadow Keys:** Exact key allowlists on `create`, `affectedKeys().hasOnly(...)` action branches on `update`, strict `.size()` bounds on every string and array (`presentIds` / `absentIds` max 200 elements, element 0 verified as string when non-empty).
7. **Path Variable Hardening:** Single-document operations validate `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, length 1–128). `list` queries enforce `resource.data.ownerId == request.auth.uid`.

## 2. The "Dirty Dozen" Attack Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated read/write:** Request with `auth = null` on `/tutor_students/s1`.
2. **Unverified email spoof:** Authenticated user with `email_verified: false` creating `/tutor_batches/b1`.
3. **Identity spoofing (create):** User A creating `/tutor_batches/b1` with `ownerId: "userB"`.
4. **Cross-tenant PII read:** User A calling `get` on `/tutor_students/sB` where `resource.data.ownerId == "userB"`.
5. **Blanket list scraping:** User A calling `list` on `/tutor_students` without `where('ownerId', '==', 'userA')`.
6. **Shadow field injection (create):** Creating `/tutor_batches/b1` with extra key `isAdmin: true`.
7. **Shadow field injection (update):** Updating `/tutor_students/s1` with extra key `role: "superadmin"`.
8. **Orphaned student record:** Creating `/tutor_students/s1` with nonexistent `batchId: "ghost_batch"` or another teacher's batch.
9. **ID poisoning:** Creating `/tutor_batches/` with a 200-char ID or invalid characters `bad$id!`.
10. **Immortal field tampering:** Updating `/tutor_payments/p1` to modify `ownerId` or `createdAt`.
11. **Client timestamp forgery:** Creating `/tutor_batches/b1` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
12. **Array/value poisoning:** Updating `/tutor_sessions/sess1` with `presentIds` containing 201 items or `[123]` (non-string first element), or `paidAmount: -500`.
