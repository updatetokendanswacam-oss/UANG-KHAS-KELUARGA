import React, { useEffect, useMemo, useState } from 'react';
import { Camera, Trash2, X } from 'lucide-react';
import { useHousehold } from '../contexts/HouseholdContext';
import { computeAccountBalances } from '../lib/financeCalculations';
import { compressReceiptImage, formatRupiah, getTodayISO } from '../lib/format';
import type { Transaction, TransactionType } from '../types/finance';
import {
  EXPENSE_CATEGORY_GROUPS,
  getExpenseGroupForCategory,
  INCOME_CATEGORIES,
  LIMITS,
  PAYMENT_METHODS,
  RECEIVE_METHODS,
  ROLE_LABELS,
} from '../types/finance';
import { CurrencyInput } from './CurrencyInput';

interface TransactionModalProps {
  isOpen: boolean;
  initialMode?: 'income' | 'expense' | 'transfer';
  editingTx?: Transaction | null;
  onClose: () => void;
}

export const TransactionModal: React.FC<TransactionModalProps> = ({
  isOpen,
  initialMode = 'expense',
  editingTx = null,
  onClose,
}) => {
  const { accounts, transactions, userProfile, addTransaction, updateTransaction } = useHousehold();
  const accountBalances = useMemo(
    () => new Map(computeAccountBalances(accounts, transactions).map((b) => [b.account.id, b.currentBalance])),
    [accounts, transactions]
  );

  const [txType, setTxType] = useState<'income' | 'expense' | 'transfer'>(initialMode);
  const [date, setDate] = useState(getTodayISO());
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [amount, setAmount] = useState('');
  const [source, setSource] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Transfer Bank');
  const [accountId, setAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [notes, setNotes] = useState('');
  const [receiptFile, setReceiptFile] = useState<{
    dataUrl: string;
    mimeType: 'image/jpeg';
    fileName: string;
  } | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setReceiptFile(null);

    if (editingTx) {
      const normalizedType: 'income' | 'expense' | 'transfer' =
        editingTx.type === 'income'
          ? 'income'
          : editingTx.type === 'transfer'
            ? 'transfer'
            : 'expense';
      setTxType(normalizedType);
      setDate(editingTx.date);
      setTitle(editingTx.title);
      setCategory(editingTx.category);
      setAmount(String(editingTx.amount));
      setSource(editingTx.source || '');
      setPaymentMethod(editingTx.paymentMethod || 'Tunai');
      setAccountId(editingTx.accountId || accounts[0]?.id || '');
      setToAccountId(editingTx.toAccountId || accounts[1]?.id || '');
      setNotes(editingTx.notes || '');
    } else {
      setTxType(initialMode);
      setDate(getTodayISO());
      setTitle('');
      setCategory(
        initialMode === 'income'
          ? INCOME_CATEGORIES[0]
          : initialMode === 'transfer'
            ? 'Transfer Antar Rekening'
            : EXPENSE_CATEGORY_GROUPS[0].items[0]
      );
      setAmount('');
      setSource('');
      setPaymentMethod(initialMode === 'income' ? RECEIVE_METHODS[0] : PAYMENT_METHODS[0]);
      setAccountId(accounts[0]?.id || '');
      setToAccountId(accounts[1]?.id || accounts[0]?.id || '');
      setNotes('');
    }
  }, [isOpen, editingTx, initialMode, accounts]);

  if (!isOpen) return null;

  const handleTypeSwitch = (next: 'income' | 'expense' | 'transfer') => {
    if (editingTx) return;
    setTxType(next);
    if (next === 'income') {
      setCategory(INCOME_CATEGORIES[0]);
      setPaymentMethod(RECEIVE_METHODS[0]);
    } else if (next === 'expense') {
      setCategory(EXPENSE_CATEGORY_GROUPS[0].items[0]);
      setPaymentMethod(PAYMENT_METHODS[0]);
    } else {
      setCategory('Transfer Antar Rekening');
      setPaymentMethod('Transfer Bank');
      if (accounts.length > 1 && accountId === toAccountId) {
        setToAccountId(accounts.find((a) => a.id !== accountId)?.id || '');
      }
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setCompressing(true);
    try {
      const compressed = await compressReceiptImage(file);
      setReceiptFile(compressed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses foto bukti transaksi.');
    } finally {
      setCompressing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const parsedAmount = Number(amount.replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg('Nominal transaksi harus lebih dari Rp 0.');
      return;
    }
    if (!accountId) {
      setErrorMsg('Pilih rekening atau kas terlebih dahulu.');
      return;
    }
    if (txType === 'transfer') {
      if (!toAccountId || toAccountId === accountId) {
        setErrorMsg('Rekening tujuan transfer harus berbeda dengan rekening asal.');
        return;
      }
    }

    const finalCategory =
      txType === 'transfer' ? 'Transfer Antar Rekening' : category || 'Lainnya';
    const finalGroup =
      txType === 'income'
        ? 'Pemasukan'
        : txType === 'transfer'
          ? 'Transfer Rekening'
          : getExpenseGroupForCategory(finalCategory);

    const payload = {
      type: (editingTx ? editingTx.type : txType) as TransactionType,
      date,
      title:
        title.trim() ||
        (txType === 'transfer'
          ? `Transfer ke ${accounts.find((a) => a.id === toAccountId)?.name ?? 'Rekening'}`
          : finalCategory),
      category: finalCategory,
      categoryGroup: finalGroup,
      amount: parsedAmount,
      source: txType === 'income' ? source : '',
      paymentMethod,
      accountId,
      toAccountId: txType === 'transfer' ? toAccountId : editingTx?.toAccountId || '',
      savingsGoalId: editingTx?.savingsGoalId || '',
      debtId: editingTx?.debtId || '',
      notes,
      receiptFile,
    };

    setSubmitting(true);
    try {
      if (editingTx) {
        await updateTransaction(editingTx, payload);
      } else {
        await addTransaction(payload);
      }
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan transaksi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs sm:p-4">
      <div className="w-full sm:max-w-xl bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-xl max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {editingTx ? 'Edit Transaksi' : 'Catat Transaksi Baru'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pencatat: {userProfile?.displayName} · {ROLE_LABELS[userProfile?.role || 'suami']}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto px-5 py-4 space-y-4">
          {/* Type Switcher (only on create) */}
          {!editingTx && (
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl">
              {(
                [
                  { id: 'expense', label: 'Pengeluaran' },
                  { id: 'income', label: 'Pemasukan' },
                  { id: 'transfer', label: 'Transfer' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleTypeSwitch(tab.id)}
                  className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
                    txType === tab.id
                      ? tab.id === 'income'
                        ? 'bg-emerald-700 text-white shadow-xs'
                        : tab.id === 'expense'
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          {txType === 'transfer' && (
            <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
              Transfer memindahkan saldo antar rekening keluarga tanpa dihitung sebagai pemasukan atau pengeluaran baru.
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Tanggal *</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nominal (Rp) *
              </label>
              <CurrencyInput
                required
                value={amount}
                onChange={setAmount}
                placeholder="150.000"
                showQuickChips
                ariaLabel="Nominal transaksi dalam Rupiah"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nama Transaksi *
            </label>
            <input
              type="text"
              required
              maxLength={LIMITS.TX_TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                txType === 'income'
                  ? 'Contoh: Gaji Bulanan Desember'
                  : txType === 'transfer'
                    ? 'Contoh: Pindah Dana ke Tabungan Keluarga'
                    : 'Contoh: Belanja Sayur & Lauk Pasar'
              }
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          {txType !== 'transfer' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Kategori *
                </label>
                <select
                  required
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                >
                  {txType === 'income'
                    ? INCOME_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))
                    : EXPENSE_CATEGORY_GROUPS.map((grp) => (
                        <optgroup key={grp.group} label={grp.group}>
                          {grp.items.map((item) => (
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
                  {txType === 'income' ? 'Metode Penerimaan' : 'Metode Pembayaran'}
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                >
                  {(txType === 'income' ? RECEIVE_METHODS : PAYMENT_METHODS).map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {txType === 'income' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Sumber Pemasukan
              </label>
              <input
                type="text"
                maxLength={LIMITS.TX_SOURCE_MAX}
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder="Contoh: PT Maju Sejahtera / Toko Online"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          )}

          <div className={`grid grid-cols-1 ${txType === 'transfer' ? 'sm:grid-cols-2' : ''} gap-4`}>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {txType === 'income'
                  ? 'Rekening Penerima *'
                  : txType === 'transfer'
                    ? 'Rekening Asal *'
                    : 'Rekening Sumber Uang *'}
              </label>
              <select
                required
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                {accounts.length === 0 && <option value="">Belum ada rekening</option>}
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} ({formatRupiah(accountBalances.get(acc.id) ?? acc.initialBalance)})
                  </option>
                ))}
              </select>
            </div>

            {txType === 'transfer' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Rekening Tujuan *
                </label>
                <select
                  required
                  value={toAccountId}
                  onChange={(e) => setToAccountId(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} ({formatRupiah(accountBalances.get(acc.id) ?? acc.initialBalance)})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Keterangan</label>
            <textarea
              rows={2}
              maxLength={LIMITS.TX_NOTES_MAX}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catatan tambahan (opsional)..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          {/* Receipt Upload */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Foto Bukti Transaksi / Struk (Opsional)
            </label>
            {receiptFile ? (
              <div className="flex items-center gap-3 p-2.5 rounded-xl border border-emerald-200 bg-emerald-50/50">
                <img
                  src={receiptFile.dataUrl}
                  alt="Pratinjau struk"
                  className="w-14 h-14 object-cover rounded-lg border border-slate-200 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-slate-800 truncate">{receiptFile.fileName}</p>
                  <p className="text-xs text-emerald-700">Siap disimpan permanen ke database keluarga</p>
                </div>
                <button
                  type="button"
                  onClick={() => setReceiptFile(null)}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-red-600 hover:bg-red-50"
                  aria-label="Hapus lampiran"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <label className="flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs sm:text-sm font-medium text-slate-600 cursor-pointer transition-colors">
                <Camera className="w-4 h-4 text-emerald-700" />
                <span>
                  {compressing
                    ? 'Memproses foto struk...'
                    : editingTx?.hasReceipt
                      ? 'Ganti Foto Struk yang Tersimpan'
                      : 'Unggah Foto Struk / Bukti Transfer'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  disabled={compressing}
                  className="hidden"
                />
              </label>
            )}
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting || compressing}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-700 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting ? 'Menyimpan...' : editingTx ? 'Simpan Perubahan' : 'Simpan Transaksi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
