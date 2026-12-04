import type { Timestamp } from 'firebase/firestore';

export type MemberRole = 'suami' | 'istri';

export type AccountType = 'kas_suami' | 'kas_istri' | 'bank' | 'ewallet' | 'tabungan';

export type TransactionType =
  | 'income'
  | 'expense'
  | 'transfer'
  | 'saving_in'
  | 'saving_out'
  | 'debt_payment'
  | 'receivable_payment';

export type SavingsCategory =
  | 'dana_darurat'
  | 'tabungan_rumah'
  | 'tabungan_kendaraan'
  | 'tabungan_pendidikan'
  | 'tabungan_liburan'
  | 'tabungan_masa_depan';

export type DebtKind = 'utang' | 'piutang';
export type DebtStatus = 'belum_lunas' | 'lunas';

export type NavTab =
  | 'dashboard'
  | 'pemasukan'
  | 'pengeluaran'
  | 'anggaran'
  | 'tabungan'
  | 'utang_piutang'
  | 'rekening'
  | 'riwayat'
  | 'laporan'
  | 'bukti'
  | 'pengaturan';

// Blueprint-synced volumetric length limits
export const LIMITS = {
  DISPLAY_NAME_MAX: 80,
  HOUSEHOLD_NAME_MAX: 80,
  ACCOUNT_NAME_MAX: 80,
  ACCOUNT_NUMBER_MAX: 40,
  TX_TITLE_MAX: 120,
  TX_CATEGORY_MAX: 80,
  TX_SOURCE_MAX: 100,
  TX_PAYMENT_METHOD_MAX: 60,
  TX_NOTES_MAX: 500,
  BUDGET_NOTES_MAX: 240,
  SAVINGS_NAME_MAX: 100,
  SAVINGS_NOTES_MAX: 300,
  DEBT_PARTY_MAX: 100,
  DEBT_NOTES_MAX: 400,
  RECEIPT_DATA_MAX: 450000,
  EDIT_HISTORY_MAX: 20,
} as const;

export const INCOME_CATEGORIES: string[] = [
  'Gaji suami',
  'Gaji istri',
  'Bonus',
  'THR',
  'Usaha sampingan',
  'Pendapatan tambahan',
  'Hasil penjualan',
  'Pemasukan lainnya',
];

export interface ExpenseCategoryGroup {
  group: string;
  items: string[];
}

export const EXPENSE_CATEGORY_GROUPS: ExpenseCategoryGroup[] = [
  {
    group: 'Kebutuhan Rumah Tangga',
    items: [
      'Belanja dapur',
      'Beras dan sembako',
      'Sayuran dan lauk',
      'Belanja bulanan',
      'Perlengkapan rumah',
    ],
  },
  {
    group: 'Tagihan Bulanan',
    items: [
      'Token listrik',
      'Tagihan listrik',
      'Air dan PDAM',
      'Internet dan WiFi',
      'Pulsa dan paket data',
    ],
  },
  {
    group: 'Transportasi',
    items: [
      'Bensin',
      'Parkir',
      'Tol',
      'Servis kendaraan',
      'Pajak kendaraan',
    ],
  },
  {
    group: 'Keluarga',
    items: [
      'Kebutuhan anak',
      'Pendidikan',
      'Uang sekolah',
      'Kesehatan',
      'Obat-obatan',
      'Kebutuhan pribadi suami',
      'Kebutuhan pribadi istri',
    ],
  },
  {
    group: 'Kewajiban',
    items: [
      'Cicilan rumah',
      'Cicilan kendaraan',
      'Pinjaman',
      'Angsuran lainnya',
    ],
  },
  {
    group: 'Kebutuhan Tambahan',
    items: [
      'Hiburan',
      'Rekreasi',
      'Makan di luar',
      'Sosial dan keluarga',
      'Pengeluaran lainnya',
    ],
  },
];

export const ALL_EXPENSE_CATEGORIES: string[] = EXPENSE_CATEGORY_GROUPS.flatMap((g) => g.items);

export function getExpenseGroupForCategory(category: string): string {
  const found = EXPENSE_CATEGORY_GROUPS.find((g) => g.items.includes(category));
  return found ? found.group : 'Kebutuhan Tambahan';
}

export const PAYMENT_METHODS: string[] = [
  'Tunai',
  'Transfer Bank',
  'QRIS',
  'Dompet Digital',
  'Kartu Debit',
  'Kartu Kredit',
  'Auto Debit',
];

export const RECEIVE_METHODS: string[] = [
  'Transfer Bank',
  'Tunai',
  'Dompet Digital',
  'QRIS',
  'Payroll / Otomatis',
];

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  kas_suami: 'Kas Suami',
  kas_istri: 'Kas Istri',
  bank: 'Rekening Bank',
  ewallet: 'Dompet Digital',
  tabungan: 'Tabungan Keluarga',
};

export const SAVINGS_CATEGORY_LABELS: Record<SavingsCategory, string> = {
  dana_darurat: 'Dana Darurat',
  tabungan_rumah: 'Tabungan Rumah',
  tabungan_kendaraan: 'Tabungan Kendaraan',
  tabungan_pendidikan: 'Tabungan Pendidikan',
  tabungan_liburan: 'Tabungan Liburan',
  tabungan_masa_depan: 'Tabungan Masa Depan',
};

export const ROLE_LABELS: Record<MemberRole, string> = {
  suami: 'Suami',
  istri: 'Istri',
};

export const TX_TYPE_LABELS: Record<TransactionType, string> = {
  income: 'Pemasukan',
  expense: 'Pengeluaran',
  transfer: 'Transfer Rekening',
  saving_in: 'Setor Tabungan',
  saving_out: 'Ambil Tabungan',
  debt_payment: 'Bayar Utang',
  receivable_payment: 'Terima Piutang',
};

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: MemberRole;
  householdId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Household {
  id: string;
  name: string;
  ownerId: string;
  inviteCode: string;
  inviteLocked: boolean;
  memberIds: string[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface HouseholdMember {
  id: string;
  uid: string;
  householdId: string;
  displayName: string;
  role: MemberRole;
  joinedAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Account {
  id: string;
  householdId: string;
  name: string;
  type: AccountType;
  initialBalance: number;
  accountNumber: string;
  notes: string;
  createdByUid: string;
  createdByName: string;
  updatedByUid: string;
  updatedByName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TransactionEditEntry {
  editedAt: string;
  editedByName: string;
  editedByRole: MemberRole;
  summary: string;
}

export interface Transaction {
  id: string;
  householdId: string;
  type: TransactionType;
  date: string; // YYYY-MM-DD
  title: string;
  category: string;
  categoryGroup: string;
  amount: number;
  source: string;
  paymentMethod: string;
  accountId: string;
  toAccountId: string;
  savingsGoalId: string;
  debtId: string;
  notes: string;
  receiptId: string;
  hasReceipt: boolean;
  clientRequestId: string;
  recordedByUid: string;
  recordedByName: string;
  recordedByRole: MemberRole;
  updatedByUid: string;
  updatedByName: string;
  editHistory: TransactionEditEntry[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  isPendingOffline?: boolean;
}

export interface Budget {
  id: string;
  householdId: string;
  month: string; // YYYY-MM
  category: string;
  limitAmount: number;
  notes: string;
  createdByUid: string;
  createdByName: string;
  updatedByUid: string;
  updatedByName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SavingsGoal {
  id: string;
  householdId: string;
  name: string;
  category: SavingsCategory;
  targetAmount: number;
  initialAmount: number;
  startDate: string;
  targetDate: string;
  linkedAccountId: string;
  notes: string;
  createdByUid: string;
  createdByName: string;
  updatedByUid: string;
  updatedByName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DebtRecord {
  id: string;
  householdId: string;
  kind: DebtKind;
  partyName: string;
  initialAmount: number;
  paidAmount: number;
  date: string;
  dueDate: string;
  status: DebtStatus;
  notes: string;
  createdByUid: string;
  createdByName: string;
  updatedByUid: string;
  updatedByName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Receipt {
  id: string;
  householdId: string;
  transactionId: string;
  title: string;
  date: string;
  amount: number;
  category: string;
  imageData: string;
  fileName: string;
  mimeType: 'image/jpeg' | 'image/webp' | 'image/png';
  uploadedByUid: string;
  uploadedByName: string;
  uploadedByRole: MemberRole;
  createdAt?: Timestamp;
}

export interface QueuedTransactionPayload {
  clientRequestId: string;
  householdId: string;
  type: TransactionType;
  date: string;
  title: string;
  category: string;
  categoryGroup: string;
  amount: number;
  source: string;
  paymentMethod: string;
  accountId: string;
  toAccountId: string;
  savingsGoalId: string;
  debtId: string;
  notes: string;
  queuedAt: string;
}
