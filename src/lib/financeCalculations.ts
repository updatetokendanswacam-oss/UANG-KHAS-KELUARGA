import type {
  Account,
  Budget,
  DebtRecord,
  SavingsGoal,
  Transaction,
} from '../types/finance';
import { getCurrentMonthISO, getTodayISO } from './format';

export interface AccountBalanceSummary {
  account: Account;
  currentBalance: number;
  totalIn: number;
  totalOut: number;
  txCount: number;
}

export function computeAccountBalances(
  accounts: Account[],
  transactions: Transaction[]
): AccountBalanceSummary[] {
  const map = new Map<string, { inSum: number; outSum: number; count: number }>();
  for (const acc of accounts) {
    map.set(acc.id, { inSum: 0, outSum: 0, count: 0 });
  }

  for (const tx of transactions) {
    const amt = Number(tx.amount) || 0;
    const src = map.get(tx.accountId);
    const dst = tx.toAccountId ? map.get(tx.toAccountId) : undefined;

    switch (tx.type) {
      case 'income':
      case 'receivable_payment':
        if (src) {
          src.inSum += amt;
          src.count += 1;
        }
        break;
      case 'expense':
      case 'debt_payment':
        if (src) {
          src.outSum += amt;
          src.count += 1;
        }
        break;
      case 'transfer':
        if (src) {
          src.outSum += amt;
          src.count += 1;
        }
        if (dst && tx.toAccountId !== tx.accountId) {
          dst.inSum += amt;
          dst.count += 1;
        }
        break;
      case 'saving_in':
        // Money leaves source account; if deposited into a distinct savings account, it enters that savings account.
        if (src) {
          src.outSum += amt;
          src.count += 1;
        }
        if (dst && tx.toAccountId !== tx.accountId) {
          dst.inSum += amt;
          dst.count += 1;
        }
        break;
      case 'saving_out':
        // Money returns to destination/primary account; if linked to a distinct savings account, it leaves that savings account.
        if (src) {
          src.inSum += amt;
          src.count += 1;
        }
        if (dst && tx.toAccountId !== tx.accountId) {
          dst.outSum += amt;
          dst.count += 1;
        }
        break;
    }
  }

  return accounts.map((account) => {
    const stat = map.get(account.id) ?? { inSum: 0, outSum: 0, count: 0 };
    return {
      account,
      currentBalance: (Number(account.initialBalance) || 0) + stat.inSum - stat.outSum,
      totalIn: stat.inSum,
      totalOut: stat.outSum,
      txCount: stat.count,
    };
  });
}

export interface SavingsGoalProgress {
  goal: SavingsGoal;
  collectedAmount: number;
  totalAdded: number;
  totalWithdrawn: number;
  percentage: number;
  remainingAmount: number;
  history: Transaction[];
}

export function computeSavingsProgress(
  goals: SavingsGoal[],
  transactions: Transaction[]
): SavingsGoalProgress[] {
  return goals.map((goal) => {
    const history = transactions
      .filter((tx) => tx.savingsGoalId === goal.id && (tx.type === 'saving_in' || tx.type === 'saving_out'))
      .sort((a, b) => b.date.localeCompare(a.date));

    let totalAdded = 0;
    let totalWithdrawn = 0;
    for (const tx of history) {
      if (tx.type === 'saving_in') totalAdded += tx.amount;
      if (tx.type === 'saving_out') totalWithdrawn += tx.amount;
    }
    const collectedAmount = Math.max(0, (Number(goal.initialAmount) || 0) + totalAdded - totalWithdrawn);
    const target = Math.max(1, Number(goal.targetAmount) || 1);
    const percentage = Math.min(100, Math.round((collectedAmount / target) * 100));
    const remainingAmount = Math.max(0, goal.targetAmount - collectedAmount);

    return {
      goal,
      collectedAmount,
      totalAdded,
      totalWithdrawn,
      percentage,
      remainingAmount,
      history,
    };
  });
}

export interface BudgetStatusSummary {
  budget: Budget;
  spentAmount: number;
  remainingAmount: number;
  percentage: number;
  status: 'aman' | 'hampir_habis' | 'terlampaui';
}

export function computeBudgetStatuses(
  budgets: Budget[],
  transactions: Transaction[],
  month: string
): BudgetStatusSummary[] {
  const monthExpenses = transactions.filter(
    (tx) => tx.type === 'expense' && tx.date.startsWith(month)
  );

  return budgets
    .filter((b) => b.month === month)
    .map((budget) => {
      const spentAmount = monthExpenses
        .filter((tx) => tx.category === budget.category || tx.categoryGroup === budget.category)
        .reduce((sum, tx) => sum + tx.amount, 0);
      const limit = Math.max(1, budget.limitAmount);
      const percentage = Math.round((spentAmount / limit) * 100);
      const remainingAmount = budget.limitAmount - spentAmount;
      let status: 'aman' | 'hampir_habis' | 'terlampaui' = 'aman';
      if (spentAmount > budget.limitAmount) {
        status = 'terlampaui';
      } else if (percentage >= 80) {
        status = 'hampir_habis';
      }
      return {
        budget,
        spentAmount,
        remainingAmount,
        percentage,
        status,
      };
    })
    .sort((a, b) => b.percentage - a.percentage);
}

export interface DashboardMetrics {
  totalBalance: number;
  monthlyIncome: number;
  monthlyExpense: number;
  totalSavings: number;
  totalDebtRemaining: number;
  totalReceivableRemaining: number;
  totalBudgetLimit: number;
  totalBudgetSpent: number;
  remainingBudget: number;
  suamiIncomeMonth: number;
  suamiExpenseMonth: number;
  suamiTxCountMonth: number;
  istriIncomeMonth: number;
  istriExpenseMonth: number;
  istriTxCountMonth: number;
}

export function computeDashboardMetrics(
  accounts: Account[],
  transactions: Transaction[],
  budgets: Budget[],
  savingsGoals: SavingsGoal[],
  debts: DebtRecord[],
  month: string = getCurrentMonthISO()
): DashboardMetrics {
  const accountBalances = computeAccountBalances(accounts, transactions);
  const totalBalance = accountBalances.reduce((sum, a) => sum + a.currentBalance, 0);

  const monthTxs = transactions.filter((tx) => tx.date.startsWith(month));

  let monthlyIncome = 0;
  let monthlyExpense = 0;
  let suamiIncomeMonth = 0;
  let suamiExpenseMonth = 0;
  let suamiTxCountMonth = 0;
  let istriIncomeMonth = 0;
  let istriExpenseMonth = 0;
  let istriTxCountMonth = 0;

  for (const tx of monthTxs) {
    if (tx.recordedByRole === 'suami') suamiTxCountMonth += 1;
    if (tx.recordedByRole === 'istri') istriTxCountMonth += 1;

    if (tx.type === 'income') {
      monthlyIncome += tx.amount;
      if (tx.recordedByRole === 'suami') suamiIncomeMonth += tx.amount;
      else istriIncomeMonth += tx.amount;
    } else if (tx.type === 'expense') {
      monthlyExpense += tx.amount;
      if (tx.recordedByRole === 'suami') suamiExpenseMonth += tx.amount;
      else istriExpenseMonth += tx.amount;
    }
  }

  const savingsProgress = computeSavingsProgress(savingsGoals, transactions);
  const totalSavings = savingsProgress.reduce((sum, s) => sum + s.collectedAmount, 0);

  let totalDebtRemaining = 0;
  let totalReceivableRemaining = 0;
  for (const d of debts) {
    const rem = Math.max(0, d.initialAmount - d.paidAmount);
    if (d.status !== 'lunas' && rem > 0) {
      if (d.kind === 'utang') totalDebtRemaining += rem;
      else totalReceivableRemaining += rem;
    }
  }

  const budgetStatuses = computeBudgetStatuses(budgets, transactions, month);
  const totalBudgetLimit = budgetStatuses.reduce((sum, b) => sum + b.budget.limitAmount, 0);
  const totalBudgetSpent = budgetStatuses.reduce((sum, b) => sum + b.spentAmount, 0);
  const remainingBudget = totalBudgetLimit - totalBudgetSpent;

  return {
    totalBalance,
    monthlyIncome,
    monthlyExpense,
    totalSavings,
    totalDebtRemaining,
    totalReceivableRemaining,
    totalBudgetLimit,
    totalBudgetSpent,
    remainingBudget,
    suamiIncomeMonth,
    suamiExpenseMonth,
    suamiTxCountMonth,
    istriIncomeMonth,
    istriExpenseMonth,
    istriTxCountMonth,
  };
}

export function computeMonthlyTrend(transactions: Transaction[], monthsCount = 6) {
  const result: { monthKey: string; label: string; pemasukan: number; pengeluaran: number }[] = [];
  const now = new Date();
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

  for (let i = monthsCount - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = `${monthNames[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`;
    let pemasukan = 0;
    let pengeluaran = 0;
    for (const tx of transactions) {
      if (tx.date.startsWith(key)) {
        if (tx.type === 'income') pemasukan += tx.amount;
        else if (tx.type === 'expense') pengeluaran += tx.amount;
      }
    }
    result.push({ monthKey: key, label, pemasukan, pengeluaran });
  }
  return result;
}

export function computeExpenseByCategory(transactions: Transaction[], month: string) {
  const map = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.type === 'expense' && tx.date.startsWith(month)) {
      const key = tx.categoryGroup || tx.category;
      map.set(key, (map.get(key) ?? 0) + tx.amount);
    }
  }
  return Array.from(map.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);
}

export type ReportPreset =
  | 'harian'
  | 'mingguan'
  | 'bulanan'
  | 'tahunan'
  | 'pemasukan_suami'
  | 'pemasukan_istri'
  | 'pengeluaran_keluarga'
  | 'per_kategori'
  | 'tabungan'
  | 'utang_piutang'
  | 'saldo_rekening';

export interface FinancialReportResult {
  preset: ReportPreset;
  periodLabel: string;
  startDate: string;
  endDate: string;
  openingBalance: number;
  totalIncome: number;
  totalExpense: number;
  totalSavingsNet: number;
  totalTransfer: number;
  closingBalance: number;
  transactions: Transaction[];
  categoryBreakdown: { category: string; type: string; total: number; count: number }[];
}

export function computeFinancialReport(
  preset: ReportPreset,
  accounts: Account[],
  transactions: Transaction[],
  selectedDate: string,
  selectedMonth: string,
  selectedYear: string
): FinancialReportResult {
  const today = selectedDate || getTodayISO();
  let startDate = today;
  let endDate = today;
  let periodLabel = '';

  if (preset === 'harian') {
    startDate = today;
    endDate = today;
    periodLabel = `Laporan Harian (${today})`;
  } else if (preset === 'mingguan') {
    const d = new Date(today + 'T00:00:00');
    const start = new Date(d);
    start.setDate(d.getDate() - 6);
    startDate = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
    endDate = today;
    periodLabel = `Laporan Mingguan (${startDate} s/d ${endDate})`;
  } else if (preset === 'tahunan') {
    startDate = `${selectedYear}-01-01`;
    endDate = `${selectedYear}-12-31`;
    periodLabel = `Laporan Tahunan (${selectedYear})`;
  } else {
    startDate = `${selectedMonth}-01`;
    const [y, m] = selectedMonth.split('-').map(Number);
    const lastDay = new Date(y, m, 0).getDate();
    endDate = `${selectedMonth}-${String(lastDay).padStart(2, '0')}`;
    const presetNames: Record<ReportPreset, string> = {
      harian: 'Laporan Harian',
      mingguan: 'Laporan Mingguan',
      bulanan: 'Laporan Bulanan',
      tahunan: 'Laporan Tahunan',
      pemasukan_suami: 'Laporan Pemasukan Suami',
      pemasukan_istri: 'Laporan Pemasukan Istri',
      pengeluaran_keluarga: 'Laporan Pengeluaran Keluarga',
      per_kategori: 'Laporan Per Kategori',
      tabungan: 'Laporan Tabungan Keluarga',
      utang_piutang: 'Laporan Utang & Piutang',
      saldo_rekening: 'Laporan Saldo Seluruh Rekening',
    };
    periodLabel = `${presetNames[preset]} (${selectedMonth})`;
  }

  // Compute opening balance strictly BEFORE startDate across all household accounts
  const initialAccountSum = accounts.reduce((sum, a) => sum + (Number(a.initialBalance) || 0), 0);
  const netBeforeStart = transactions
    .filter((tx) => tx.date < startDate)
    .reduce((sum, tx) => {
      if (tx.type === 'income' || tx.type === 'receivable_payment') return sum + tx.amount;
      if (tx.type === 'expense' || tx.type === 'debt_payment') return sum - tx.amount;
      // Internal transfers and savings transfers between own accounts do not change net total balance,
      // except saving_in without a linked toAccountId (external savings vault)
      if (tx.type === 'saving_in' && !tx.toAccountId) return sum - tx.amount;
      if (tx.type === 'saving_out' && !tx.toAccountId) return sum + tx.amount;
      return sum;
    }, 0);
  const openingBalance = initialAccountSum + netBeforeStart;

  const inRange = transactions.filter((tx) => tx.date >= startDate && tx.date <= endDate);

  let filtered = inRange;
  if (preset === 'pemasukan_suami') {
    filtered = inRange.filter(
      (tx) => tx.type === 'income' && (tx.recordedByRole === 'suami' || tx.category === 'Gaji suami')
    );
  } else if (preset === 'pemasukan_istri') {
    filtered = inRange.filter(
      (tx) => tx.type === 'income' && (tx.recordedByRole === 'istri' || tx.category === 'Gaji istri')
    );
  } else if (preset === 'pengeluaran_keluarga') {
    filtered = inRange.filter((tx) => tx.type === 'expense');
  } else if (preset === 'tabungan') {
    filtered = inRange.filter((tx) => tx.type === 'saving_in' || tx.type === 'saving_out');
  } else if (preset === 'utang_piutang') {
    filtered = inRange.filter((tx) => tx.type === 'debt_payment' || tx.type === 'receivable_payment');
  }

  let totalIncome = 0;
  let totalExpense = 0;
  let totalSavingsNet = 0;
  let totalTransfer = 0;

  for (const tx of inRange) {
    if (tx.type === 'income') totalIncome += tx.amount;
    else if (tx.type === 'expense') totalExpense += tx.amount;
    else if (tx.type === 'saving_in') totalSavingsNet += tx.amount;
    else if (tx.type === 'saving_out') totalSavingsNet -= tx.amount;
    else if (tx.type === 'transfer') totalTransfer += tx.amount;
  }

  const netInPeriod = inRange.reduce((sum, tx) => {
    if (tx.type === 'income' || tx.type === 'receivable_payment') return sum + tx.amount;
    if (tx.type === 'expense' || tx.type === 'debt_payment') return sum - tx.amount;
    if (tx.type === 'saving_in' && !tx.toAccountId) return sum - tx.amount;
    if (tx.type === 'saving_out' && !tx.toAccountId) return sum + tx.amount;
    return sum;
  }, 0);
  const closingBalance = openingBalance + netInPeriod;

  const catMap = new Map<string, { category: string; type: string; total: number; count: number }>();
  for (const tx of filtered) {
    const key = `${tx.type}::${tx.category}`;
    const existing = catMap.get(key);
    if (existing) {
      existing.total += tx.amount;
      existing.count += 1;
    } else {
      catMap.set(key, { category: tx.category, type: tx.type, total: tx.amount, count: 1 });
    }
  }

  return {
    preset,
    periodLabel,
    startDate,
    endDate,
    openingBalance,
    totalIncome,
    totalExpense,
    totalSavingsNet,
    totalTransfer,
    closingBalance,
    transactions: [...filtered].sort((a, b) => b.date.localeCompare(a.date)),
    categoryBreakdown: Array.from(catMap.values()).sort((a, b) => b.total - a.total),
  };
}
