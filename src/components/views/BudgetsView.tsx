import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Copy, Edit3, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { useHousehold } from '../../contexts/HouseholdContext';
import { computeBudgetStatuses } from '../../lib/financeCalculations';
import { formatMonthID, formatRupiah, getCurrentMonthISO } from '../../lib/format';
import type { Budget } from '../../types/finance';
import { ALL_EXPENSE_CATEGORIES, EXPENSE_CATEGORY_GROUPS, LIMITS } from '../../types/finance';
import { CurrencyInput } from '../CurrencyInput';

export const BudgetsView: React.FC = () => {
  const {
    budgets,
    transactions,
    saveBudget,
    deleteBudget,
    copyBudgetsFromPreviousMonth,
    applyDefaultBudgetTemplate,
  } = useHousehold();
  const [month, setMonth] = useState(getCurrentMonthISO());
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Budget | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  const [category, setCategory] = useState(ALL_EXPENSE_CATEGORIES[0]);
  const [limitAmount, setLimitAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const statuses = useMemo(
    () => computeBudgetStatuses(budgets, transactions, month),
    [budgets, transactions, month]
  );

  const totalBudget = statuses.reduce((s, b) => s + b.budget.limitAmount, 0);
  const totalSpent = statuses.reduce((s, b) => s + b.spentAmount, 0);
  const totalRemaining = totalBudget - totalSpent;
  const totalPct = totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0;

  const openCreate = () => {
    setEditing(null);
    setCategory('Belanja dapur');
    setLimitAmount('');
    setNotes('');
    setErrorMsg('');
    setModalOpen(true);
  };

  const openEdit = (b: Budget) => {
    setEditing(b);
    setCategory(b.category);
    setLimitAmount(String(b.limitAmount));
    setNotes(b.notes || '');
    setErrorMsg('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const amt = Number(limitAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setErrorMsg('Nominal anggaran harus lebih dari Rp 0.');
      return;
    }
    setSubmitting(true);
    try {
      await saveBudget({
        id: editing?.id,
        month,
        category,
        limitAmount: amt,
        notes,
      });
      setModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan anggaran.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Anggaran Bulanan
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Pantau batas pengeluaran keluarga per kategori pada bulan {formatMonthID(month)}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            aria-label="Pilih bulan anggaran"
            className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700"
          />
          <button
            type="button"
            disabled={busyAction}
            onClick={async () => {
              setBusyAction(true);
              try {
                await copyBudgetsFromPreviousMonth(month);
              } finally {
                setBusyAction(false);
              }
            }}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap disabled:opacity-50"
          >
            <Copy className="w-4 h-4 text-emerald-700" />
            Salin Bulan Lalu
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Atur Anggaran
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs text-slate-500">Total Anggaran Ditetapkan</p>
          <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-900">
            {formatRupiah(totalBudget)}
          </p>
          <p className="mt-1 text-xs text-slate-500">{statuses.length} kategori dianggarkan</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs text-slate-500">Total Penggunaan</p>
          <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-900">
            {formatRupiah(totalSpent)}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">{totalPct}% terpakai</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs text-slate-500">Sisa Anggaran</p>
          <p
            className={`mt-1.5 text-xl font-bold font-mono tabular-nums ${
              totalRemaining < 0 ? 'text-red-600' : 'text-emerald-700'
            }`}
          >
            {formatRupiah(totalRemaining)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {totalRemaining < 0 ? 'Melebihi anggaran bulanan' : 'Masih dalam batas aman'}
          </p>
        </div>
      </div>

      {/* Budget List */}
      {statuses.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl px-6 py-14 text-center">
          <p className="text-sm font-semibold text-slate-800">
            Belum ada anggaran untuk {formatMonthID(month)}
          </p>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            Tetapkan anggaran untuk Belanja dapur, Listrik, Air, Internet, Transportasi, Pendidikan, dan Kesehatan agar pengeluaran tetap terkendali.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={openCreate}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              <Plus className="w-4 h-4" />
              Buat Anggaran Manual
            </button>
            <button
              type="button"
              disabled={busyAction}
              onClick={async () => {
                setBusyAction(true);
                try {
                  await applyDefaultBudgetTemplate(month);
                } finally {
                  setBusyAction(false);
                }
              }}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" />
              Terapkan Template Keluarga
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {statuses.map((item) => {
            const clampedBar = Math.min(100, item.percentage);
            const barColor =
              item.status === 'terlampaui'
                ? 'bg-red-600'
                : item.status === 'hampir_habis'
                  ? 'bg-amber-500'
                  : 'bg-emerald-600';

            return (
              <div
                key={item.budget.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{item.budget.category}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {item.status === 'terlampaui' ? (
                        <span className="text-red-600 font-semibold inline-flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Anggaran Terlampaui ({item.percentage}%)
                        </span>
                      ) : item.status === 'hampir_habis' ? (
                        <span className="text-amber-700 font-semibold inline-flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Hampir Habis ({item.percentage}%)
                        </span>
                      ) : (
                        <span className="text-emerald-700 font-medium inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Aman ({item.percentage}% terpakai)
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {confirmDeleteId === item.budget.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            deleteBudget(item.budget.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700"
                        >
                          Hapus
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 text-xs text-slate-500 hover:text-slate-800"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => openEdit(item.budget)}
                          aria-label="Edit anggaran"
                          className="p-2 rounded-lg text-slate-400 hover:text-emerald-700 hover:bg-emerald-50"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.budget.id)}
                          aria-label="Hapus anggaran"
                          className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${barColor}`}
                    style={{ width: `${clampedBar}%` }}
                  />
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                  <div>
                    <p className="text-slate-500">Anggaran</p>
                    <p className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                      {formatRupiah(item.budget.limitAmount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Terpakai</p>
                    <p className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                      {formatRupiah(item.spentAmount)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-slate-500">Sisa</p>
                    <p
                      className={`font-mono tabular-nums font-semibold mt-0.5 ${
                        item.remainingAmount < 0 ? 'text-red-600' : 'text-emerald-700'
                      }`}
                    >
                      {formatRupiah(item.remainingAmount)}
                    </p>
                  </div>
                </div>

                {item.budget.notes && (
                  <p className="text-xs text-slate-500 border-t border-slate-100 pt-2">
                    {item.budget.notes}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add/Edit Budget Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs sm:p-4">
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-xl">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editing ? 'Edit Anggaran Bulanan' : 'Tambah Anggaran Bulanan'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Kategori Pengeluaran / Kelompok *
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  <optgroup label="Kelompok Utama (Semua sub-kategori di dalamnya)">
                    {EXPENSE_CATEGORY_GROUPS.map((g) => (
                      <option key={g.group} value={g.group}>
                        {g.group}
                      </option>
                    ))}
                  </optgroup>
                  {EXPENSE_CATEGORY_GROUPS.map((g) => (
                    <optgroup key={`sub-${g.group}`} label={g.group}>
                      {g.items.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Batas Anggaran Bulan {formatMonthID(month)} (Rp) *
                </label>
                <CurrencyInput
                  required
                  value={limitAmount}
                  onChange={setLimitAmount}
                  placeholder="2.500.000"
                  showQuickChips
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Catatan (Opsional)
                </label>
                <input
                  type="text"
                  maxLength={LIMITS.BUDGET_NOTES_MAX}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Misal: Termasuk beras, minyak, dan lauk harian"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                />
              </div>

              {errorMsg && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                  {errorMsg}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[42px] px-5 py-2 rounded-xl bg-emerald-700 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan Anggaran'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
