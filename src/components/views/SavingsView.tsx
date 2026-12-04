import React, { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Edit3, Plus, Trash2, X } from 'lucide-react';
import { useHousehold } from '../../contexts/HouseholdContext';
import { computeAccountBalances, computeSavingsProgress } from '../../lib/financeCalculations';
import { formatDateShortID, formatRupiah, getTodayISO } from '../../lib/format';
import type { SavingsCategory, SavingsGoal } from '../../types/finance';
import { LIMITS, ROLE_LABELS, SAVINGS_CATEGORY_LABELS } from '../../types/finance';
import { CurrencyInput } from '../CurrencyInput';

export const SavingsView: React.FC = () => {
  const {
    accounts,
    savingsGoals,
    transactions,
    saveSavingsGoal,
    deleteSavingsGoal,
    recordSavingsMovement,
  } = useHousehold();

  const progressList = useMemo(
    () => computeSavingsProgress(savingsGoals, transactions),
    [savingsGoals, transactions]
  );

  const accountBalanceMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of computeAccountBalances(accounts, transactions)) {
      map.set(s.account.id, s.currentBalance);
    }
    return map;
  }, [accounts, transactions]);

  const totalCollected = progressList.reduce((s, g) => s + g.collectedAmount, 0);
  const totalTarget = progressList.reduce((s, g) => s + g.goal.targetAmount, 0);

  // Goal Form Modal
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<SavingsCategory>('dana_darurat');
  const [targetAmount, setTargetAmount] = useState('');
  const [initialAmount, setInitialAmount] = useState('0');
  const [startDate, setStartDate] = useState(getTodayISO());
  const [targetDate, setTargetDate] = useState('');
  const [linkedAccountId, setLinkedAccountId] = useState('');
  const [notes, setNotes] = useState('');

  // Movement (Setor / Ambil) Modal
  const [moveModal, setMoveModal] = useState<{
    goal: SavingsGoal;
    direction: 'saving_in' | 'saving_out';
  } | null>(null);
  const [moveAmount, setMoveAmount] = useState('');
  const [moveDate, setMoveDate] = useState(getTodayISO());
  const [moveAccountId, setMoveAccountId] = useState('');
  const [moveNotes, setMoveNotes] = useState('');

  const [expandedGoalId, setExpandedGoalId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const openCreateGoal = () => {
    const nextYear = new Date();
    nextYear.setFullYear(nextYear.getFullYear() + 1);
    const defaultTargetDate = nextYear.toISOString().slice(0, 10);
    setEditingGoal(null);
    setName('');
    setCategory('dana_darurat');
    setTargetAmount('');
    setInitialAmount('0');
    setStartDate(getTodayISO());
    setTargetDate(defaultTargetDate);
    setLinkedAccountId(accounts.find((a) => a.type === 'tabungan')?.id || '');
    setNotes('');
    setErrorMsg('');
    setGoalModalOpen(true);
  };

  const openEditGoal = (g: SavingsGoal) => {
    setEditingGoal(g);
    setName(g.name);
    setCategory(g.category);
    setTargetAmount(String(g.targetAmount));
    setInitialAmount(String(g.initialAmount));
    setStartDate(g.startDate);
    setTargetDate(g.targetDate);
    setLinkedAccountId(g.linkedAccountId || '');
    setNotes(g.notes || '');
    setErrorMsg('');
    setGoalModalOpen(true);
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const tAmt = Number(targetAmount);
    const iAmt = Number(initialAmount) || 0;
    if (!Number.isFinite(tAmt) || tAmt <= 0) {
      setErrorMsg('Target nominal harus lebih dari Rp 0.');
      return;
    }
    setSubmitting(true);
    try {
      await saveSavingsGoal({
        id: editingGoal?.id,
        name: name.trim() || SAVINGS_CATEGORY_LABELS[category],
        category,
        targetAmount: tAmt,
        initialAmount: iAmt,
        startDate,
        targetDate,
        linkedAccountId,
        notes,
      });
      setGoalModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan target tabungan.');
    } finally {
      setSubmitting(false);
    }
  };

  const openMovement = (goal: SavingsGoal, direction: 'saving_in' | 'saving_out') => {
    setMoveModal({ goal, direction });
    setMoveAmount('');
    setMoveDate(getTodayISO());
    const primaryAcc = accounts.find((a) => a.id !== goal.linkedAccountId) || accounts[0];
    setMoveAccountId(primaryAcc?.id || '');
    setMoveNotes('');
    setErrorMsg('');
  };

  const handleMoveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moveModal) return;
    setErrorMsg('');
    const amt = Number(moveAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setErrorMsg('Nominal harus lebih dari Rp 0.');
      return;
    }
    if (!moveAccountId) {
      setErrorMsg('Pilih rekening asal/tujuan dana.');
      return;
    }
    setSubmitting(true);
    try {
      await recordSavingsMovement({
        goal: moveModal.goal,
        direction: moveModal.direction,
        amount: amt,
        date: moveDate,
        accountId: moveAccountId,
        notes: moveNotes,
      });
      setMoveModal(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mencatat mutasi tabungan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Tabungan Keluarga
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Setoran dari rekening utama ke tabungan dicatat sebagai transfer sehingga tidak menjadi pengeluaran ganda.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateGoal}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Tambah Target Tabungan
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs text-slate-500">Total Saldo Tabungan Terkumpul</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-700">
            {formatRupiah(totalCollected)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs text-slate-500">Total Akumulasi Target</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {formatRupiah(totalTarget)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs text-slate-500">Pencapaian Keseluruhan</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {totalTarget > 0 ? Math.min(100, Math.round((totalCollected / totalTarget) * 100)) : 0}%
          </p>
        </div>
      </div>

      {/* Goals Grid */}
      {progressList.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl px-6 py-14 text-center">
          <p className="text-sm font-semibold text-slate-800">Belum ada target tabungan keluarga</p>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            Mulai buat target Dana Darurat, Tabungan Rumah, Pendidikan, atau Liburan bersama pasangan Anda.
          </p>
          <button
            type="button"
            onClick={openCreateGoal}
            className="mt-4 min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            <Plus className="w-4 h-4" />
            Buat Target Pertama
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {progressList.map((item) => {
            const isExpanded = expandedGoalId === item.goal.id;
            return (
              <div
                key={item.goal.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-emerald-700">
                      {SAVINGS_CATEGORY_LABELS[item.goal.category]} · Target{' '}
                      {formatDateShortID(item.goal.targetDate)}
                    </p>
                    <h3 className="text-base font-bold text-slate-900 mt-0.5">{item.goal.name}</h3>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {confirmDeleteId === item.goal.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteSavingsGoal(item.goal.id);
                            setConfirmDeleteId(null);
                          }}
                          className="min-h-[34px] px-2.5 rounded-lg bg-red-600 text-xs font-semibold text-white hover:bg-red-700"
                        >
                          Hapus
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:bg-slate-50"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditGoal(item.goal)}
                          aria-label="Edit target"
                          className="p-2 rounded-lg text-slate-400 hover:text-emerald-700 hover:bg-emerald-50"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.goal.id)}
                          aria-label="Hapus target"
                          className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div>
                  <div className="flex items-baseline justify-between gap-2 text-xs mb-1.5">
                    <span className="font-mono tabular-nums font-bold text-base text-slate-900">
                      {formatRupiah(item.collectedAmount)}
                    </span>
                    <span className="text-slate-500 font-mono tabular-nums">
                      dari {formatRupiah(item.goal.targetAmount)} ({item.percentage}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 rounded-full transition-all"
                      style={{ width: `${item.percentage}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-slate-500">
                    Mulai {formatDateShortID(item.goal.startDate)} · Kekurangan:{' '}
                    <span className="font-mono font-medium text-slate-700">
                      {formatRupiah(item.remainingAmount)}
                    </span>
                  </p>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openMovement(item.goal, 'saving_in')}
                      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      <ArrowDownLeft className="w-3.5 h-3.5" />
                      Setor Tabungan
                    </button>
                    <button
                      type="button"
                      onClick={() => openMovement(item.goal, 'saving_out')}
                      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <ArrowUpRight className="w-3.5 h-3.5" />
                      Ambil Dana
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setExpandedGoalId(isExpanded ? null : item.goal.id)}
                    className="text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    {isExpanded
                      ? 'Sembunyikan Riwayat'
                      : `Riwayat (${item.history.length})`}
                  </button>
                </div>

                {isExpanded && (
                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    {item.history.length === 0 ? (
                      <p className="text-xs text-slate-400">Belum ada penambahan atau pengambilan.</p>
                    ) : (
                      <ul className="divide-y divide-slate-100 text-xs">
                        {item.history.map((h) => (
                          <li key={h.id} className="py-2 flex items-center justify-between gap-2">
                            <div>
                              <span className="font-semibold text-slate-800">
                                {h.type === 'saving_in' ? 'Penambahan' : 'Pengambilan'}
                              </span>
                              <span className="text-slate-500">
                                {' '}· {formatDateShortID(h.date)} · {h.recordedByName} (
                                {ROLE_LABELS[h.recordedByRole]})
                              </span>
                            </div>
                            <span
                              className={`font-mono tabular-nums font-bold ${
                                h.type === 'saving_in' ? 'text-emerald-700' : 'text-red-600'
                              }`}
                            >
                              {h.type === 'saving_in' ? '+' : '-'}
                              {formatRupiah(h.amount)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Goal Modal */}
      {goalModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs sm:p-4">
          <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-xl max-h-[90vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editingGoal ? 'Edit Target Tabungan' : 'Buat Target Tabungan'}
              </h2>
              <button
                type="button"
                onClick={() => setGoalModalOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveGoal} className="overflow-y-auto p-5 space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Kategori Target *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as SavingsCategory)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    {(Object.keys(SAVINGS_CATEGORY_LABELS) as SavingsCategory[]).map((k) => (
                      <option key={k} value={k}>
                        {SAVINGS_CATEGORY_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Nama Tabungan *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={LIMITS.SAVINGS_NAME_MAX}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Dana Darurat 6 Bulan"
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Target Nominal *
                  </label>
                  <CurrencyInput
                    required
                    value={targetAmount}
                    onChange={setTargetAmount}
                    placeholder="50.000.000"
                    showQuickChips
                    ariaLabel="Target nominal tabungan"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Saldo Awal Terkumpul
                  </label>
                  <CurrencyInput
                    value={initialAmount}
                    onChange={setInitialAmount}
                    placeholder="0"
                    ariaLabel="Saldo awal terkumpul"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Tanggal Mulai *
                  </label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Target Tercapai *
                  </label>
                  <input
                    type="date"
                    required
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Rekening Penyimpan Tabungan (Opsional)
                </label>
                <select
                  value={linkedAccountId}
                  onChange={(e) => setLinkedAccountId(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  <option value="">Tidak ditautkan ke rekening khusus</option>
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} ({formatRupiah(accountBalanceMap.get(acc.id) ?? acc.initialBalance)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Catatan</label>
                <input
                  type="text"
                  maxLength={LIMITS.SAVINGS_NOTES_MAX}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Rencana setoran bulanan..."
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                />
              </div>

              {errorMsg && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                  {errorMsg}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setGoalModalOpen(false)}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 text-sm text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[42px] px-5 py-2 rounded-xl bg-emerald-700 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan Target'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Setor / Ambil Modal */}
      {moveModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs sm:p-4">
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-xl">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {moveModal.direction === 'saving_in' ? 'Setor ke Tabungan' : 'Ambil dari Tabungan'}
                </h2>
                <p className="text-xs text-slate-500">{moveModal.goal.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setMoveModal(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleMoveSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Tanggal *</label>
                <input
                  type="date"
                  required
                  value={moveDate}
                  onChange={(e) => setMoveDate(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Nominal *</label>
                <CurrencyInput
                  required
                  value={moveAmount}
                  onChange={setMoveAmount}
                  placeholder="1.000.000"
                  showQuickChips
                  ariaLabel="Nominal mutasi tabungan"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {moveModal.direction === 'saving_in'
                    ? 'Ambil dari Rekening Sumber *'
                    : 'Masukkan ke Rekening Tujuan *'}
                </label>
                <select
                  required
                  value={moveAccountId}
                  onChange={(e) => setMoveAccountId(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} ({formatRupiah(accountBalanceMap.get(acc.id) ?? acc.initialBalance)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Keterangan</label>
                <input
                  type="text"
                  maxLength={LIMITS.TX_NOTES_MAX}
                  value={moveNotes}
                  onChange={(e) => setMoveNotes(e.target.value)}
                  placeholder="Catatan setoran/pengambilan..."
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>

              {errorMsg && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                  {errorMsg}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMoveModal(null)}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 text-sm text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[42px] px-5 py-2 rounded-xl bg-emerald-700 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  {submitting ? 'Memproses...' : 'Konfirmasi Mutasi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
