/**
 * Security Rules Specification Verification Suite (Dirty Dozen Test Matrix)
 * Verifies every adversarial payload defined in security_spec.md against firestore.rules.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
  rationale: string;
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Shadow Field Injection on Transaction Create',
    collectionPath: '/households/fam_01/transactions/tx_01',
    operation: 'create',
    auth: { uid: 'suami_uid', email_verified: true },
    payload: {
      householdId: 'fam_01',
      type: 'expense',
      date: '2026-12-03',
      title: 'Belanja Dapur',
      category: 'Belanja dapur',
      categoryGroup: 'Kebutuhan Rumah Tangga',
      amount: 150000,
      source: '',
      paymentMethod: 'Tunai',
      accountId: 'acc_01',
      toAccountId: '',
      savingsGoalId: '',
      debtId: '',
      notes: '',
      receiptId: '',
      hasReceipt: false,
      clientRequestId: 'req_01',
      recordedByUid: 'suami_uid',
      recordedByName: 'Budi',
      recordedByRole: 'suami',
      updatedByUid: 'suami_uid',
      updatedByName: 'Budi',
      editHistory: [],
      isAdmin: true,
    },
    expectedResult: 'PERMISSION_DENIED',
    rationale: 'Rejected by isValidTransaction hasOnly strict schema guard.',
  },
  {
    id: 2,
    name: 'Cross-Household Read Attempt',
    collectionPath: '/households/fam_01/transactions',
    operation: 'list',
    auth: { uid: 'outsider_uid', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
    rationale: 'Rejected by isHouseholdMember(householdId) Master Gate.',
  },
  {
    id: 3,
    name: 'Third-Party Household Hijack When Full',
    collectionPath: '/households/fam_01',
    operation: 'update',
    auth: { uid: 'outsider_uid', email_verified: true },
    payload: { memberIds: ['suami_uid', 'istri_uid', 'outsider_uid'] },
    expectedResult: 'PERMISSION_DENIED',
    rationale: 'Rejected because memberIds.size() <= 2 and existing().memberIds.size() == 1 is required to join.',
  },
  {
    id: 4,
    name: 'PII Read Leak on Users Collection',
    collectionPath: '/users/suami_uid',
    operation: 'get',
    auth: { uid: 'istri_uid', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
    rationale: 'Rejected by strict isOwner(userId) PII isolation.',
  },
  {
    id: 5,
    name: 'Unverified Email Write',
    collectionPath: '/households/fam_01/transactions/tx_02',
    operation: 'create',
    auth: { uid: 'suami_uid', email_verified: false },
    expectedResult: 'PERMISSION_DENIED',
    rationale: 'Rejected by isVerifiedUser() checking request.auth.token.email_verified == true.',
  },
  {
    id: 6,
    name: 'Identity Spoofing on Transaction Create',
    collectionPath: '/households/fam_01/transactions/tx_03',
    operation: 'create',
    auth: { uid: 'suami_uid', email_verified: true },
    payload: { recordedByUid: 'istri_uid' },
    expectedResult: 'PERMISSION_DENIED',
    rationale: 'Rejected by incoming().recordedByUid == request.auth.uid.',
  },
  {
    id: 7,
    name: 'Immutable Field Mutation on Transaction Update',
    collectionPath: '/households/fam_01/transactions/tx_01',
    operation: 'update',
    auth: { uid: 'istri_uid', email_verified: true },
    payload: { recordedByUid: 'istri_uid' },
    expectedResult: 'PERMISSION_DENIED',
    rationale: 'Rejected by immutable check incoming().recordedByUid == existing().recordedByUid.',
  },
  {
    id: 8,
    name: 'Client-Forged Timestamp on Create',
    collectionPath: '/households/fam_01/transactions/tx_04',
    operation: 'create',
    auth: { uid: 'suami_uid', email_verified: true },
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
    rationale: 'Rejected by temporal integrity check incoming().createdAt == request.time.',
  },
  {
    id: 9,
    name: 'Negative Amount Poisoning',
    collectionPath: '/households/fam_01/transactions/tx_05',
    operation: 'create',
    auth: { uid: 'suami_uid', email_verified: true },
    payload: { amount: -500000 },
    expectedResult: 'PERMISSION_DENIED',
    rationale: 'Rejected by isValidTransaction checking data.amount > 0.',
  },
  {
    id: 10,
    name: 'ID Poisoning Attack',
    collectionPath: '/households/fam_01/transactions/invalid id with spaces and 200 chars',
    operation: 'create',
    auth: { uid: 'suami_uid', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
    rationale: 'Rejected by isValidId(transactionId) regex and 128-char length cap.',
  },
  {
    id: 11,
    name: 'Terminal State Mutation on Settled Debt',
    collectionPath: '/households/fam_01/debts/debt_01',
    operation: 'update',
    auth: { uid: 'suami_uid', email_verified: true },
    payload: { initialAmount: 999999999, status: 'lunas' },
    expectedResult: 'PERMISSION_DENIED',
    rationale: 'Rejected because editing initialAmount is blocked once existing().status == "lunas".',
  },
  {
    id: 12,
    name: 'Blanket Collection Scraping on Invites and Households',
    collectionPath: '/householdInvites',
    operation: 'list',
    auth: { uid: 'outsider_uid', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
    rationale: 'Rejected by explicit allow list: if false on /users, /households, and /householdInvites.',
  },
];
