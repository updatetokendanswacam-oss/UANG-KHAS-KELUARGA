import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  ChevronRight,
  Copy,
  Image as ImageIcon,
  Plus,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useHousehold } from '../../contexts/HouseholdContext';
import {
  computeAccountBalances,
  computeBudgetStatuses,
  computeDashboardMetrics,
  computeExpenseByCategory,
  computeMonthlyTrend,
} from '../../lib/financeCalculations';
import {
  daysUntilDate,
  formatDateShortID,
  formatMonthID,
  formatRupiah,
  formatRupiahCompact,
  getCurrentMonthISO,
} from '../../lib/format';
import type { NavTab, Transaction } from '../../types/finance';
import { ROLE_LABELS, TX_TYPE_LABELS } from '../../types/finance';

interface DashboardViewProps {
  onOpenNewTx: (mode: 'income' | 'expense' | 'transfer') => void;
  onSelectTx: (tx: Transaction) => void;
  onNavigate: (tab: NavTab) => void;
}

const CHART_COLORS = ['#15803d', '#0f766e', '#334155', '#059669', '#64748b', '#ca8a04', '#dc2626'];

export const DashboardView: React.FC<DashboardViewProps> = ({
  onOpenNewTx,
  onSelectTx,
  onNavigate,
}) => {
  const {
    household,
    members,
    accounts,
    transactions,
    budgets,
    savingsGoals,
    debts,
    dataLoading,
    showToast,
  } = useHousehold();

  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthISO());
  const [copiedCode, setCopiedCode] = useState(false);

  const prevMonthISO = useMemo(() => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const d = new Date(y, m - 2, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }, [selectedMonth]);

  const metrics = useMemo(
    () =>
      computeDashboardMetrics(
        accounts,
        transactions,
        budgets,
        savingsGoals,
        debts,
        selectedMonth
      ),
    [accounts, transactions, budgets, savingsGoals, debts, selectedMonth]
  );

  const prevMetrics = useMemo(
    () =>
      computeDashboardMetrics(
        accounts,
        transactions,
        budgets,
        savingsGoals,
        debts,
        prevMonthISO
      ),
    [accounts, transactions, budgets, savingsGoals, debts, prevMonthISO]
  );

  const accountBalances = useMemo(
    () => computeAccountBalances(accounts, transactions),
    [accounts, transactions]
  );

  const calcDeltaPct = (curr: number, prev: number): number | null => {
    if (prev <= 0) return null;
    return Math.round(((curr - prev) / prev) * 100);
  };
  const incomeDelta = calcDeltaPct(metrics.monthlyIncome, prevMetrics.monthlyIncome);
  const expenseDelta = calcDeltaPct(metrics.monthlyExpense, prevMetrics.monthlyExpense);

  const handleCopyInvite = async () => {
    if (!household?.inviteCode) return;
    try {
      await navigator.clipboard.writeText(household.inviteCode);
      setCopiedCode(true);
      showToast('success', 'Kode undangan disalin. Kirimkan ke pasangan Anda untuk bergabung.');
      window.setTimeout(() => setCopiedCode(false), 2500);
    } catch {
      onNavigate('pengaturan');
    }
  };

  const monthlyTrend = useMemo(() => computeMonthlyTrend(transactions, 6), [transactions]);
  const expenseByCategory = useMemo(
    () => computeExpenseByCategory(transactions, selectedMonth),
    [transactions, selectedMonth]
  );
  const budgetAlerts = useMemo(
    () =>
      computeBudgetStatuses(budgets, transactions, selectedMonth).filter(
        (b) => b.status === 'hampir_habis' || b.status === 'terlampaui'
      ),
    [budgets, transactions, selectedMonth]
  );
  const dueSoonDebts = useMemo(
    () =>
      debts.filter((d) => {
        if (d.status === 'lunas') return false;
        const diff = daysUntilDate(d.dueDate);
        return diff <= 7;
      }),
    [debts]
  );

  const recentTxs = transactions.slice(0, 8);
  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a.name])), [accounts]);
  const netCashflow = metrics.monthlyIncome - metrics.monthlyExpense;

  if (dataLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-28 rounded-2xl bg-slate-200/70" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-200/70" />
          ))}
        </div>
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-72 rounded-2xl bg-slate-200/70" />
          <div className="h-72 rounded-2xl bg-slate-200/70" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Contextual Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Ringkasan Keuangan Keluarga
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {household?.name} · {members.length} dari 2 anggota terhubung · Periode{' '}
            {formatMonthID(selectedMonth)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            aria-label="Pilih bulan dashboard"
            className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
          <button
            type="button"
            onClick={() => onOpenNewTx('income')}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs sm:text-sm font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors whitespace-nowrap"
          >
            <ArrowDownLeft className="w-4 h-4" />
            Pemasukan
          </button>
          <button
            type="button"
            onClick={() => onOpenNewTx('expense')}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Pengeluaran
          </button>
        </div>
      </div>

      {/* Partner Pairing Prompt (Shown only when only 1 of 2 members is connected) */}
      {household && members.length < 2 && (
        <div className="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-bold text-emerald-950">Undang Pasangan ke Ruang Keluarga Ini</p>
              <p className="text-xs text-emerald-900 mt-0.5">
                Bagikan kode <strong className="font-mono tracking-wider">{household.inviteCode}</strong> agar Suami & Istri mengelola satu database secara realtime.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCopyInvite}
            className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap shrink-0"
          >
            {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedCode ? 'Kode Disalin' : 'Salin Kode Undangan'}
          </button>
        </div>
      )}

      {/* Primary Hero Balance + Cashflow Strip */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-5 space-y-1.5">
            <p className="text-xs font-semibold text-slate-500">
              Total Saldo Seluruh Rekening & Kas ({accounts.length} rekening)
            </p>
            <p className="text-3xl sm:text-4xl font-bold font-mono tabular-nums tracking-tight text-slate-900">
              {formatRupiah(metrics.totalBalance)}
            </p>
            <p className="text-xs text-slate-500">
              Arus kas bersih {formatMonthID(selectedMonth)}:{' '}
              <span
                className={`font-mono font-semibold tabular-nums ${
                  netCashflow >= 0 ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {netCashflow >= 0 ? '+' : ''}
                {formatRupiah(netCashflow)}
              </span>
            </p>
          </div>

          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-4 pt-4 lg:pt-0 lg:border-l border-t lg:border-t-0 border-slate-100 lg:pl-6">
            <div>
              <p className="text-xs text-slate-500">Pemasukan Bulan Ini</p>
              <p className="mt-1 text-base sm:text-lg font-bold font-mono tabular-nums text-emerald-700">
                {formatRupiah(metrics.monthlyIncome)}
              </p>
              {incomeDelta !== null && (
                <p className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
                  {incomeDelta >= 0 ? `+${incomeDelta}%` : `${incomeDelta}%`} vs bulan lalu
                </p>
              )}
            </div>
            <div>
              <p className="text-xs text-slate-500">Pengeluaran Bulan Ini</p>
              <p className="mt-1 text-base sm:text-lg font-bold font-mono tabular-nums text-red-600">
                {formatRupiah(metrics.monthlyExpense)}
              </p>
              {expenseDelta !== null && (
                <p className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
                  {expenseDelta >= 0 ? `+${expenseDelta}%` : `${expenseDelta}%`} vs bulan lalu
                </p>
              )}
            </div>
            <div className="col-span-2 sm:col-span-1">
              <p className="text-xs text-slate-500">Sisa Anggaran Bulanan</p>
              <p
                className={`mt-1 text-base sm:text-lg font-bold font-mono tabular-nums ${
                  metrics.totalBudgetLimit === 0
                    ? 'text-slate-400'
                    : metrics.remainingBudget < 0
                      ? 'text-red-600'
                      : 'text-slate-900'
                }`}
              >
                {metrics.totalBudgetLimit === 0
                  ? 'Belum diatur'
                  : formatRupiah(metrics.remainingBudget)}
              </p>
            </div>
          </div>
        </div>

        {/* Quick Live Account Balances Strip */}
        {accountBalances.length > 0 && (
          <div className="pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <p className="text-xs font-semibold text-slate-500">Saldo Per Rekening & Kas</p>
              <button
                type="button"
                onClick={() => onNavigate('rekening')}
                className="text-xs font-semibold text-emerald-700 hover:underline"
              >
                Kelola Rekening
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
              {accountBalances.slice(0, 5).map((item) => (
                <button
                  key={item.account.id}
                  type="button"
                  onClick={() => onNavigate('rekening')}
                  className="text-left rounded-xl bg-slate-50 hover:bg-slate-100/80 border border-slate-200/70 px-3 py-2.5 transition-colors"
                >
                  <p className="text-xs font-medium text-slate-600 truncate">{item.account.name}</p>
                  <p
                    className={`mt-0.5 text-xs sm:text-sm font-bold font-mono tabular-nums truncate ${
                      item.currentBalance < 0 ? 'text-red-600' : 'text-slate-900'
                    }`}
                  >
                    {formatRupiah(item.currentBalance)}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Secondary KPI Row (Tabungan, Utang, Piutang, Ringkasan Suami vs Istri) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('tabungan')}
          className="text-left bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 hover:border-emerald-300 transition-colors"
        >
          <p className="text-xs font-medium text-slate-500">Total Tabungan Keluarga</p>
          <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-emerald-800">
            {formatRupiah(metrics.totalSavings)}
          </p>
          <p className="mt-1 text-xs text-slate-500">{savingsGoals.length} target tabungan aktif</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('utang_piutang')}
          className="text-left bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 hover:border-slate-300 transition-colors"
        >
          <p className="text-xs font-medium text-slate-500">Total Utang Belum Lunas</p>
          <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-900">
            {formatRupiah(metrics.totalDebtRemaining)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {debts.filter((d) => d.kind === 'utang' && d.status !== 'lunas').length} catatan berjalan
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('utang_piutang')}
          className="text-left bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 hover:border-slate-300 transition-colors"
        >
          <p className="text-xs font-medium text-slate-500">Total Piutang Belum Lunas</p>
          <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-900">
            {formatRupiah(metrics.totalReceivableRemaining)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {debts.filter((d) => d.kind === 'piutang' && d.status !== 'lunas').length} piutang aktif
          </p>
        </button>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Aktivitas Suami & Istri (Bulan Ini)</p>
          <div className="mt-2 space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-800">Suami ({metrics.suamiTxCountMonth} trx)</span>
              <span className="font-mono tabular-nums text-slate-600">
                +{formatRupiahCompact(metrics.suamiIncomeMonth)} / -{formatRupiahCompact(metrics.suamiExpenseMonth)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-800">Istri ({metrics.istriTxCountMonth} trx)</span>
              <span className="font-mono tabular-nums text-slate-600">
                +{formatRupiahCompact(metrics.istriIncomeMonth)} / -{formatRupiahCompact(metrics.istriExpenseMonth)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Contextual Alerts (Budgets & Due-Soon Debts) */}
      {(budgetAlerts.length > 0 || dueSoonDebts.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {budgetAlerts.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-amber-950">Peringatan Anggaran Bulanan</p>
                  <ul className="text-xs text-amber-900 space-y-0.5">
                    {budgetAlerts.slice(0, 3).map((b) => (
                      <li key={b.budget.id}>
                        <strong>{b.budget.category}</strong>: {b.percentage}% terpakai (
                        {b.status === 'terlampaui' ? 'Terlampaui' : 'Hampir Habis'})
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('anggaran')}
                className="text-xs font-semibold text-amber-900 hover:underline whitespace-nowrap shrink-0"
              >
                Kelola
              </button>
            </div>
          )}

          {dueSoonDebts.length > 0 && (
            <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-red-950">Pengingat Jatuh Tempo</p>
                  <ul className="text-xs text-red-900 space-y-0.5">
                    {dueSoonDebts.slice(0, 3).map((d) => {
                      const diff = daysUntilDate(d.dueDate);
                      return (
                        <li key={d.id}>
                          <strong>{d.partyName}</strong> ({d.kind === 'utang' ? 'Utang' : 'Piutang'}){' '}
                          —{' '}
                          {diff < 0
                            ? `Terlambat ${Math.abs(diff)} hari`
                            : diff === 0
                              ? 'Jatuh tempo hari ini'
                              : `${diff} hari lagi`}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('utang_piutang')}
                className="text-xs font-semibold text-red-900 hover:underline whitespace-nowrap shrink-0"
              >
                Lihat
              </button>
            </div>
          )}
        </div>
      )}

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Income vs Expense 6-Month Chart */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Pemasukan vs Pengeluaran</h2>
              <p className="text-xs text-slate-500">Perbandingan 6 bulan terakhir (Rupiah)</p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-700" />
                Pemasukan
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-400" />
                Pengeluaran
              </span>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyTrend} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatRupiahCompact(Number(v))}
                />
                <Tooltip
                  formatter={(value) => formatRupiah(Number(value ?? 0))}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="pemasukan" name="Pemasukan" fill="#15803d" radius={[6, 6, 0, 0]} maxBarSize={28} />
                <Bar dataKey="pengeluaran" name="Pengeluaran" fill="#94a3b8" radius={[6, 6, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Expense by Category Chart */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 flex flex-col">
          <div className="mb-3">
            <h2 className="text-base font-bold text-slate-900">Pengeluaran Per Kategori</h2>
            <p className="text-xs text-slate-500">Distribusi bulan {formatMonthID(selectedMonth)}</p>
          </div>

          {expenseByCategory.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-center">
              <p className="text-sm font-medium text-slate-600">Belum ada pengeluaran bulan ini</p>
              <p className="text-xs text-slate-400 mt-1">
                Catat transaksi pengeluaran pertama untuk melihat grafik kategori.
              </p>
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-between gap-3">
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={expenseByCategory}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={74}
                      paddingAngle={2}
                    >
                      {expenseByCategory.map((_, idx) => (
                        <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => formatRupiah(Number(value ?? 0))} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="space-y-1.5 text-xs">
                {expenseByCategory.slice(0, 5).map((item, idx) => {
                  const pct =
                    metrics.monthlyExpense > 0
                      ? Math.round((item.value / metrics.monthlyExpense) * 100)
                      : 0;
                  return (
                    <li key={item.name} className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 truncate text-slate-700">
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                        />
                        <span className="truncate">{item.name}</span>
                      </span>
                      <span className="font-mono tabular-nums font-medium text-slate-900 shrink-0">
                        {formatRupiah(item.value)} ({pct}%)
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Riwayat Transaksi Terbaru</h2>
            <p className="text-xs text-slate-500">Tersinkronisasi otomatis untuk Suami & Istri</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('riwayat')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 whitespace-nowrap"
          >
            Lihat Semua
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {recentTxs.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-semibold text-slate-800">Belum ada transaksi tercatat</p>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              Mulai catat pemasukan atau pengeluaran keluarga pertama Anda. Pasangan Anda akan langsung melihatnya secara realtime.
            </p>
            <button
              type="button"
              onClick={() => onOpenNewTx('expense')}
              className="mt-4 min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              <Plus className="w-4 h-4" />
              Catat Transaksi Pertama
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentTxs.map((tx) => {
              const isIn =
                tx.type === 'income' ||
                tx.type === 'receivable_payment' ||
                tx.type === 'saving_out';
              const isTransfer = tx.type === 'transfer' || tx.type === 'saving_in';
              return (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => onSelectTx(tx)}
                  className="w-full px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isTransfer
                          ? 'bg-slate-100 text-slate-600'
                          : isIn
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-red-50 text-red-600'
                      }`}
                    >
                      {isIn ? (
                        <ArrowDownLeft className="w-4 h-4" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate flex items-center gap-1.5">
                        <span className="truncate">{tx.title}</span>
                        {tx.hasReceipt && (
                          <ImageIcon
                            className="w-3.5 h-3.5 text-emerald-700 shrink-0"
                            aria-label="Memiliki bukti struk"
                          />
                        )}
                      </p>
                      <p className="text-xs text-slate-500 truncate mt-0.5">
                        {formatDateShortID(tx.date)} · {tx.category} ·{' '}
                        {accountMap.get(tx.accountId) ?? '-'} · {tx.recordedByName} (
                        {ROLE_LABELS[tx.recordedByRole]})
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p
                      className={`text-sm font-bold font-mono tabular-nums ${
                        isTransfer
                          ? 'text-slate-800'
                          : isIn
                            ? 'text-emerald-700'
                            : 'text-red-600'
                      }`}
                    >
                      {isTransfer ? '' : isIn ? '+' : '-'}
                      {formatRupiah(tx.amount)}
                    </p>
                    <p className="text-[11px] text-slate-400">{TX_TYPE_LABELS[tx.type]}</p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
