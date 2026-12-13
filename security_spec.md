# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Event Ownership**: Every `BenefitEvent` in `/events/{eventId}` belongs strictly to a single verified `ownerId` matching `request.auth.uid`. Unauthenticated users and non-owners cannot read, list, create, update, or delete events.
2. **Master Gate on Subcollections**: A `Prize` (`/events/{eventId}/prizes/{prizeId}`) and a `VirtualCard` (`/events/{eventId}/cards/{cardId}`) cannot be created or modified unless the parent `/events/{eventId}` exists and its `ownerId` matches `request.auth.uid`.
3. **Strict Shape & Size Bounds**: Every document enforces exact `keys().hasAll(...)` and `keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` per action on update, string length ceilings, valid ID regex (`^[a-zA-Z0-9_\-]+$`), and bounded arrays (`drawnNumbers.size() <= 75`, `numbers.size() == 25`).
4. **PII Isolation**: Buyer names and contacts (`buyerName`, `buyerContact`) live inside `/events/{eventId}/cards/{cardId}` which is readable and writable exclusively by the authenticated event owner (`ownerId == request.auth.uid`) or verified admin.
5. **Temporal Integrity & Immutability**: `createdAt == request.time` on create; `createdAt`, `id`, `ownerId`, and `eventId` are immutable on update; `updatedAt == request.time` on update.
6. **Terminal State Lock**: Once a `BenefitEvent` reaches `status == 'archived'`, no further updates are permitted unless performed by a verified admin.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Create**: Unauthenticated client attempts `create` on `/events/evt-1`.
2. **Unverified Email Spoof**: Signed-in user with `email_verified: false` attempts `create` on `/events/evt-1`.
3. **Identity Spoofing on Event**: User A creates `/events/evt-1` with `ownerId: "user-B"`.
4. **Shadow Field Injection**: Owner creates `/events/evt-1` with extra ghost field `isAdminVerified: true`.
5. **Oversized ID Poisoning**: Owner creates `/events/<200-char-id>` or `/events/bad$id`.
6. **Subcollection Orphan Write**: Owner creates `/events/missing-evt/prizes/p-1` where parent event does not exist.
7. **Cross-Owner Subcollection Hijack**: User B creates `/events/evt-owned-by-A/cards/c-1` setting `ownerId: "user-B"`.
8. **Invalid Bingo Card Array Size**: Owner creates a `VirtualCard` with `numbers` array of length 10 instead of 25.
9. **Client-Forged Timestamp**: Owner creates a `Prize` with `createdAt` set to a past date instead of `serverTimestamp()`.
10. **Immutable Owner Mutation**: Owner updates `/events/evt-1` attempting to reassign `ownerId` or `createdAt`.
11. **Value Poisoning on Update**: Owner updates `drawnNumbers` on `/events/evt-1` with a string instead of a list of ints.
12. **Blanket List Query Scraping**: User B runs `list` on `/events` without scoping to their own `ownerId`.
