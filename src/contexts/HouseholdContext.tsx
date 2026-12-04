import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  generateInviteCode,
  generateSafeId,
  getTodayISO,
  sanitizeText,
} from '../lib/format';
import {
  enqueueOfflineTransaction,
  loadOfflineQueue,
  removeFromOfflineQueue,
} from '../lib/offlineQueue';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import type {
  Account,
  AccountType,
  Budget,
  DebtKind,
  DebtRecord,
  Household,
  HouseholdMember,
  MemberRole,
  QueuedTransactionPayload,
  Receipt,
  SavingsCategory,
  SavingsGoal,
  Transaction,
  TransactionEditEntry,
  TransactionType,
  UserProfile,
} from '../types/finance';
import { LIMITS } from '../types/finance';

export interface ToastMessage {
  id: string;
  type: 'success' | 'warning' | 'error';
  text: string;
}

export interface SaveTransactionInput {
  type: TransactionType;
  date: string;
  title: string;
  category: string;
  categoryGroup: string;
  amount: number;
  source?: string;
  paymentMethod?: string;
  accountId: string;
  toAccountId?: string;
  savingsGoalId?: string;
  debtId?: string;
  notes?: string;
  receiptFile?: {
    dataUrl: string;
    mimeType: 'image/jpeg' | 'image/webp' | 'image/png';
    fileName: string;
  } | null;
}

interface HouseholdContextValue {
  user: User | null;
  authLoading: boolean;
  dataLoading: boolean;
  userProfile: UserProfile | null;
  household: Household | null;
  members: HouseholdMember[];
  accounts: Account[];
  transactions: Transaction[];
  budgets: Budget[];
  savingsGoals: SavingsGoal[];
  debts: DebtRecord[];
  receipts: Receipt[];
  offlineQueue: QueuedTransactionPayload[];
  isSyncingQueue: boolean;
  toast: ToastMessage | null;
  showToast: (type: ToastMessage['type'], text: string) => void;
  clearToast: () => void;

  // Auth & Household Pairing
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  createHousehold: (householdName: string, displayName: string, role: MemberRole) => Promise<void>;
  joinHousehold: (inviteCode: string, displayName: string, role: MemberRole) => Promise<void>;
  updateHouseholdSettings: (updates: { name?: string; inviteLocked?: boolean }) => Promise<void>;
  regenerateInviteCode: () => Promise<string>;
  updateMyProfile: (displayName: string, role: MemberRole) => Promise<void>;

  // Core CRUD
  addTransaction: (input: SaveTransactionInput) => Promise<{ savedToServer: boolean; id: string }>;
  updateTransaction: (tx: Transaction, input: SaveTransactionInput) => Promise<void>;
  deleteTransaction: (tx: Transaction) => Promise<void>;
  syncOfflineQueue: () => Promise<void>;
  removeQueuedTransaction: (clientRequestId: string) => void;

  addAccount: (input: {
    name: string;
    type: AccountType;
    initialBalance: number;
    accountNumber: string;
    notes: string;
  }) => Promise<void>;
  updateAccount: (
    account: Account,
    input: {
      name: string;
      type: AccountType;
      initialBalance: number;
      accountNumber: string;
      notes: string;
    }
  ) => Promise<void>;
  deleteAccount: (accountId: string) => Promise<void>;

  saveBudget: (input: {
    id?: string;
    month: string;
    category: string;
    limitAmount: number;
    notes: string;
  }) => Promise<void>;
  deleteBudget: (budgetId: string) => Promise<void>;
  copyBudgetsFromPreviousMonth: (targetMonth: string) => Promise<number>;
  applyDefaultBudgetTemplate: (targetMonth: string) => Promise<number>;

  saveSavingsGoal: (input: {
    id?: string;
    name: string;
    category: SavingsCategory;
    targetAmount: number;
    initialAmount: number;
    startDate: string;
    targetDate: string;
    linkedAccountId: string;
    notes: string;
  }) => Promise<void>;
  deleteSavingsGoal: (goalId: string) => Promise<void>;
  recordSavingsMovement: (input: {
    goal: SavingsGoal;
    direction: 'saving_in' | 'saving_out';
    amount: number;
    date: string;
    accountId: string;
    notes: string;
  }) => Promise<void>;

  saveDebtRecord: (input: {
    id?: string;
    kind: DebtKind;
    partyName: string;
    initialAmount: number;
    paidAmount?: number;
    date: string;
    dueDate: string;
    notes: string;
  }) => Promise<void>;
  recordDebtPayment: (input: {
    debt: DebtRecord;
    amount: number;
    date: string;
    accountId: string;
    paymentMethod: string;
    notes: string;
  }) => Promise<void>;
  reopenDebtRecord: (debt: DebtRecord) => Promise<void>;
  deleteDebtRecord: (debtId: string) => Promise<void>;

  uploadStandaloneReceipt: (input: {
    title: string;
    date: string;
    amount: number;
    category: string;
    transactionId?: string;
    dataUrl: string;
    mimeType: 'image/jpeg' | 'image/webp' | 'image/png';
    fileName: string;
  }) => Promise<void>;
  deleteReceipt: (receipt: Receipt) => Promise<void>;
  restoreBackupJSON: (jsonText: string) => Promise<{ restoredCount: number }>;
}

const HouseholdContext = createContext<HouseholdContextValue | null>(null);

export const HouseholdProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isOnline = useOnlineStatus();
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);

  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [household, setHousehold] = useState<Household | null>(null);
  const [members, setMembers] = useState<HouseholdMember[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [savingsGoals, setSavingsGoals] = useState<SavingsGoal[]>([]);
  const [debts, setDebts] = useState<DebtRecord[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [offlineQueue, setOfflineQueue] = useState<QueuedTransactionPayload[]>([]);
  const [isSyncingQueue, setIsSyncingQueue] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((type: ToastMessage['type'], text: string) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: String(Date.now()), type, text });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 4500);
  }, []);

  const clearToast = useCallback(() => {
    setToast(null);
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        setUserProfile(null);
        setHousehold(null);
        setMembers([]);
        setAccounts([]);
        setTransactions([]);
        setBudgets([]);
        setSavingsGoals([]);
        setDebts([]);
        setReceipts([]);
        setOfflineQueue([]);
        setAuthLoading(false);
        return;
      }

      const profilePath = `users/${firebaseUser.uid}`;
      const unsubProfile = onSnapshot(
        doc(db, 'users', firebaseUser.uid),
        (snap) => {
          if (snap.exists()) {
            setUserProfile(snap.data() as UserProfile);
          } else {
            setUserProfile(null);
          }
          setAuthLoading(false);
        },
        (error) => {
          setAuthLoading(false);
          handleFirestoreError(error, OperationType.GET, profilePath);
        }
      );

      return () => unsubProfile();
    });
    return () => unsub();
  }, []);

  // Household realtime listeners (only attached once authenticated & paired with householdId)
  const householdId = userProfile?.householdId || '';

  useEffect(() => {
    if (!user || !householdId) {
      setHousehold(null);
      setMembers([]);
      setAccounts([]);
      setTransactions([]);
      setBudgets([]);
      setSavingsGoals([]);
      setDebts([]);
      setReceipts([]);
      setOfflineQueue([]);
      return;
    }

    setDataLoading(true);
    setOfflineQueue(loadOfflineQueue(householdId));

    const unsubs: (() => void)[] = [];

    // 1. Household document
    unsubs.push(
      onSnapshot(
        doc(db, 'households', householdId),
        (snap) => {
          if (snap.exists()) {
            setHousehold({ id: snap.id, ...(snap.data() as Omit<Household, 'id'>) });
          } else {
            setHousehold(null);
          }
          setDataLoading(false);
        },
        (err) => {
          setDataLoading(false);
          handleFirestoreError(err, OperationType.GET, `households/${householdId}`);
        }
      )
    );

    // 2. Members
    unsubs.push(
      onSnapshot(
        query(collection(db, 'households', householdId, 'members'), where('householdId', '==', householdId)),
        (snap) => {
          setMembers(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<HouseholdMember, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `households/${householdId}/members`)
      )
    );

    // 3. Accounts
    unsubs.push(
      onSnapshot(
        query(collection(db, 'households', householdId, 'accounts'), where('householdId', '==', householdId)),
        (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Account, 'id'>) }))
            .sort((a, b) => a.name.localeCompare(b.name));
          setAccounts(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `households/${householdId}/accounts`)
      )
    );

    // 4. Transactions
    unsubs.push(
      onSnapshot(
        query(collection(db, 'households', householdId, 'transactions'), where('householdId', '==', householdId)),
        (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Transaction, 'id'>) }))
            .sort((a, b) => {
              const dateCmp = b.date.localeCompare(a.date);
              if (dateCmp !== 0) return dateCmp;
              const tA = a.createdAt?.toMillis?.() ?? 0;
              const tB = b.createdAt?.toMillis?.() ?? 0;
              return tB - tA;
            });
          setTransactions(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `households/${householdId}/transactions`)
      )
    );

    // 5. Budgets
    unsubs.push(
      onSnapshot(
        query(collection(db, 'households', householdId, 'budgets'), where('householdId', '==', householdId)),
        (snap) => {
          setBudgets(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Budget, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `households/${householdId}/budgets`)
      )
    );

    // 6. Savings Goals
    unsubs.push(
      onSnapshot(
        query(collection(db, 'households', householdId, 'savings'), where('householdId', '==', householdId)),
        (snap) => {
          setSavingsGoals(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SavingsGoal, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `households/${householdId}/savings`)
      )
    );

    // 7. Debts & Receivables
    unsubs.push(
      onSnapshot(
        query(collection(db, 'households', householdId, 'debts'), where('householdId', '==', householdId)),
        (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<DebtRecord, 'id'>) }))
            .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
          setDebts(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `households/${householdId}/debts`)
      )
    );

    // 8. Receipts
    unsubs.push(
      onSnapshot(
        query(collection(db, 'households', householdId, 'receipts'), where('householdId', '==', householdId)),
        (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Receipt, 'id'>) }))
            .sort((a, b) => b.date.localeCompare(a.date));
          setReceipts(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `households/${householdId}/receipts`)
      )
    );

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [user, householdId]);

  const currentMemberName =
    userProfile?.displayName || user?.displayName || 'Anggota Keluarga';
  const currentMemberRole: MemberRole = userProfile?.role || 'suami';

  const signInWithGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
    showToast('success', 'Berhasil keluar dari akun.');
  };

  const createHousehold = async (
    householdName: string,
    displayName: string,
    role: MemberRole
  ) => {
    if (!user) throw new Error('Pengguna belum login.');
    const safeHName = sanitizeText(householdName, LIMITS.HOUSEHOLD_NAME_MAX);
    const safeDName = sanitizeText(displayName, LIMITS.DISPLAY_NAME_MAX);
    if (safeHName.length < 2) throw new Error('Nama keluarga minimal 2 karakter.');
    if (safeDName.length < 1) throw new Error('Nama panggilan wajib diisi.');

    const newHouseholdId = generateSafeId('fam');
    const inviteCode = generateInviteCode();
    const batch = writeBatch(db);

    batch.set(doc(db, 'households', newHouseholdId), {
      name: safeHName,
      ownerId: user.uid,
      inviteCode,
      inviteLocked: false,
      memberIds: [user.uid],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'households', newHouseholdId, 'members', user.uid), {
      uid: user.uid,
      householdId: newHouseholdId,
      displayName: safeDName,
      role,
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'householdInvites', inviteCode), {
      inviteCode,
      householdId: newHouseholdId,
      householdName: safeHName,
      ownerId: user.uid,
      createdAt: serverTimestamp(),
    });

    const userRef = doc(db, 'users', user.uid);
    if (userProfile) {
      batch.update(userRef, {
        displayName: safeDName,
        role,
        householdId: newHouseholdId,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(userRef, {
        uid: user.uid,
        email: user.email || 'user@keluarga.id',
        displayName: safeDName,
        role,
        householdId: newHouseholdId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // Seed default family accounts atomically so couple can start right away
    const starterAccounts: { name: string; type: AccountType; notes: string }[] = [
      { name: 'Kas Suami', type: 'kas_suami', notes: 'Uang tunai pegangan suami' },
      { name: 'Kas Istri', type: 'kas_istri', notes: 'Uang tunai pegangan istri' },
      { name: 'Rekening Bank Utama', type: 'bank', notes: 'Rekening bank operasional rumah tangga' },
      { name: 'Dompet Digital', type: 'ewallet', notes: 'GoPay / OVO / DANA / ShopeePay' },
      { name: 'Tabungan Keluarga', type: 'tabungan', notes: 'Rekening khusus tabungan keluarga' },
    ];

    starterAccounts.forEach((acc) => {
      const accId = generateSafeId('acc');
      batch.set(doc(db, 'households', newHouseholdId, 'accounts', accId), {
        householdId: newHouseholdId,
        name: acc.name,
        type: acc.type,
        initialBalance: 0,
        accountNumber: '',
        notes: acc.notes,
        createdByUid: user.uid,
        createdByName: safeDName,
        updatedByUid: user.uid,
        updatedByName: safeDName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    try {
      await batch.commit();
      showToast('success', 'Ruang keuangan keluarga berhasil dibuat dan disimpan ke server.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `households/${newHouseholdId}`);
    }
  };

  const joinHousehold = async (inviteCode: string, displayName: string, role: MemberRole) => {
    if (!user) throw new Error('Pengguna belum login.');
    const normalizedCode = inviteCode.trim().toUpperCase();
    const safeDName = sanitizeText(displayName, LIMITS.DISPLAY_NAME_MAX);
    if (!/^[A-Z0-9_-]{6,32}$/.test(normalizedCode)) {
      throw new Error('Format kode undangan tidak valid.');
    }
    if (safeDName.length < 1) throw new Error('Nama panggilan wajib diisi.');

    let inviteSnap;
    try {
      inviteSnap = await getDoc(doc(db, 'householdInvites', normalizedCode));
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `householdInvites/${normalizedCode}`);
    }

    if (!inviteSnap.exists()) {
      throw new Error('Kode undangan tidak ditemukan. Pastikan kode dari pasangan sudah benar.');
    }

    const inviteData = inviteSnap.data() as { householdId: string; householdName: string };
    const targetHouseholdId = inviteData.householdId;

    const batch = writeBatch(db);
    batch.update(doc(db, 'households', targetHouseholdId), {
      memberIds: arrayUnion(user.uid),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'households', targetHouseholdId, 'members', user.uid), {
      uid: user.uid,
      householdId: targetHouseholdId,
      displayName: safeDName,
      role,
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const userRef = doc(db, 'users', user.uid);
    if (userProfile) {
      batch.update(userRef, {
        displayName: safeDName,
        role,
        householdId: targetHouseholdId,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(userRef, {
        uid: user.uid,
        email: user.email || 'user@keluarga.id',
        displayName: safeDName,
        role,
        householdId: targetHouseholdId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
      showToast('success', `Berhasil terhubung ke ${inviteData.householdName}.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.toLowerCase().includes('permission')) {
        throw new Error(
          'Tidak dapat bergabung: ruang keluarga sudah penuh (maksimal Suami & Istri) atau undangan sedang dikunci.'
        );
      }
      handleFirestoreError(err, OperationType.UPDATE, `households/${targetHouseholdId}`);
    }
  };

  const updateHouseholdSettings = async (updates: { name?: string; inviteLocked?: boolean }) => {
    if (!household) return;
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.name !== undefined) {
      payload.name = sanitizeText(updates.name, LIMITS.HOUSEHOLD_NAME_MAX);
    }
    if (updates.inviteLocked !== undefined) {
      payload.inviteLocked = updates.inviteLocked;
    }
    try {
      await updateDoc(doc(db, 'households', household.id), payload);
      showToast('success', 'Pengaturan ruang keluarga diperbarui.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `households/${household.id}`);
    }
  };

  const regenerateInviteCode = async (): Promise<string> => {
    if (!household || !user) throw new Error('Ruang keluarga belum aktif.');
    const newCode = generateInviteCode();
    const batch = writeBatch(db);
    if (household.inviteCode) {
      batch.delete(doc(db, 'householdInvites', household.inviteCode));
    }
    batch.set(doc(db, 'householdInvites', newCode), {
      inviteCode: newCode,
      householdId: household.id,
      householdName: household.name,
      ownerId: user.uid,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'households', household.id), {
      inviteCode: newCode,
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
      showToast('success', 'Kode undangan baru berhasil dibuat.');
      return newCode;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `households/${household.id}`);
    }
  };

  const updateMyProfile = async (displayName: string, role: MemberRole) => {
    if (!user || !household) return;
    const safeName = sanitizeText(displayName, LIMITS.DISPLAY_NAME_MAX);
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', user.uid), {
      displayName: safeName,
      role,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'households', household.id, 'members', user.uid), {
      displayName: safeName,
      role,
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
      showToast('success', 'Profil anggota keluarga diperbarui.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  // Sync offline queue automatically when online
  const syncOfflineQueue = useCallback(async () => {
    if (!user || !householdId || !navigator.onLine || isSyncingQueue) return;
    const pending = loadOfflineQueue(householdId);
    if (pending.length === 0) return;

    setIsSyncingQueue(true);
    let syncedCount = 0;

    for (const item of pending) {
      const txId = `tx_${item.clientRequestId}`;
      try {
        await setDoc(doc(db, 'households', householdId, 'transactions', txId), {
          householdId,
          type: item.type,
          date: item.date,
          title: sanitizeText(item.title, LIMITS.TX_TITLE_MAX),
          category: sanitizeText(item.category, LIMITS.TX_CATEGORY_MAX),
          categoryGroup: sanitizeText(item.categoryGroup, LIMITS.TX_CATEGORY_MAX),
          amount: Number(item.amount),
          source: sanitizeText(item.source, LIMITS.TX_SOURCE_MAX),
          paymentMethod: sanitizeText(item.paymentMethod, LIMITS.TX_PAYMENT_METHOD_MAX),
          accountId: item.accountId,
          toAccountId: item.toAccountId || '',
          savingsGoalId: item.savingsGoalId || '',
          debtId: item.debtId || '',
          notes: sanitizeText(item.notes, LIMITS.TX_NOTES_MAX),
          receiptId: '',
          hasReceipt: false,
          clientRequestId: item.clientRequestId,
          recordedByUid: user.uid,
          recordedByName: currentMemberName,
          recordedByRole: currentMemberRole,
          updatedByUid: user.uid,
          updatedByName: currentMemberName,
          editHistory: [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        const remaining = removeFromOfflineQueue(item.clientRequestId, householdId);
        setOfflineQueue(remaining);
        syncedCount += 1;
      } catch (err) {
        console.error('Failed to sync queued transaction:', err);
        break;
      }
    }

    setIsSyncingQueue(false);
    if (syncedCount > 0) {
      showToast('success', `${syncedCount} transaksi antrean offline berhasil dikonfirmasi server.`);
    }
  }, [user, householdId, isSyncingQueue, currentMemberName, currentMemberRole, showToast]);

  useEffect(() => {
    if (isOnline && user && householdId && offlineQueue.length > 0) {
      syncOfflineQueue();
    }
  }, [isOnline, user, householdId, offlineQueue.length, syncOfflineQueue]);

  // Add transaction (server-confirmed when online, safe offline queue when disconnected)
  const addTransaction = async (
    input: SaveTransactionInput
  ): Promise<{ savedToServer: boolean; id: string }> => {
    if (!user || !householdId) throw new Error('Ruang keluarga belum aktif.');
    const clientRequestId = generateSafeId('req');
    const txId = `tx_${clientRequestId}`;
    const safeTitle = sanitizeText(input.title, LIMITS.TX_TITLE_MAX);
    const safeCategory = sanitizeText(input.category, LIMITS.TX_CATEGORY_MAX);
    const safeGroup = sanitizeText(input.categoryGroup || '', LIMITS.TX_CATEGORY_MAX);
    const safeSource = sanitizeText(input.source || '', LIMITS.TX_SOURCE_MAX);
    const safeMethod = sanitizeText(input.paymentMethod || '', LIMITS.TX_PAYMENT_METHOD_MAX);
    const safeNotes = sanitizeText(input.notes || '', LIMITS.TX_NOTES_MAX);
    const amount = Number(input.amount);

    if (!safeTitle || !safeCategory || !Number.isFinite(amount) || amount <= 0) {
      throw new Error('Lengkapi nama transaksi, kategori, dan nominal yang valid.');
    }

    // If offline, DO NOT claim saved to server — store in bounded local queue
    if (!navigator.onLine) {
      const queued: QueuedTransactionPayload = {
        clientRequestId,
        householdId,
        type: input.type,
        date: input.date || getTodayISO(),
        title: safeTitle,
        category: safeCategory,
        categoryGroup: safeGroup,
        amount,
        source: safeSource,
        paymentMethod: safeMethod,
        accountId: input.accountId,
        toAccountId: input.toAccountId || '',
        savingsGoalId: input.savingsGoalId || '',
        debtId: input.debtId || '',
        notes: safeNotes,
        queuedAt: new Date().toISOString(),
      };
      const updatedQueue = enqueueOfflineTransaction(queued);
      setOfflineQueue(updatedQueue);
      showToast(
        'warning',
        'Sedang offline: transaksi masuk antrean lokal dan akan disinkronkan saat internet kembali.'
      );
      return { savedToServer: false, id: txId };
    }

    const batch = writeBatch(db);
    let receiptId = '';

    if (input.receiptFile) {
      receiptId = generateSafeId('rcp');
      batch.set(doc(db, 'households', householdId, 'receipts', receiptId), {
        householdId,
        transactionId: txId,
        title: safeTitle,
        date: input.date,
        amount,
        category: safeCategory,
        imageData: input.receiptFile.dataUrl,
        fileName: sanitizeText(input.receiptFile.fileName, 120),
        mimeType: input.receiptFile.mimeType,
        uploadedByUid: user.uid,
        uploadedByName: currentMemberName,
        uploadedByRole: currentMemberRole,
        createdAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'households', householdId, 'transactions', txId), {
      householdId,
      type: input.type,
      date: input.date,
      title: safeTitle,
      category: safeCategory,
      categoryGroup: safeGroup,
      amount,
      source: safeSource,
      paymentMethod: safeMethod,
      accountId: input.accountId,
      toAccountId: input.toAccountId || '',
      savingsGoalId: input.savingsGoalId || '',
      debtId: input.debtId || '',
      notes: safeNotes,
      receiptId,
      hasReceipt: Boolean(receiptId),
      clientRequestId,
      recordedByUid: user.uid,
      recordedByName: currentMemberName,
      recordedByRole: currentMemberRole,
      updatedByUid: user.uid,
      updatedByName: currentMemberName,
      editHistory: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      showToast('success', 'Transaksi berhasil disimpan permanen dan tersinkronisasi.');
      return { savedToServer: true, id: txId };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `households/${householdId}/transactions/${txId}`);
    }
  };

  const updateTransaction = async (tx: Transaction, input: SaveTransactionInput) => {
    if (!user || !householdId) throw new Error('Ruang keluarga belum aktif.');
    if (!navigator.onLine) {
      throw new Error('Mengedit transaksi membutuhkan koneksi internet agar tidak terjadi konflik data.');
    }

    const safeTitle = sanitizeText(input.title, LIMITS.TX_TITLE_MAX);
    const safeCategory = sanitizeText(input.category, LIMITS.TX_CATEGORY_MAX);
    const safeGroup = sanitizeText(input.categoryGroup || '', LIMITS.TX_CATEGORY_MAX);
    const safeSource = sanitizeText(input.source || '', LIMITS.TX_SOURCE_MAX);
    const safeMethod = sanitizeText(input.paymentMethod || '', LIMITS.TX_PAYMENT_METHOD_MAX);
    const safeNotes = sanitizeText(input.notes || '', LIMITS.TX_NOTES_MAX);
    const amount = Number(input.amount);

    const changes: string[] = [];
    if (tx.title !== safeTitle) changes.push(`Judul: "${tx.title}" -> "${safeTitle}"`);
    if (tx.amount !== amount) changes.push(`Nominal: ${tx.amount.toLocaleString('id-ID')} -> ${amount.toLocaleString('id-ID')}`);
    if (tx.category !== safeCategory) changes.push(`Kategori: ${tx.category} -> ${safeCategory}`);
    if (tx.date !== input.date) changes.push(`Tanggal: ${tx.date} -> ${input.date}`);
    if (tx.accountId !== input.accountId) changes.push('Rekening diubah');
    if (changes.length === 0) changes.push('Memperbarui detail transaksi');

    const newEntry: TransactionEditEntry = {
      editedAt: new Date().toISOString(),
      editedByName: currentMemberName,
      editedByRole: currentMemberRole,
      summary: changes.join('; ').slice(0, 240),
    };
    const nextHistory = [...(tx.editHistory || []), newEntry].slice(-LIMITS.EDIT_HISTORY_MAX);

    const batch = writeBatch(db);
    let receiptId = tx.receiptId || '';
    let hasReceipt = tx.hasReceipt || false;

    if (input.receiptFile) {
      if (tx.receiptId) {
        batch.delete(doc(db, 'households', householdId, 'receipts', tx.receiptId));
      }
      receiptId = generateSafeId('rcp');
      hasReceipt = true;
      batch.set(doc(db, 'households', householdId, 'receipts', receiptId), {
        householdId,
        transactionId: tx.id,
        title: safeTitle,
        date: input.date,
        amount,
        category: safeCategory,
        imageData: input.receiptFile.dataUrl,
        fileName: sanitizeText(input.receiptFile.fileName, 120),
        mimeType: input.receiptFile.mimeType,
        uploadedByUid: user.uid,
        uploadedByName: currentMemberName,
        uploadedByRole: currentMemberRole,
        createdAt: serverTimestamp(),
      });
    }

    batch.update(doc(db, 'households', householdId, 'transactions', tx.id), {
      type: input.type,
      date: input.date,
      title: safeTitle,
      category: safeCategory,
      categoryGroup: safeGroup,
      amount,
      source: safeSource,
      paymentMethod: safeMethod,
      accountId: input.accountId,
      toAccountId: input.toAccountId || '',
      savingsGoalId: input.savingsGoalId || '',
      debtId: input.debtId || '',
      notes: safeNotes,
      receiptId,
      hasReceipt,
      updatedByUid: user.uid,
      updatedByName: currentMemberName,
      editHistory: nextHistory,
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      showToast('success', 'Perubahan transaksi tersimpan dan riwayat perubahan tercatat.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `households/${householdId}/transactions/${tx.id}`);
    }
  };

  const deleteTransaction = async (tx: Transaction) => {
    if (!user || !householdId) return;
    const batch = writeBatch(db);
    batch.delete(doc(db, 'households', householdId, 'transactions', tx.id));
    if (tx.receiptId) {
      batch.delete(doc(db, 'households', householdId, 'receipts', tx.receiptId));
    }
    // If deleting a debt/receivable payment, also restore paidAmount on the debt record
    if ((tx.type === 'debt_payment' || tx.type === 'receivable_payment') && tx.debtId) {
      const linkedDebt = debts.find((d) => d.id === tx.debtId);
      if (linkedDebt) {
        const nextPaid = Math.max(0, linkedDebt.paidAmount - tx.amount);
        const nextStatus = nextPaid >= linkedDebt.initialAmount ? 'lunas' : 'belum_lunas';
        batch.update(doc(db, 'households', householdId, 'debts', linkedDebt.id), {
          paidAmount: nextPaid,
          status: nextStatus,
          updatedByUid: user.uid,
          updatedByName: currentMemberName,
          updatedAt: serverTimestamp(),
        });
      }
    }
    try {
      await batch.commit();
      showToast('success', 'Transaksi berhasil dihapus permanen dari database keluarga.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `households/${householdId}/transactions/${tx.id}`);
    }
  };

  // Accounts CRUD
  const addAccount = async (input: {
    name: string;
    type: AccountType;
    initialBalance: number;
    accountNumber: string;
    notes: string;
  }) => {
    if (!user || !householdId) return;
    const accId = generateSafeId('acc');
    try {
      await setDoc(doc(db, 'households', householdId, 'accounts', accId), {
        householdId,
        name: sanitizeText(input.name, LIMITS.ACCOUNT_NAME_MAX),
        type: input.type,
        initialBalance: Number(input.initialBalance) || 0,
        accountNumber: sanitizeText(input.accountNumber || '', LIMITS.ACCOUNT_NUMBER_MAX),
        notes: sanitizeText(input.notes || '', 300),
        createdByUid: user.uid,
        createdByName: currentMemberName,
        updatedByUid: user.uid,
        updatedByName: currentMemberName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast('success', 'Rekening / kas berhasil ditambahkan.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `households/${householdId}/accounts/${accId}`);
    }
  };

  const updateAccount = async (
    account: Account,
    input: {
      name: string;
      type: AccountType;
      initialBalance: number;
      accountNumber: string;
      notes: string;
    }
  ) => {
    if (!user || !householdId) return;
    try {
      await updateDoc(doc(db, 'households', householdId, 'accounts', account.id), {
        name: sanitizeText(input.name, LIMITS.ACCOUNT_NAME_MAX),
        type: input.type,
        initialBalance: Number(input.initialBalance) || 0,
        accountNumber: sanitizeText(input.accountNumber || '', LIMITS.ACCOUNT_NUMBER_MAX),
        notes: sanitizeText(input.notes || '', 300),
        updatedByUid: user.uid,
        updatedByName: currentMemberName,
        updatedAt: serverTimestamp(),
      });
      showToast('success', 'Data rekening berhasil diperbarui.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `households/${householdId}/accounts/${account.id}`);
    }
  };

  const deleteAccount = async (accountId: string) => {
    if (!householdId) return;
    try {
      await deleteDoc(doc(db, 'households', householdId, 'accounts', accountId));
      showToast('success', 'Rekening berhasil dihapus.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `households/${householdId}/accounts/${accountId}`);
    }
  };

  // Budgets CRUD
  const saveBudget = async (input: {
    id?: string;
    month: string;
    category: string;
    limitAmount: number;
    notes: string;
  }) => {
    if (!user || !householdId) return;
    const limitAmount = Number(input.limitAmount);
    if (!Number.isFinite(limitAmount) || limitAmount <= 0) {
      throw new Error('Nominal anggaran harus lebih dari Rp 0.');
    }
    const existingSame =
      input.id
        ? budgets.find((b) => b.id === input.id)
        : budgets.find((b) => b.month === input.month && b.category === input.category);

    if (existingSame) {
      try {
        await updateDoc(doc(db, 'households', householdId, 'budgets', existingSame.id), {
          month: input.month,
          category: sanitizeText(input.category, LIMITS.TX_CATEGORY_MAX),
          limitAmount,
          notes: sanitizeText(input.notes || '', LIMITS.BUDGET_NOTES_MAX),
          updatedByUid: user.uid,
          updatedByName: currentMemberName,
          updatedAt: serverTimestamp(),
        });
        showToast('success', 'Anggaran bulanan berhasil diperbarui.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `households/${householdId}/budgets/${existingSame.id}`);
      }
    } else {
      const budgetId = generateSafeId('bdg');
      try {
        await setDoc(doc(db, 'households', householdId, 'budgets', budgetId), {
          householdId,
          month: input.month,
          category: sanitizeText(input.category, LIMITS.TX_CATEGORY_MAX),
          limitAmount,
          notes: sanitizeText(input.notes || '', LIMITS.BUDGET_NOTES_MAX),
          createdByUid: user.uid,
          createdByName: currentMemberName,
          updatedByUid: user.uid,
          updatedByName: currentMemberName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast('success', 'Anggaran bulanan berhasil disimpan.');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `households/${householdId}/budgets/${budgetId}`);
      }
    }
  };

  const deleteBudget = async (budgetId: string) => {
    if (!householdId) return;
    try {
      await deleteDoc(doc(db, 'households', householdId, 'budgets', budgetId));
      showToast('success', 'Anggaran berhasil dihapus.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `households/${householdId}/budgets/${budgetId}`);
    }
  };

  // Savings Goals CRUD & Movements
  const saveSavingsGoal = async (input: {
    id?: string;
    name: string;
    category: SavingsCategory;
    targetAmount: number;
    initialAmount: number;
    startDate: string;
    targetDate: string;
    linkedAccountId: string;
    notes: string;
  }) => {
    if (!user || !householdId) return;
    if (input.id) {
      try {
        await updateDoc(doc(db, 'households', householdId, 'savings', input.id), {
          name: sanitizeText(input.name, LIMITS.SAVINGS_NAME_MAX),
          category: input.category,
          targetAmount: Number(input.targetAmount),
          initialAmount: Math.max(0, Number(input.initialAmount) || 0),
          startDate: input.startDate,
          targetDate: input.targetDate,
          linkedAccountId: input.linkedAccountId || '',
          notes: sanitizeText(input.notes || '', LIMITS.SAVINGS_NOTES_MAX),
          updatedByUid: user.uid,
          updatedByName: currentMemberName,
          updatedAt: serverTimestamp(),
        });
        showToast('success', 'Target tabungan berhasil diperbarui.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `households/${householdId}/savings/${input.id}`);
      }
    } else {
      const goalId = generateSafeId('sav');
      try {
        await setDoc(doc(db, 'households', householdId, 'savings', goalId), {
          householdId,
          name: sanitizeText(input.name, LIMITS.SAVINGS_NAME_MAX),
          category: input.category,
          targetAmount: Number(input.targetAmount),
          initialAmount: Math.max(0, Number(input.initialAmount) || 0),
          startDate: input.startDate,
          targetDate: input.targetDate,
          linkedAccountId: input.linkedAccountId || '',
          notes: sanitizeText(input.notes || '', LIMITS.SAVINGS_NOTES_MAX),
          createdByUid: user.uid,
          createdByName: currentMemberName,
          updatedByUid: user.uid,
          updatedByName: currentMemberName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast('success', 'Target tabungan baru berhasil dibuat.');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `households/${householdId}/savings/${goalId}`);
      }
    }
  };

  const deleteSavingsGoal = async (goalId: string) => {
    if (!householdId) return;
    try {
      await deleteDoc(doc(db, 'households', householdId, 'savings', goalId));
      showToast('success', 'Target tabungan dihapus.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `households/${householdId}/savings/${goalId}`);
    }
  };

  const recordSavingsMovement = async (input: {
    goal: SavingsGoal;
    direction: 'saving_in' | 'saving_out';
    amount: number;
    date: string;
    accountId: string;
    notes: string;
  }) => {
    const label = input.direction === 'saving_in' ? `Setor: ${input.goal.name}` : `Ambil: ${input.goal.name}`;
    await addTransaction({
      type: input.direction,
      date: input.date,
      title: label,
      category: input.goal.name,
      categoryGroup: 'Tabungan Keluarga',
      amount: input.amount,
      paymentMethod: 'Transfer Tabungan',
      accountId: input.accountId,
      toAccountId: input.goal.linkedAccountId || '',
      savingsGoalId: input.goal.id,
      notes: input.notes,
    });
  };

  // Debts & Receivables CRUD
  const saveDebtRecord = async (input: {
    id?: string;
    kind: DebtKind;
    partyName: string;
    initialAmount: number;
    paidAmount?: number;
    date: string;
    dueDate: string;
    notes: string;
  }) => {
    if (!user || !householdId) return;
    const initialAmount = Number(input.initialAmount);
    const paidAmount = Math.max(0, Number(input.paidAmount) || 0);
    const status = paidAmount >= initialAmount ? 'lunas' : 'belum_lunas';

    if (input.id) {
      try {
        await updateDoc(doc(db, 'households', householdId, 'debts', input.id), {
          kind: input.kind,
          partyName: sanitizeText(input.partyName, LIMITS.DEBT_PARTY_MAX),
          initialAmount,
          paidAmount,
          date: input.date,
          dueDate: input.dueDate,
          status,
          notes: sanitizeText(input.notes || '', LIMITS.DEBT_NOTES_MAX),
          updatedByUid: user.uid,
          updatedByName: currentMemberName,
          updatedAt: serverTimestamp(),
        });
        showToast('success', 'Catatan utang/piutang berhasil diperbarui.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `households/${householdId}/debts/${input.id}`);
      }
    } else {
      const debtId = generateSafeId('dbt');
      try {
        await setDoc(doc(db, 'households', householdId, 'debts', debtId), {
          householdId,
          kind: input.kind,
          partyName: sanitizeText(input.partyName, LIMITS.DEBT_PARTY_MAX),
          initialAmount,
          paidAmount,
          date: input.date,
          dueDate: input.dueDate,
          status,
          notes: sanitizeText(input.notes || '', LIMITS.DEBT_NOTES_MAX),
          createdByUid: user.uid,
          createdByName: currentMemberName,
          updatedByUid: user.uid,
          updatedByName: currentMemberName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast('success', `Catatan ${input.kind} berhasil ditambahkan.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `households/${householdId}/debts/${debtId}`);
      }
    }
  };

  const recordDebtPayment = async (input: {
    debt: DebtRecord;
    amount: number;
    date: string;
    accountId: string;
    paymentMethod: string;
    notes: string;
  }) => {
    if (!user || !householdId) return;
    const payAmount = Number(input.amount);
    if (!Number.isFinite(payAmount) || payAmount <= 0) {
      throw new Error('Nominal pembayaran harus lebih dari Rp 0.');
    }

    const nextPaid = Math.min(input.debt.initialAmount, input.debt.paidAmount + payAmount);
    const nextStatus = nextPaid >= input.debt.initialAmount ? 'lunas' : 'belum_lunas';
    const clientRequestId = generateSafeId('req');
    const txId = `tx_${clientRequestId}`;
    const isUtang = input.debt.kind === 'utang';

    const batch = writeBatch(db);
    batch.update(doc(db, 'households', householdId, 'debts', input.debt.id), {
      paidAmount: nextPaid,
      status: nextStatus,
      updatedByUid: user.uid,
      updatedByName: currentMemberName,
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'households', householdId, 'transactions', txId), {
      householdId,
      type: isUtang ? 'debt_payment' : 'receivable_payment',
      date: input.date,
      title: isUtang ? `Bayar Utang: ${input.debt.partyName}` : `Terima Piutang: ${input.debt.partyName}`,
      category: isUtang ? 'Pembayaran Utang' : 'Pelunasan Piutang',
      categoryGroup: 'Utang & Piutang',
      amount: payAmount,
      source: isUtang ? '' : input.debt.partyName,
      paymentMethod: sanitizeText(input.paymentMethod || 'Transfer Bank', LIMITS.TX_PAYMENT_METHOD_MAX),
      accountId: input.accountId,
      toAccountId: '',
      savingsGoalId: '',
      debtId: input.debt.id,
      notes: sanitizeText(input.notes || '', LIMITS.TX_NOTES_MAX),
      receiptId: '',
      hasReceipt: false,
      clientRequestId,
      recordedByUid: user.uid,
      recordedByName: currentMemberName,
      recordedByRole: currentMemberRole,
      updatedByUid: user.uid,
      updatedByName: currentMemberName,
      editHistory: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      showToast(
        'success',
        nextStatus === 'lunas'
          ? 'Pembayaran dicatat dan status otomatis menjadi LUNAS.'
          : 'Pembayaran berhasil dicatat dan saldo diperbarui.'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `households/${householdId}/debts/${input.debt.id}`);
    }
  };

  const reopenDebtRecord = async (debt: DebtRecord) => {
    if (!user || !householdId) return;
    try {
      await updateDoc(doc(db, 'households', householdId, 'debts', debt.id), {
        status: 'belum_lunas',
        paidAmount: Math.min(debt.paidAmount, Math.max(0, debt.initialAmount - 1)),
        updatedByUid: user.uid,
        updatedByName: currentMemberName,
        updatedAt: serverTimestamp(),
      });
      showToast('success', 'Status dikembalikan ke Belum Lunas.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `households/${householdId}/debts/${debt.id}`);
    }
  };

  const deleteDebtRecord = async (debtId: string) => {
    if (!householdId) return;
    try {
      await deleteDoc(doc(db, 'households', householdId, 'debts', debtId));
      showToast('success', 'Catatan utang/piutang dihapus.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `households/${householdId}/debts/${debtId}`);
    }
  };

  // Receipts
  const uploadStandaloneReceipt = async (input: {
    title: string;
    date: string;
    amount: number;
    category: string;
    transactionId?: string;
    dataUrl: string;
    mimeType: 'image/jpeg' | 'image/webp' | 'image/png';
    fileName: string;
  }) => {
    if (!user || !householdId) return;
    const receiptId = generateSafeId('rcp');
    const batch = writeBatch(db);
    batch.set(doc(db, 'households', householdId, 'receipts', receiptId), {
      householdId,
      transactionId: input.transactionId || '',
      title: sanitizeText(input.title, LIMITS.TX_TITLE_MAX),
      date: input.date,
      amount: Math.max(0, Number(input.amount) || 0),
      category: sanitizeText(input.category, LIMITS.TX_CATEGORY_MAX),
      imageData: input.dataUrl,
      fileName: sanitizeText(input.fileName, 120),
      mimeType: input.mimeType,
      uploadedByUid: user.uid,
      uploadedByName: currentMemberName,
      uploadedByRole: currentMemberRole,
      createdAt: serverTimestamp(),
    });

    if (input.transactionId) {
      batch.update(doc(db, 'households', householdId, 'transactions', input.transactionId), {
        receiptId,
        hasReceipt: true,
        updatedByUid: user.uid,
        updatedByName: currentMemberName,
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
      showToast('success', 'Foto bukti transaksi tersimpan permanen di database keluarga.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `households/${householdId}/receipts/${receiptId}`);
    }
  };

  const deleteReceipt = async (receipt: Receipt) => {
    if (!user || !householdId) return;
    const batch = writeBatch(db);
    batch.delete(doc(db, 'households', householdId, 'receipts', receipt.id));
    if (receipt.transactionId) {
      const linkedTx = transactions.find((t) => t.id === receipt.transactionId);
      if (linkedTx && linkedTx.receiptId === receipt.id) {
        batch.update(doc(db, 'households', householdId, 'transactions', linkedTx.id), {
          receiptId: '',
          hasReceipt: false,
          updatedByUid: user.uid,
          updatedByName: currentMemberName,
          updatedAt: serverTimestamp(),
        });
      }
    }
    try {
      await batch.commit();
      showToast('success', 'Foto bukti transaksi berhasil dihapus.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `households/${householdId}/receipts/${receipt.id}`);
    }
  };

  const removeQueuedTransaction = (clientRequestId: string) => {
    if (!householdId) return;
    const remaining = removeFromOfflineQueue(clientRequestId, householdId);
    setOfflineQueue(remaining);
    showToast('success', 'Antrean transaksi offline dibatalkan.');
  };

  const copyBudgetsFromPreviousMonth = async (targetMonth: string): Promise<number> => {
    if (!user || !householdId) return 0;
    const [y, m] = targetMonth.split('-').map(Number);
    const prevDate = new Date(y, m - 2, 1);
    const prevMonth = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;
    const prevBudgets = budgets.filter((b) => b.month === prevMonth);
    if (prevBudgets.length === 0) {
      showToast('warning', 'Tidak ada anggaran pada bulan sebelumnya untuk disalin.');
      return 0;
    }

    const existingCats = new Set(budgets.filter((b) => b.month === targetMonth).map((b) => b.category));
    const toCopy = prevBudgets.filter((b) => !existingCats.has(b.category));
    if (toCopy.length === 0) {
      showToast('warning', 'Semua kategori anggaran bulan lalu sudah ada pada bulan ini.');
      return 0;
    }

    const batch = writeBatch(db);
    for (const item of toCopy) {
      const budgetId = generateSafeId('bdg');
      batch.set(doc(db, 'households', householdId, 'budgets', budgetId), {
        householdId,
        month: targetMonth,
        category: item.category,
        limitAmount: item.limitAmount,
        notes: item.notes || '',
        createdByUid: user.uid,
        createdByName: currentMemberName,
        updatedByUid: user.uid,
        updatedByName: currentMemberName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
      showToast('success', `${toCopy.length} kategori anggaran berhasil disalin dari bulan lalu.`);
      return toCopy.length;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `households/${householdId}/budgets`);
    }
  };

  const applyDefaultBudgetTemplate = async (targetMonth: string): Promise<number> => {
    if (!user || !householdId) return 0;
    const defaults: { category: string; limitAmount: number; notes: string }[] = [
      { category: 'Belanja dapur', limitAmount: 2500000, notes: 'Sayur, lauk, bumbu, dan kebutuhan dapur' },
      { category: 'Tagihan listrik', limitAmount: 500000, notes: 'Listrik / token bulanan' },
      { category: 'Air dan PDAM', limitAmount: 200000, notes: 'Tagihan air bersih' },
      { category: 'Internet dan WiFi', limitAmount: 400000, notes: 'Internet rumah' },
      { category: 'Transportasi', limitAmount: 1000000, notes: 'Bensin, parkir, dan tol' },
      { category: 'Pendidikan', limitAmount: 1000000, notes: 'Sekolah dan perlengkapan anak' },
      { category: 'Kesehatan', limitAmount: 500000, notes: 'Obat-obatan dan pemeriksaan' },
    ];
    const existingCats = new Set(budgets.filter((b) => b.month === targetMonth).map((b) => b.category));
    const toCreate = defaults.filter((d) => !existingCats.has(d.category));
    if (toCreate.length === 0) {
      showToast('warning', 'Semua kategori template sudah tersedia pada bulan ini.');
      return 0;
    }

    const batch = writeBatch(db);
    for (const item of toCreate) {
      const budgetId = generateSafeId('bdg');
      batch.set(doc(db, 'households', householdId, 'budgets', budgetId), {
        householdId,
        month: targetMonth,
        category: item.category,
        limitAmount: item.limitAmount,
        notes: item.notes,
        createdByUid: user.uid,
        createdByName: currentMemberName,
        updatedByUid: user.uid,
        updatedByName: currentMemberName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
      showToast('success', `${toCreate.length} template anggaran keluarga berhasil diterapkan. Silakan sesuaikan nominalnya.`);
      return toCreate.length;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `households/${householdId}/budgets`);
    }
  };

  const restoreBackupJSON = async (jsonText: string): Promise<{ restoredCount: number }> => {
    if (!user || !householdId) throw new Error('Ruang keluarga belum aktif.');
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(jsonText) as Record<string, unknown>;
    } catch {
      throw new Error('File JSON tidak valid atau rusak.');
    }

    const existingAccIds = new Set(accounts.map((a) => a.id));
    const existingTxReqs = new Set(transactions.map((t) => t.clientRequestId));
    const existingBudgetKeys = new Set(budgets.map((b) => `${b.month}::${b.category}`));
    const existingGoalIds = new Set(savingsGoals.map((g) => g.id));
    const existingDebtIds = new Set(debts.map((d) => d.id));

    const validId = (id: unknown) =>
      typeof id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(id);
    const validDate = (d: unknown) =>
      typeof d === 'string' && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(d);
    const validMonth = (m: unknown) =>
      typeof m === 'string' && /^[0-9]{4}-[0-9]{2}$/.test(m);

    const ops: { ref: ReturnType<typeof doc>; data: Record<string, unknown> }[] = [];

    const rawAccounts = Array.isArray(parsed.accounts) ? parsed.accounts : [];
    for (const a of rawAccounts) {
      const item = a as Record<string, unknown>;
      const id = validId(item.id) ? String(item.id) : generateSafeId('acc');
      if (existingAccIds.has(id)) continue;
      const type = ['kas_suami', 'kas_istri', 'bank', 'ewallet', 'tabungan'].includes(String(item.type))
        ? String(item.type)
        : 'bank';
      ops.push({
        ref: doc(db, 'households', householdId, 'accounts', id),
        data: {
          householdId,
          name: sanitizeText(String(item.name || 'Rekening'), LIMITS.ACCOUNT_NAME_MAX),
          type,
          initialBalance: Number(item.initialBalance) || 0,
          accountNumber: sanitizeText(String(item.accountNumber || ''), LIMITS.ACCOUNT_NUMBER_MAX),
          notes: sanitizeText(String(item.notes || ''), 300),
          createdByUid: user.uid,
          createdByName: currentMemberName,
          updatedByUid: user.uid,
          updatedByName: currentMemberName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }

    const rawBudgets = Array.isArray(parsed.budgets) ? parsed.budgets : [];
    for (const b of rawBudgets) {
      const item = b as Record<string, unknown>;
      const m = validMonth(item.month) ? String(item.month) : getTodayISO().slice(0, 7);
      const cat = sanitizeText(String(item.category || ''), LIMITS.TX_CATEGORY_MAX);
      const limit = Number(item.limitAmount);
      if (!cat || !Number.isFinite(limit) || limit <= 0) continue;
      if (existingBudgetKeys.has(`${m}::${cat}`)) continue;
      const id = generateSafeId('bdg');
      ops.push({
        ref: doc(db, 'households', householdId, 'budgets', id),
        data: {
          householdId,
          month: m,
          category: cat,
          limitAmount: limit,
          notes: sanitizeText(String(item.notes || ''), LIMITS.BUDGET_NOTES_MAX),
          createdByUid: user.uid,
          createdByName: currentMemberName,
          updatedByUid: user.uid,
          updatedByName: currentMemberName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }

    const rawGoals = Array.isArray(parsed.savingsGoals) ? parsed.savingsGoals : [];
    for (const g of rawGoals) {
      const item = g as Record<string, unknown>;
      const id = validId(item.id) ? String(item.id) : generateSafeId('sav');
      if (existingGoalIds.has(id)) continue;
      const targetAmount = Number(item.targetAmount);
      if (!Number.isFinite(targetAmount) || targetAmount <= 0) continue;
      const cat = [
        'dana_darurat',
        'tabungan_rumah',
        'tabungan_kendaraan',
        'tabungan_pendidikan',
        'tabungan_liburan',
        'tabungan_masa_depan',
      ].includes(String(item.category))
        ? String(item.category)
        : 'dana_darurat';
      ops.push({
        ref: doc(db, 'households', householdId, 'savings', id),
        data: {
          householdId,
          name: sanitizeText(String(item.name || 'Tabungan'), LIMITS.SAVINGS_NAME_MAX),
          category: cat,
          targetAmount,
          initialAmount: Math.max(0, Number(item.initialAmount) || 0),
          startDate: validDate(item.startDate) ? String(item.startDate) : getTodayISO(),
          targetDate: validDate(item.targetDate) ? String(item.targetDate) : getTodayISO(),
          linkedAccountId: validId(item.linkedAccountId) ? String(item.linkedAccountId) : '',
          notes: sanitizeText(String(item.notes || ''), LIMITS.SAVINGS_NOTES_MAX),
          createdByUid: user.uid,
          createdByName: currentMemberName,
          updatedByUid: user.uid,
          updatedByName: currentMemberName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }

    const rawDebts = Array.isArray(parsed.debts) ? parsed.debts : [];
    for (const d of rawDebts) {
      const item = d as Record<string, unknown>;
      const id = validId(item.id) ? String(item.id) : generateSafeId('dbt');
      if (existingDebtIds.has(id)) continue;
      const initAmt = Number(item.initialAmount);
      if (!Number.isFinite(initAmt) || initAmt <= 0) continue;
      const paidAmt = Math.max(0, Number(item.paidAmount) || 0);
      ops.push({
        ref: doc(db, 'households', householdId, 'debts', id),
        data: {
          householdId,
          kind: item.kind === 'piutang' ? 'piutang' : 'utang',
          partyName: sanitizeText(String(item.partyName || 'Pihak'), LIMITS.DEBT_PARTY_MAX),
          initialAmount: initAmt,
          paidAmount: paidAmt,
          date: validDate(item.date) ? String(item.date) : getTodayISO(),
          dueDate: validDate(item.dueDate) ? String(item.dueDate) : getTodayISO(),
          status: item.status === 'lunas' || paidAmt >= initAmt ? 'lunas' : 'belum_lunas',
          notes: sanitizeText(String(item.notes || ''), LIMITS.DEBT_NOTES_MAX),
          createdByUid: user.uid,
          createdByName: currentMemberName,
          updatedByUid: user.uid,
          updatedByName: currentMemberName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }

    const fallbackAccountId = accounts[0]?.id || 'acc_default';
    const rawTxs = Array.isArray(parsed.transactions) ? parsed.transactions : [];
    for (const t of rawTxs) {
      const item = t as Record<string, unknown>;
      const reqId = validId(item.clientRequestId) ? String(item.clientRequestId) : generateSafeId('req');
      if (existingTxReqs.has(reqId)) continue;
      const amount = Number(item.amount);
      if (!Number.isFinite(amount) || amount <= 0) continue;
      const txType = [
        'income',
        'expense',
        'transfer',
        'saving_in',
        'saving_out',
        'debt_payment',
        'receivable_payment',
      ].includes(String(item.type))
        ? String(item.type)
        : 'expense';
      const id = `tx_${reqId}`;
      ops.push({
        ref: doc(db, 'households', householdId, 'transactions', id),
        data: {
          householdId,
          type: txType,
          date: validDate(item.date) ? String(item.date) : getTodayISO(),
          title: sanitizeText(String(item.title || 'Transaksi'), LIMITS.TX_TITLE_MAX),
          category: sanitizeText(String(item.category || 'Lainnya'), LIMITS.TX_CATEGORY_MAX),
          categoryGroup: sanitizeText(String(item.categoryGroup || ''), LIMITS.TX_CATEGORY_MAX),
          amount,
          source: sanitizeText(String(item.source || ''), LIMITS.TX_SOURCE_MAX),
          paymentMethod: sanitizeText(String(item.paymentMethod || ''), LIMITS.TX_PAYMENT_METHOD_MAX),
          accountId: validId(item.accountId) ? String(item.accountId) : fallbackAccountId,
          toAccountId: validId(item.toAccountId) ? String(item.toAccountId) : '',
          savingsGoalId: validId(item.savingsGoalId) ? String(item.savingsGoalId) : '',
          debtId: validId(item.debtId) ? String(item.debtId) : '',
          notes: sanitizeText(String(item.notes || ''), LIMITS.TX_NOTES_MAX),
          receiptId: '',
          hasReceipt: false,
          clientRequestId: reqId,
          recordedByUid: user.uid,
          recordedByName: sanitizeText(String(item.recordedByName || currentMemberName), LIMITS.DISPLAY_NAME_MAX),
          recordedByRole: item.recordedByRole === 'istri' ? 'istri' : 'suami',
          updatedByUid: user.uid,
          updatedByName: currentMemberName,
          editHistory: [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }

    if (ops.length === 0) {
      showToast('warning', 'Tidak ada data baru untuk dipulihkan (semua data dari file sudah ada).');
      return { restoredCount: 0 };
    }

    // Commit in chunks of 400 to stay well under Firestore 500 batch limit
    try {
      for (let i = 0; i < ops.length; i += 400) {
        const chunk = ops.slice(i, i + 400);
        const batch = writeBatch(db);
        for (const op of chunk) {
          batch.set(op.ref, op.data);
        }
        await batch.commit();
      }
      showToast('success', `Berhasil memulihkan ${ops.length} data baru ke database keluarga.`);
      return { restoredCount: ops.length };
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `households/${householdId}/restore`);
    }
  };

  return (
    <HouseholdContext.Provider
      value={{
        user,
        authLoading,
        dataLoading,
        userProfile,
        household,
        members,
        accounts,
        transactions,
        budgets,
        savingsGoals,
        debts,
        receipts,
        offlineQueue,
        isSyncingQueue,
        toast,
        showToast,
        clearToast,
        signInWithGoogle,
        signOut,
        createHousehold,
        joinHousehold,
        updateHouseholdSettings,
        regenerateInviteCode,
        updateMyProfile,
        addTransaction,
        updateTransaction,
        deleteTransaction,
        syncOfflineQueue,
        removeQueuedTransaction,
        addAccount,
        updateAccount,
        deleteAccount,
        saveBudget,
        deleteBudget,
        copyBudgetsFromPreviousMonth,
        applyDefaultBudgetTemplate,
        saveSavingsGoal,
        deleteSavingsGoal,
        recordSavingsMovement,
        saveDebtRecord,
        recordDebtPayment,
        reopenDebtRecord,
        deleteDebtRecord,
        uploadStandaloneReceipt,
        deleteReceipt,
        restoreBackupJSON,
      }}
    >
      {children}
    </HouseholdContext.Provider>
  );
};

export function useHousehold() {
  const ctx = useContext(HouseholdContext);
  if (!ctx) throw new Error('useHousehold harus digunakan di dalam HouseholdProvider');
  return ctx;
}
