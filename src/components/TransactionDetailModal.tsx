import React, { useState } from 'react';
import { Clock, Edit3, Image as ImageIcon, Trash2, X } from 'lucide-react';
import { useHousehold } from '../contexts/HouseholdContext';
import { formatDateID, formatDateTimeID, formatRupiah } from '../lib/format';
import type { Transaction } from '../types/finance';
import { ROLE_LABELS, TX_TYPE_LABELS } from '../types/finance';

interface TransactionDetailModalProps {
  transaction: Transaction | null;
  onClose: () => void;
  onEdit: (tx: Transaction) => void;
}

export const TransactionDetailModal: React.FC<TransactionDetailModalProps> = ({
  transaction,
  onClose,
  onEdit,
}) => {
  const { accounts, receipts, deleteTransaction, deleteReceipt } = useHousehold();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [zoomReceipt, setZoomReceipt] = useState(false);

  if (!transaction) return null;

  const accountName = accounts.find((a) => a.id === transaction.accountId)?.name ?? '-';
  const toAccountName = transaction.toAccountId
    ? accounts.find((a) => a.id === transaction.toAccountId)?.name ?? '-'
    : '';
  const receipt = transaction.receiptId
    ? receipts.find((r) => r.id === transaction.receiptId)
    : receipts.find((r) => r.transactionId === transaction.id);

  const isPositive =
    transaction.type === 'income' ||
    transaction.type === 'receivable_payment' ||
    transaction.type === 'saving_out';

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteTransaction(transaction);
      onClose();
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs sm:p-4">
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-xl max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-slate-500">
              {TX_TYPE_LABELS[transaction.type]} · {formatDateID(transaction.date)}
            </p>
            <h2 className="text-base font-bold text-slate-900 mt-0.5">{transaction.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-5 py-4 space-y-5">
          {/* Amount highlight */}
          <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3.5 flex items-center justify-between gap-4">
            <span className="text-xs font-medium text-slate-500">Nominal Transaksi</span>
            <span
              className={`text-xl font-bold font-mono tabular-nums ${
                transaction.type === 'transfer' || transaction.type === 'saving_in'
                  ? 'text-slate-900'
                  : isPositive
                    ? 'text-emerald-700'
                    : 'text-red-600'
              }`}
            >
              {transaction.type === 'transfer'
                ? formatRupiah(transaction.amount)
                : isPositive
                  ? `+${formatRupiah(transaction.amount)}`
                  : `-${formatRupiah(transaction.amount)}`}
            </span>
          </div>

          {/* Structured Key-Value Details */}
          <dl className="divide-y divide-slate-100 text-sm">
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">Kategori</dt>
              <dd className="font-medium text-slate-900 text-right">
                {transaction.category}
                {transaction.categoryGroup ? ` (${transaction.categoryGroup})` : ''}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">
                {transaction.type === 'income' ? 'Rekening Penerima' : 'Rekening Sumber'}
              </dt>
              <dd className="font-medium text-slate-900 text-right">{accountName}</dd>
            </div>
            {toAccountName && (
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">Rekening Tujuan</dt>
                <dd className="font-medium text-slate-900 text-right">{toAccountName}</dd>
              </div>
            )}
            {transaction.source && (
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">Sumber Pemasukan</dt>
                <dd className="font-medium text-slate-900 text-right">{transaction.source}</dd>
              </div>
            )}
            {transaction.paymentMethod && (
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">Metode</dt>
                <dd className="font-medium text-slate-900 text-right">{transaction.paymentMethod}</dd>
              </div>
            )}
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">Dicatat Oleh</dt>
              <dd className="font-medium text-slate-900 text-right">
                {transaction.recordedByName} ({ROLE_LABELS[transaction.recordedByRole]})
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">Waktu Input</dt>
              <dd className="font-mono text-xs text-slate-700 text-right">
                {formatDateTimeID(transaction.createdAt)}
              </dd>
            </div>
            {transaction.notes && (
              <div className="py-2.5">
                <dt className="text-slate-500 mb-1">Keterangan</dt>
                <dd className="text-slate-800 bg-slate-50 rounded-lg p-2.5 text-xs leading-relaxed">
                  {transaction.notes}
                </dd>
              </div>
            )}
          </dl>

          {/* Receipt Preview */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-emerald-700" />
                Bukti Transaksi / Struk
              </h3>
              {receipt && (
                <button
                  type="button"
                  onClick={() => deleteReceipt(receipt)}
                  className="text-xs text-red-600 hover:underline font-medium"
                >
                  Hapus Foto
                </button>
              )}
            </div>
            {receipt ? (
              <button
                type="button"
                onClick={() => setZoomReceipt(true)}
                className="w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-50 hover:border-emerald-400 transition-colors text-left"
              >
                <img
                  src={receipt.imageData}
                  alt={receipt.title}
                  className="w-full max-h-64 object-contain bg-slate-100"
                />
                <div className="px-3 py-2 text-xs text-slate-500 flex items-center justify-between">
                  <span className="truncate">{receipt.fileName}</span>
                  <span className="text-emerald-700 font-medium shrink-0">Perbesar</span>
                </div>
              </button>
            ) : (
              <p className="text-xs text-slate-400">Tidak ada foto struk terlampir pada transaksi ini.</p>
            )}
          </div>

          {/* Audit / Edit History */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <h3 className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-slate-500" />
              Riwayat Perubahan ({transaction.editHistory?.length || 0})
            </h3>
            {transaction.editHistory && transaction.editHistory.length > 0 ? (
              <ul className="space-y-2">
                {transaction.editHistory.map((item, idx) => (
                  <li
                    key={idx}
                    className="rounded-lg bg-slate-50 border border-slate-200/80 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2 text-slate-500">
                      <span className="font-medium text-slate-800">
                        {item.editedByName} ({ROLE_LABELS[item.editedByRole]})
                      </span>
                      <span className="font-mono text-[11px]">{formatDateTimeID(item.editedAt)}</span>
                    </div>
                    <p className="mt-1 text-slate-600">{item.summary}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-400">Belum pernah diubah sejak pencatatan awal.</p>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-100 flex items-center justify-between gap-3">
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              Hapus
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="min-h-[40px] px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700"
              >
                {deleting ? 'Menghapus...' : 'Ya, Hapus Permanen'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="min-h-[40px] px-2.5 py-1.5 text-xs text-slate-600 hover:text-slate-900"
              >
                Batal
              </button>
            </div>
          )}

          {(transaction.type === 'income' ||
            transaction.type === 'expense' ||
            transaction.type === 'transfer') && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(transaction);
              }}
              className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 transition-colors"
            >
              <Edit3 className="w-4 h-4" />
              Edit Transaksi
            </button>
          )}
        </div>
      </div>

      {/* Fullscreen Lightbox */}
      {zoomReceipt && receipt && (
        <div
          onClick={() => setZoomReceipt(false)}
          className="fixed inset-0 z-60 bg-slate-950/90 flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setZoomReceipt(false)}
            className="fixed top-4 right-4 min-h-[44px] min-w-[44px] rounded-full bg-white/10 text-white flex items-center justify-center hover:bg-white/20"
            aria-label="Tutup pratinjau"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={receipt.imageData}
            alt={receipt.title}
            className="max-w-full max-h-[88vh] object-contain rounded-xl"
          />
        </div>
      )}
    </div>
  );
};
