# Master Whiteboard — Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict Ownership & PII Isolation:**
   - `/users/{userId}`: Only the verified owner (`request.auth.uid == userId`) can `get`, `create`, or `update`. No `list` scraping allowed.
   - `/tutor_batches`, `/tutor_students`, `/tutor_sessions`, `/tutor_payments`: Strictly `ownerId == request.auth.uid`.
2. **Board Master Gate (Relational Sync):**
   - `/boards/{boardId}`: Owned by `ownerId`. `list` enforces `resource.data.ownerId == request.auth.uid`.
   - `/boards/{boardId}/pages/{pageId}` and `/versions/{versionId}`: Access verified synchronously against the parent board document (`ownerId`, `shareMode`, or verified `collaboratorEmails`).
   - `/boards/{boardId}/shares/{shareId}`: Managed strictly by board owner.
3. **Verified Identity:** Every read and write requires `request.auth != null && request.auth.token.email_verified == true`.
4. **Immutability & Temporal Integrity:** `ownerId`, `boardId`, `uid`, and `createdAt` cannot change after creation. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
5. **Bounded Fields & Anti-Shadow Keys:** Exact key allowlists (`hasAll` + `hasOnly`) on create, action-based `affectedKeys().hasOnly(...)` on update, strict `.size()` caps on every string and array (`strokes <= 400`, `tags <= 15`, `collaboratorEmails <= 20`, `presentIds/absentIds <= 200`).
6. **Storage Rules:** Default deny; owner-only asset/version/export uploads with strict MIME allowlists and size caps (10 MB assets, 15 MB snapshots, 25 MB exports).

## 2. The "Dirty Dozen" Attack Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read/write on `/boards/b1` or `/tutor_students/s1`.
2. Unverified email (`email_verified: false`) creating `/boards/b1`.
3. Identity spoofing: User A creating `/boards/b1` with `ownerId: "userB"`.
4. Cross-tenant private board read: User A reading `/boards/bB` (`shareMode: "private"`).
5. Blanket `list` scraping on `/boards` or `/users` without owner filter.
6. Shadow field injection on create (`isAdmin: true` on `/boards/b1` or `/users/u1`).
7. Shadow field injection on update (`role: "owner"` on `/boards/b1/pages/p1`).
8. Orphaned page creation under a nonexistent `boardId`.
9. ID poisoning with 200-char or invalid characters (`bad$id!`).
10. Immortal field tampering (`ownerId`, `boardId`, or `createdAt` modified on update).
11. Client timestamp forgery (`createdAt` != `request.time`).
12. Array/size poisoning (`strokes` > 400, `collaboratorEmails` > 20, `text` > 200k chars, `paidAmount: -500`).
