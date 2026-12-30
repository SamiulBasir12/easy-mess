# Easy Mess — Security Specification & Threat Model

## 1. Data Invariants
1. **Master Gate**: Every subcollection under `/messes/{messId}/...` requires the requester to be an authenticated, email-verified user with an `active` member record in `/messes/{messId}/members/{request.auth.uid}`. Removing a member immediately revokes all read/write access.
2. **PII Isolation**: User email addresses are stored exclusively inside `/users/{userId}` and are strictly owner-only (`request.auth.uid == userId`). Shared member roster docs (`/messes/{messId}/members/{memberUid}`) contain zero email addresses or phone numbers.
3. **Zero Self-Assigned Admin**: Users cannot set `role: "admin"` on their own `/users/{userId}` document (no role field exists there) and cannot join an existing mess via invite code with `role: "admin"`. Only the mess creator creating a brand-new mess atomically or an existing mess admin can assign the `admin` role.
4. **No Collection Scraping**: `allow list` is explicitly denied (`false`) on `/users`, `/messes`, and `/inviteCodes`. Invite resolution only supports direct `get` with an exact unguessable code.
5. **Financial Integrity**: Regular members can only create deposit entries for themselves with `status: "pending"`. Only mess admins can create confirmed deposits or approve pending deposits.
6. **Temporal & Structural Integrity**: Every document strictly validates required and allowed keys (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly` on update), string length bounds, ID regex patterns, positive monetary bounds, `totalMeals == breakfast + lunch + dinner + guestMeals`, and server timestamps (`request.time`).
7. **Atomic Onboarding**: Creating a mess requires simultaneously creating the creator's admin member record via `existsAfter` / `getAfter`. Joining via invite code validates an active `/inviteCodes/{code}` document and prevents duplicate member overwrites.

## 2. The "Dirty Dozen" Attack Payloads (All MUST Return `PERMISSION_DENIED`)

1. **Unverified Admin Spoof**: `{ "email": "admin@example.com", "email_verified": false }` attempting write to `/messes/mess1/expenses/e1`.
2. **Cross-Tenant Read**: Authenticated user NOT in `messA` attempting `get` or `list` on `/messes/messA/meals`.
3. **Self-Assigned Admin on Join**: Joining `messA` via valid invite code with `{ "role": "admin", "status": "active", ... }`.
4. **Role Escalation via Update**: Regular member updating own `/messes/messA/members/{uid}` with `{ "role": "admin" }`.
5. **Self-Confirmed Deposit**: Regular member creating `/messes/messA/deposits/d1` with `{ "memberUid": "{uid}", "amount": 5000, "status": "confirmed" }`.
6. **Meal Math Tampering**: Creating `/messes/messA/meals/m1` with `{ "breakfast": 1, "lunch": 1, "dinner": 1, "guestMeals": 0, "totalMeals": 0 }`.
7. **Negative Expense Injection**: Creating `/messes/messA/expenses/e1` with `{ "amount": -2500, "items": "Refund trick" }`.
8. **Shadow Field Injection**: Updating `/messes/messA` with extra ghost field `{ "isVerified": true, "name": "New Name" }`.
9. **ID Poisoning**: Creating a document with a 200-character or symbol-injected ID `/messes/messA/expenses/../../bad$id`.
10. **PII Scrape**: Authenticated user `userB` calling `get` on `/users/userA` or `list` on `/users`.
11. **Invite Code Enumeration**: Calling `list` on `/inviteCodes` to enumerate active mess codes.
12. **Timestamp Forgery**: Creating an expense with a client-forged `createdAt` from 1999 instead of `serverTimestamp()`.
