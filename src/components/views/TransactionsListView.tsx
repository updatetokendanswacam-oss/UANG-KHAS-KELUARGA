import React, { useMemo, useState } from 'react';
import {
  Edit3,
  Image as ImageIcon,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useHousehold } from '../../contexts/HouseholdContext';
import { formatDateShortID, formatRupiah } from '../../lib/format';
import type { MemberRole, Transaction, TransactionType } from '../../types/finance';
import {
  ALL_EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  ROLE_LABELS,
  TX_TYPE_LABELS,
} from '../../types/finance';

interface TransactionsListViewProps {
  mode: 'income' | 'expense' | 'all';
  onOpenNew: (defaultMode: 'income' | 'expense' | 'transfer') => void;
  onEdit: (tx: Transaction) => void;
  onSelectDetail: (tx: Transaction) => void;
}

export const TransactionsListView: React.FC<TransactionsListViewProps> = ({
  mode,
  onOpenNew,
  onEdit,
  onSelectDetail,
}) => {
  const { accounts, transactions, offlineQueue, deleteTransaction, removeQueuedTransaction } = useHousehold();

  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState<TransactionType | ''>('');
  const [roleFilter, setRoleFilter] = useState<MemberRole | ''>('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a.name])), [accounts]);

  const categoryOptions = useMemo(() => {
    if (mode === 'income') return INCOME_CATEGORIES;
    if (mode === 'expense') return ALL_EXPENSE_CATEGORIES;
    return Array.from(new Set([...INCOME_CATEGORIES, ...ALL_EXPENSE_CATEGORIES, ...transactions.map((t) => t.category)]));
  }, [mode, transactions]);

  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      if (mode === 'income' && tx.type !== 'income') return false;
      if (mode === 'expense' && tx.type !== 'expense') return false;
      if (mode === 'all' && typeFilter && tx.type !== typeFilter) return false;
      if (categoryFilter && tx.category !== categoryFilter) return false;
      if (roleFilter && tx.recordedByRole !== roleFilter) return false;
      if (startDate && tx.date < startDate) return false;
      if (endDate && tx.date > endDate) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${tx.title} ${tx.category} ${tx.notes} ${tx.source} ${tx.recordedByName} ${accountMap.get(tx.accountId) ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, mode, typeFilter, categoryFilter, roleFilter, startDate, endDate, search, accountMap]);

  const totalNominal = useMemo(
    () => filteredTransactions.reduce((sum, tx) => sum + tx.amount, 0),
    [filteredTransactions]
  );

  const pageTitle =
    mode === 'income'
      ? 'Pemasukan Keluarga'
      : mode === 'expense'
        ? 'Pengeluaran Keluarga'
        : 'Riwayat Seluruh Transaksi';

  const pageSubtitle =
    mode === 'income'
      ? 'Catat gaji suami, gaji istri, bonus, THR, dan seluruh pendapatan keluarga.'
      : mode === 'expense'
        ? 'Catat belanja harian, tagihan, transportasi, kebutuhan anak, dan kewajiban.'
        : 'Kronologi lengkap seluruh pemasukan, pengeluaran, transfer, tabungan, dan pembayaran.';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            {pageTitle}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{pageSubtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => onOpenNew(mode === 'income' ? 'income' : 'expense')}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {mode === 'income'
            ? 'Tambah Pemasukan'
            : mode === 'expense'
              ? 'Tambah Pengeluaran'
              : 'Catat Transaksi'}
        </button>
      </div>

      {/* Pending Offline Queue Items */}
      {offlineQueue.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-2">
          <p className="text-xs font-semibold text-amber-900">
            Antrean Offline ({offlineQueue.length} transaksi belum dikonfirmasi server)
          </p>
          <div className="divide-y divide-amber-200/70">
            {offlineQueue.map((q) => (
              <div key={q.clientRequestId} className="py-2 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <span className="font-semibold text-amber-950">{q.title}</span>
                  <span className="text-amber-800"> · {q.category} · {formatDateShortID(q.date)}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono font-semibold text-amber-950">{formatRupiah(q.amount)}</span>
                  <button
                    type="button"
                    onClick={() => removeQueuedTransaction(q.clientRequestId)}
                    className="text-red-700 hover:underline font-semibold"
                  >
                    Batalkan
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, kategori, pencatat..."
              className="w-full min-h-[42px] rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter kategori"
            className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          >
            <option value="">Semua Kategori</option>
            {categoryOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              aria-label="Tanggal mulai"
              className="w-full min-h-[42px] rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-mono text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              aria-label="Tanggal akhir"
              className="w-full min-h-[42px] rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-mono text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            {mode === 'all' ? (
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as TransactionType | '')}
                aria-label="Filter jenis transaksi"
                className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                <option value="">Semua Jenis</option>
                {(Object.keys(TX_TYPE_LABELS) as TransactionType[]).map((k) => (
                  <option key={k} value={k}>
                    {TX_TYPE_LABELS[k]}
                  </option>
                ))}
              </select>
            ) : (
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as MemberRole | '')}
                aria-label="Filter pencatat"
                className="col-span-2 w-full min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                <option value="">Semua Pencatat (Suami & Istri)</option>
                <option value="suami">Dicatat Suami</option>
                <option value="istri">Dicatat Istri</option>
              </select>
            )}

            {mode === 'all' && (
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as MemberRole | '')}
                aria-label="Filter pencatat"
                className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                <option value="">Semua Pencatat</option>
                <option value="suami">Suami</option>
                <option value="istri">Istri</option>
              </select>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs text-slate-500">
          <span>
            Menampilkan <strong className="text-slate-800">{filteredTransactions.length}</strong> transaksi
            {mode !== 'all' && (
              <>
                {' '}· Total:{' '}
                <strong
                  className={`font-mono tabular-nums ${
                    mode === 'income' ? 'text-emerald-700' : 'text-red-600'
                  }`}
                >
                  {formatRupiah(totalNominal)}
                </strong>
              </>
            )}
          </span>
          {(search || startDate || endDate || categoryFilter || typeFilter || roleFilter) && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setStartDate('');
                setEndDate('');
                setCategoryFilter('');
                setTypeFilter('');
                setRoleFilter('');
              }}
              className="text-emerald-700 font-semibold hover:underline"
            >
              Reset Filter
            </button>
          )}
        </div>
      </div>

      {/* Table / List */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        {filteredTransactions.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-semibold text-slate-800">Tidak ada transaksi ditemukan</p>
            <p className="text-xs text-slate-500 mt-1">
              Tambahkan transaksi baru atau ubah kriteria pencarian Anda.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500">
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4">Transaksi & Kategori</th>
                  <th className="py-3 px-4 hidden md:table-cell">Rekening & Metode</th>
                  <th className="py-3 px-4 hidden sm:table-cell">Pencatat</th>
                  <th className="py-3 px-4 text-right">Nominal</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredTransactions.map((tx) => {
                  const isIn =
                    tx.type === 'income' ||
                    tx.type === 'receivable_payment' ||
                    tx.type === 'saving_out';
                  const isTransfer = tx.type === 'transfer' || tx.type === 'saving_in';
                  const canEdit =
                    tx.type === 'income' || tx.type === 'expense' || tx.type === 'transfer';

                  return (
                    <tr
                      key={tx.id}
                      onClick={() => onSelectDetail(tx)}
                      className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap font-mono text-xs text-slate-600">
                        {formatDateShortID(tx.date)}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                          <span>{tx.title}</span>
                          {tx.hasReceipt && (
                            <ImageIcon
                              className="w-3.5 h-3.5 text-emerald-700 shrink-0"
                              aria-label="Ada bukti struk"
                            />
                          )}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {tx.category}
                          {mode === 'all' ? ` · ${TX_TYPE_LABELS[tx.type]}` : ''}
                          {tx.editHistory && tx.editHistory.length > 0
                            ? ` · Diubah ${tx.editHistory.length}x`
                            : ''}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 hidden md:table-cell text-xs text-slate-600">
                        <div className="font-medium text-slate-800">
                          {accountMap.get(tx.accountId) ?? '-'}
                          {tx.toAccountId ? ` → ${accountMap.get(tx.toAccountId) ?? '-'}` : ''}
                        </div>
                        <div className="text-slate-500">{tx.paymentMethod || tx.source || '-'}</div>
                      </td>
                      <td className="py-3.5 px-4 hidden sm:table-cell text-xs text-slate-600 whitespace-nowrap">
                        <span className="font-medium text-slate-800">{tx.recordedByName}</span>
                        <span className="text-slate-400"> · {ROLE_LABELS[tx.recordedByRole]}</span>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap font-mono tabular-nums font-bold">
                        <span
                          className={
                            isTransfer
                              ? 'text-slate-800'
                              : isIn
                                ? 'text-emerald-700'
                                : 'text-red-600'
                          }
                        >
                          {isTransfer ? '' : isIn ? '+' : '-'}
                          {formatRupiah(tx.amount)}
                        </span>
                      </td>
                      <td
                        className="py-3.5 px-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {confirmDeleteId === tx.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                deleteTransaction(tx);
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
                          <div className="inline-flex items-center gap-1">
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => onEdit(tx)}
                                aria-label="Edit transaksi"
                                className="p-2 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(tx.id)}
                              aria-label="Hapus transaksi"
                              className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
