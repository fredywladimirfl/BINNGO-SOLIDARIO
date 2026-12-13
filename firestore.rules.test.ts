/**
 * Adversarial Security Rules Specification Tests ("Dirty Dozen")
 * Verifies that all unauthorized, malformed, or spoofed payloads are rejected by firestore.rules.
 */

export const DIRTY_DOZEN_CASES = [
  {
    name: '1. Unauthenticated Create Event',
    path: 'events/evt-unauth',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '2. Unverified Email Spoof',
    path: 'events/evt-unverified',
    auth: { uid: 'user-a', token: { email: 'a@example.com', email_verified: false } },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Identity Spoofing on Create',
    path: 'events/evt-spoof',
    auth: { uid: 'user-a', token: { email: 'a@example.com', email_verified: true } },
    payload: { ownerId: 'user-b' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '4. Shadow Field Injection',
    path: 'events/evt-shadow',
    auth: { uid: 'user-a', token: { email: 'a@example.com', email_verified: true } },
    payload: { isAdminVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '5. Oversized / Invalid Document ID',
    path: 'events/invalid$id$' + 'x'.repeat(150),
    auth: { uid: 'user-a', token: { email: 'a@example.com', email_verified: true } },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '6. Orphaned Subcollection Write',
    path: 'events/non-existent/prizes/p-1',
    auth: { uid: 'user-a', token: { email: 'a@example.com', email_verified: true } },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '7. Cross-Owner Subcollection Hijack',
    path: 'events/evt-owned-by-a/cards/c-1',
    auth: { uid: 'user-b', token: { email: 'b@example.com', email_verified: true } },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. Invalid Card Array Length',
    path: 'events/evt-owned-by-a/cards/c-bad',
    auth: { uid: 'user-a', token: { email: 'a@example.com', email_verified: true } },
    payload: { numbers: [1, 2, 3] },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '9. Client-Forged Timestamp',
    path: 'events/evt-owned-by-a/prizes/p-forged',
    auth: { uid: 'user-a', token: { email: 'a@example.com', email_verified: true } },
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Immutable Owner Reassignment on Update',
    path: 'events/evt-owned-by-a',
    auth: { uid: 'user-a', token: { email: 'a@example.com', email_verified: true } },
    payload: { ownerId: 'user-b' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Value Poisoning on Update',
    path: 'events/evt-owned-by-a',
    auth: { uid: 'user-a', token: { email: 'a@example.com', email_verified: true } },
    payload: { drawnNumbers: 'not-an-array' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Unauthorized Blanket List Query',
    path: 'events',
    auth: { uid: 'user-b', token: { email: 'b@example.com', email_verified: true } },
    expected: 'PERMISSION_DENIED',
  },
];
