# EditPeak Studio — Firestore Security Specification

## 1. Data Invariants
1. **Default Deny**: Every unmatched path in Cloud Firestore denies all read and write operations.
2. **Verified Admin Gate**: Only a signed-in user with `request.auth.token.email_verified == true` who either matches the bootstrapped owner email (`editpeakstudio@gmail.com`) or has a trusted `/admins/{uid}` document can create, update, or delete portfolio content or read hidden items.
3. **Public Read Isolation**: Unauthenticated visitors and non-admin signed-in users can read (`get`/`list`) documents from `/videos`, `/projects`, `/services`, and `/siteContent` **only when `resource.data.status == 'visible'`**. Hidden records are never exposed publicly.
4. **Admin Role Isolation**: Only the bootstrapped verified primary admin can create, update, or delete `/admins/{adminUid}` documents. Users can read only their own `/admins/{request.auth.uid}` document to verify authorization; listing `/admins` is strictly restricted to admins.
5. **Schema & Temporal Integrity**: Every write requires exact key allowlisting (`hasAll` + `hasOnly`), strict types and `.size()` limits, safe `http(s)://` URL patterns, `ownerId == request.auth.uid` on create, immutable `ownerId` and `createdAt` on update, and server timestamp equality (`== request.time`).

## 2. The "Dirty Dozen" Attack Payloads (All Must Be Denied)
1. **Unauthenticated video creation**: `POST /videos/evil-1` with no auth token.
2. **Non-admin signed-in video write**: Authenticated non-admin (`other@example.com`, `email_verified: true`) tries `create /videos/evil-2`.
3. **Spoofed unverified admin email**: Auth token has `email: "editpeakstudio@gmail.com"`, `email_verified: false` tries `create /videos/evil-3` or `get /admins/{uid}`.
4. **Hidden video read by public visitor**: Unauthenticated `get /videos/hidden-doc` where `status == 'hidden'`.
5. **Unbounded public list query**: Unauthenticated `list /videos` without `where('status', '==', 'visible')`.
6. **Shadow/ghost field injection**: Admin sends `create /videos/v1` with extra key `"isAdmin": true`.
7. **Privilege escalation via `/admins`**: Non-admin writes `set /admins/{selfUid}` with `{ role: "admin", email: "attacker@example.com" }`.
8. **XSS URL poisoning**: Admin or attacker writes `videoUrl: "javascript:alert(1)"` or `thumbnailUrl: "data:text/html,..."`.
9. **ID poisoning / oversized document ID**: Write targeting `/videos/` + 200-char string with illegal characters (`$#@!`).
10. **Immutable field tampering**: Update changes `ownerId` or `createdAt` to a different value.
11. **Client-forged timestamp**: Create sends `createdAt` in the past or future (`!= request.time`).
12. **Value poisoning on update**: Update sends `status: "published"` (outside enum `['visible', 'hidden']`) or `title` exceeding `120` characters.

## 3. Verification Runner
See `firestore.rules.test.ts` for automated validation of the ruleset invariants and all Dirty Dozen cases.
