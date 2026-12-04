import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Plus,
  RotateCcw,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { useHousehold } from '../../contexts/HouseholdContext';
import { computeAccountBalances } from '../../lib/financeCalculations';
import { daysUntilDate, formatDateShortID, formatRupiah, getTodayISO } from '../../lib/format';
import type { DebtKind, DebtRecord } from '../../types/finance';
import { LIMITS, PAYMENT_METHODS, ROLE_LABELS } from '../../types/finance';
import { CurrencyInput } from '../CurrencyInput';

export const DebtsView: React.FC = () => {
  const {
    accounts,
    debts,
    transactions,
    saveDebtRecord,
    recordDebtPayment,
    reopenDebtRecord,
    deleteDebtRecord,
  } = useHousehold();

  const [tab, setTab] = useState<'all' | 'utang' | 'piutang'>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<DebtRecord | null>(null);

  const [kind, setKind] = useState<DebtKind>('utang');
  const [partyName, setPartyName] = useState('');
  const [initialAmount, setInitialAmount] = useState('');
  const [paidAmount, setPaidAmount] = useState('0');
  const [date, setDate] = useState(getTodayISO());
  const [dueDate, setDueDate] = useState(getTodayISO());
  const [notes, setNotes] = useState('');

  // Payment Modal
  const [payDebt, setPayDebt] = useState<DebtRecord | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(getTodayISO());
  const [payAccountId, setPayAccountId] = useState('');
  const [payMethod, setPayMethod] = useState(PAYMENT_METHODS[1]);
  const [payNotes, setPayNotes] = useState('');

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const accountBalanceMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of computeAccountBalances(accounts, transactions)) {
      map.set(s.account.id, s.currentBalance);
    }
    return map;
  }, [accounts, transactions]);

  const filtered = useMemo(
    () => debts.filter((d) => (tab === 'all' ? true : d.kind === tab)),
    [debts, tab]
  );

  const totalUtangSisa = debts
    .filter((d) => d.kind === 'utang' && d.status !== 'lunas')
    .reduce((s, d) => s + Math.max(0, d.initialAmount - d.paidAmount), 0);
  const totalPiutangSisa = debts
    .filter((d) => d.kind === 'piutang' && d.status !== 'lunas')
    .reduce((s, d) => s + Math.max(0, d.initialAmount - d.paidAmount), 0);

  const openCreate = (defaultKind: DebtKind = 'utang') => {
    const nextMonth = new Date();
    nextMonth.setMonth(nextMonth.getMonth() + 1);
    setEditing(null);
    setKind(defaultKind);
    setPartyName('');
    setInitialAmount('');
    setPaidAmount('0');
    setDate(getTodayISO());
    setDueDate(nextMonth.toISOString().slice(0, 10));
    setNotes('');
    setErrorMsg('');
    setFormOpen(true);
  };

  const openEdit = (d: DebtRecord) => {
    setEditing(d);
    setKind(d.kind);
    setPartyName(d.partyName);
    setInitialAmount(String(d.initialAmount));
    setPaidAmount(String(d.paidAmount));
    setDate(d.date);
    setDueDate(d.dueDate);
    setNotes(d.notes || '');
    setErrorMsg('');
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const init = Number(initialAmount);
    const paid = Number(paidAmount) || 0;
    if (!Number.isFinite(init) || init <= 0) {
      setErrorMsg('Nominal awal harus lebih dari Rp 0.');
      return;
    }
    setSubmitting(true);
    try {
      await saveDebtRecord({
        id: editing?.id,
        kind,
        partyName,
        initialAmount: init,
        paidAmount: paid,
        date,
        dueDate,
        notes,
      });
      setFormOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan data.');
    } finally {
      setSubmitting(false);
    }
  };

  const openPayModal = (d: DebtRecord) => {
    const rem = Math.max(0, d.initialAmount - d.paidAmount);
    setPayDebt(d);
    setPayAmount(String(rem));
    setPayDate(getTodayISO());
    setPayAccountId(accounts[0]?.id || '');
    setPayMethod(PAYMENT_METHODS[1]);
    setPayNotes('');
    setErrorMsg('');
  };

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payDebt) return;
    setErrorMsg('');
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setErrorMsg('Nominal pembayaran harus lebih dari Rp 0.');
      return;
    }
    if (!payAccountId) {
      setErrorMsg('Pilih rekening pembayaran.');
      return;
    }
    setSubmitting(true);
    try {
      await recordDebtPayment({
        debt: payDebt,
        amount: amt,
        date: payDate,
        accountId: payAccountId,
        paymentMethod: payMethod,
        notes: payNotes,
      });
      setPayDebt(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mencatat pembayaran.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Utang dan Piutang
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Pantau kewajiban, tagihan piutang, riwayat cicilan, dan pengingat tanggal jatuh tempo.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openCreate(tab === 'piutang' ? 'piutang' : 'utang')}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Catat Utang / Piutang
        </button>
      </div>

      {/* Summary & Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs text-slate-500">Sisa Utang Belum Lunas</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-red-600">
            {formatRupiah(totalUtangSisa)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs text-slate-500">Sisa Piutang Belum Lunas</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-700">
            {formatRupiah(totalPiutangSisa)}
          </p>
        </div>
      </div>

      <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
        {(
          [
            { id: 'all', label: `Semua (${debts.length})` },
            { id: 'utang', label: `Utang (${debts.filter((d) => d.kind === 'utang').length})` },
            { id: 'piutang', label: `Piutang (${debts.filter((d) => d.kind === 'piutang').length})` },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
              tab === item.id
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Records List */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl px-6 py-14 text-center">
          <p className="text-sm font-semibold text-slate-800">Belum ada catatan utang atau piutang</p>
          <p className="text-xs text-slate-500 mt-1">
            Tambahkan catatan cicilan, pinjaman, atau piutang agar jatuh tempo selalu terpantau.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((d) => {
            const remaining = Math.max(0, d.initialAmount - d.paidAmount);
            const pct = Math.min(100, Math.round((d.paidAmount / Math.max(1, d.initialAmount)) * 100));
            const diffDays = daysUntilDate(d.dueDate);
            const isOverdue = d.status !== 'lunas' && diffDays < 0;
            const isDueSoon = d.status !== 'lunas' && diffDays >= 0 && diffDays <= 7;
            const paymentHistory = transactions
              .filter((tx) => tx.debtId === d.id)
              .sort((a, b) => b.date.localeCompare(a.date));
            const isExpanded = expandedId === d.id;

            return (
              <div
                key={d.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`font-semibold ${
                          d.kind === 'utang' ? 'text-red-700' : 'text-emerald-700'
                        }`}
                      >
                        {d.kind === 'utang' ? 'Utang' : 'Piutang'}
                      </span>
                      <span className="text-slate-300">·</span>
                      {d.status === 'lunas' ? (
                        <span className="text-emerald-700 font-semibold inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Lunas
                        </span>
                      ) : isOverdue ? (
                        <span className="text-red-600 font-semibold inline-flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Terlambat {Math.abs(diffDays)} hari
                        </span>
                      ) : isDueSoon ? (
                        <span className="text-amber-700 font-semibold inline-flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Jatuh tempo {diffDays === 0 ? 'hari ini' : `${diffDays} hari lagi`}
                        </span>
                      ) : (
                        <span className="text-slate-500">Belum Lunas</span>
                      )}
                      <span className="text-slate-300">·</span>
                      <span className="text-slate-500">
                        Jatuh tempo {formatDateShortID(d.dueDate)}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 mt-1">{d.partyName}</h3>
                    {d.notes && <p className="text-xs text-slate-500 mt-0.5">{d.notes}</p>}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {confirmDeleteId === d.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteDebtRecord(d.id);
                            setConfirmDeleteId(null);
                          }}
                          className="min-h-[36px] px-3 rounded-lg bg-red-600 text-xs font-semibold text-white hover:bg-red-700"
                        >
                          Hapus
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[36px] px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:bg-slate-50"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <>
                        {d.status === 'belum_lunas' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => openPayModal(d)}
                              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                            >
                              <Wallet className="w-3.5 h-3.5" />
                              {d.kind === 'utang' ? 'Bayar' : 'Terima'}
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(d)}
                              aria-label="Edit catatan"
                              className="p-2 rounded-lg text-slate-400 hover:text-emerald-700 hover:bg-emerald-50"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => reopenDebtRecord(d)}
                            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Buka Kembali
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(d.id)}
                          aria-label="Hapus catatan"
                          className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Progress & Amounts */}
                <div className="space-y-2">
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        d.status === 'lunas' ? 'bg-emerald-600' : 'bg-slate-700'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <p className="text-slate-500">Nominal Awal</p>
                      <p className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                        {formatRupiah(d.initialAmount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Terbayar ({pct}%)</p>
                      <p className="font-mono tabular-nums font-semibold text-emerald-700 mt-0.5">
                        {formatRupiah(d.paidAmount)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-slate-500">Sisa Kewajiban</p>
                      <p className="font-mono tabular-nums font-bold text-slate-900 mt-0.5">
                        {formatRupiah(remaining)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span>Tanggal transaksi: {formatDateShortID(d.date)}</span>
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : d.id)}
                    className="font-semibold text-emerald-700 hover:underline"
                  >
                    {isExpanded
                      ? 'Sembunyikan Riwayat'
                      : `Riwayat Pembayaran (${paymentHistory.length})`}
                  </button>
                </div>

                {isExpanded && (
                  <div className="pt-2 border-t border-slate-100">
                    {paymentHistory.length === 0 ? (
                      <p className="text-xs text-slate-400">Belum ada riwayat pembayaran tercatat.</p>
                    ) : (
                      <ul className="divide-y divide-slate-100 text-xs">
                        {paymentHistory.map((p) => (
                          <li key={p.id} className="py-2 flex items-center justify-between gap-2">
                            <div>
                              <span className="font-medium text-slate-800">{formatDateShortID(p.date)}</span>
                              <span className="text-slate-500">
                                {' '}· {p.paymentMethod} · {p.recordedByName} ({ROLE_LABELS[p.recordedByRole]})
                              </span>
                            </div>
                            <span className="font-mono tabular-nums font-semibold text-emerald-700">
                              {formatRupiah(p.amount)}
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

      {/* Create/Edit Debt Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs sm:p-4">
          <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-xl">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editing ? 'Edit Catatan Utang / Piutang' : 'Catat Utang / Piutang Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
                {(['utang', 'piutang'] as DebtKind[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setKind(k)}
                    className={`min-h-[40px] rounded-lg text-xs font-semibold ${
                      kind === k ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {k === 'utang' ? 'Utang (Kewajiban Kita)' : 'Piutang (Tagihan ke Pihak Lain)'}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Nama Orang / Lembaga / Pihak *
                </label>
                <input
                  type="text"
                  required
                  maxLength={LIMITS.DEBT_PARTY_MAX}
                  value={partyName}
                  onChange={(e) => setPartyName(e.target.value)}
                  placeholder="Contoh: Bank BTN / Pak Hendra"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Nominal Awal *
                  </label>
                  <CurrencyInput
                    required
                    value={initialAmount}
                    onChange={setInitialAmount}
                    placeholder="5.000.000"
                    showQuickChips
                    ariaLabel="Nominal awal utang atau piutang"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Sudah Dibayar
                  </label>
                  <CurrencyInput
                    value={paidAmount}
                    onChange={setPaidAmount}
                    placeholder="0"
                    ariaLabel="Nominal sudah dibayar"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Tanggal Transaksi *
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Tanggal Jatuh Tempo *
                  </label>
                  <input
                    type="date"
                    required
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Keterangan</label>
                <input
                  type="text"
                  maxLength={LIMITS.DEBT_NOTES_MAX}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Rincian cicilan atau perjanjian..."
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
                  onClick={() => setFormOpen(false)}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 text-sm text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[42px] px-5 py-2 rounded-xl bg-emerald-700 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Payment Modal */}
      {payDebt && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs sm:p-4">
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-xl">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {payDebt.kind === 'utang' ? 'Catat Pembayaran Utang' : 'Catat Penerimaan Piutang'}
                </h2>
                <p className="text-xs text-slate-500">
                  {payDebt.partyName} · Sisa {formatRupiah(Math.max(0, payDebt.initialAmount - payDebt.paidAmount))}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayDebt(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handlePaySubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Tanggal *</label>
                <input
                  type="date"
                  required
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Nominal Pembayaran *
                </label>
                <CurrencyInput
                  required
                  value={payAmount}
                  onChange={setPayAmount}
                  placeholder="500.000"
                  showQuickChips
                  ariaLabel="Nominal pembayaran"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {payDebt.kind === 'utang' ? 'Rekening Sumber Pembayaran *' : 'Rekening Penerima Dana *'}
                </label>
                <select
                  required
                  value={payAccountId}
                  onChange={(e) => setPayAccountId(e.target.value)}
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
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Metode</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Catatan</label>
                <input
                  type="text"
                  maxLength={LIMITS.TX_NOTES_MAX}
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  placeholder="Cicilan ke-..."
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
                  onClick={() => setPayDebt(null)}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 text-sm text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[42px] px-5 py-2 rounded-xl bg-emerald-700 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  {submitting ? 'Memproses...' : 'Simpan Pembayaran'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
