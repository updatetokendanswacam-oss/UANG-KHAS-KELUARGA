# Security Specification — Keuangan Rumah Tangga

## 1. Data Invariants
1. **Strict Household Isolation**: Only authenticated, email-verified members listed in `/households/{householdId}.memberIds` (max 2 members: Suami and Istri) may read or write any document inside `/households/{householdId}` and its subcollections (`members`, `accounts`, `transactions`, `budgets`, `savings`, `debts`, `receipts`).
2. **PII Isolation**: `/users/{userId}` contains user email addresses and is strictly readable/writable only by `request.auth.uid == userId`. No blanket reads or listing are permitted on `/users`.
3. **Bounded Household Membership**: `memberIds` on `/households/{householdId}` is strictly bounded to `size() >= 1 && size() <= 2`. Joining via invite code requires `inviteLocked == false`, `existing().memberIds.size() < 2`, and atomically creates the joining user's `/members/{uid}` document.
4. **No Shadow Fields**: Every create checks `hasAll` and `hasOnly` against the exact blueprint schema; every update checks `affectedKeys().hasOnly(...)` inside named action branches wrapped by `isValid[Entity](incoming())`.
5. **Immutable Audit & Ownership Fields**: `ownerId`, `householdId`, `createdAt`, `recordedByUid`, `createdByUid` cannot be modified after creation.
6. **Temporal Integrity**: `createdAt == request.time` on create and `updatedAt == request.time` on update.
7. **Positive Monetary Integrity**: Transaction `amount > 0`, Budget `limitAmount > 0`, SavingsGoal `targetAmount > 0`, DebtRecord `initialAmount > 0` and `paidAmount >= 0`.
8. **Zero Unverified Writes**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
9. **No Blanket List Scraping**: `/users`, `/households`, and `/householdInvites` prohibit `list`. All household subcollections require membership AND `resource.data.householdId == householdId`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Shadow Field Injection on Transaction Create**: Valid transaction payload plus `isAdmin: true`.
2. **Cross-Household Read Attempt**: Authenticated user C (not in `memberIds`) attempts `get` or `list` on `/households/fam1/transactions`.
3. **Third-Party Household Hijack**: User C attempts to append their UID to `/households/fam1.memberIds` when `memberIds.size() == 2` or `inviteLocked == true`.
4. **PII Read Leak**: Authenticated user B attempts `get` on `/users/userA`.
5. **Unverified Email Write**: User with `email_verified: false` attempts to create a transaction.
6. **Identity Spoofing on Transaction Create**: User A tries to create a transaction with `recordedByUid: "userB"`.
7. **Immutable Field Mutation**: Household member attempts to change `createdAt` or `recordedByUid` during a transaction update.
8. **Client-Forged Timestamp**: Household member sends a fixed historical timestamp for `createdAt` instead of `request.time`.
9. **Negative Amount Poisoning**: Household member attempts to create a transaction with `amount: -500000`.
10. **ID Poisoning Attack**: User attempts to write a document with a 200-character invalid ID containing spaces/slashes.
11. **Terminal State Violation on Debt**: Attempt to alter `initialAmount` or `kind` after debt status is `'lunas'` without reopening or via disallowed fields.
12. **Blanket Collection Scraping**: Authenticated user attempts `list` on `/households` or `/householdInvites` or `/users`.
