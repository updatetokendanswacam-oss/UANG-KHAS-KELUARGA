import React, { useMemo, useState } from 'react';
import { Camera, Search, Trash2, X } from 'lucide-react';
import { useHousehold } from '../../contexts/HouseholdContext';
import { compressReceiptImage, formatDateShortID, formatRupiah, getTodayISO } from '../../lib/format';
import type { Receipt } from '../../types/finance';
import { ALL_EXPENSE_CATEGORIES, LIMITS, ROLE_LABELS } from '../../types/finance';
import { CurrencyInput } from '../CurrencyInput';

export const ReceiptsView: React.FC = () => {
  const { receipts, transactions, uploadStandaloneReceipt, deleteReceipt } = useHousehold();
  const [search, setSearch] = useState('');
  const [selectedReceipt, setSelectedReceipt] = useState<Receipt | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Upload Modal
  const [uploadOpen, setUploadOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(ALL_EXPENSE_CATEGORIES[0]);
  const [linkedTxId, setLinkedTxId] = useState('');
  const [fileData, setFileData] = useState<{
    dataUrl: string;
    mimeType: 'image/jpeg';
    fileName: string;
  } | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const filtered = useMemo(() => {
    if (!search.trim()) return receipts;
    const q = search.toLowerCase();
    return receipts.filter((r) =>
      `${r.title} ${r.category} ${r.uploadedByName} ${r.fileName}`.toLowerCase().includes(q)
    );
  }, [receipts, search]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setCompressing(true);
    try {
      const compressed = await compressReceiptImage(file);
      setFileData(compressed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses gambar.');
    } finally {
      setCompressing(false);
    }
  };

  const handleLinkedTxSelect = (txId: string) => {
    setLinkedTxId(txId);
    const tx = transactions.find((t) => t.id === txId);
    if (tx) {
      setTitle(tx.title);
      setDate(tx.date);
      setAmount(String(tx.amount));
      setCategory(tx.category);
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileData) {
      setErrorMsg('Pilih foto struk terlebih dahulu.');
      return;
    }
    setSubmitting(true);
    try {
      await uploadStandaloneReceipt({
        title: title.trim() || 'Struk Belanja',
        date,
        amount: Number(amount) || 0,
        category,
        transactionId: linkedTxId || '',
        dataUrl: fileData.dataUrl,
        mimeType: fileData.mimeType,
        fileName: fileData.fileName,
      });
      setUploadOpen(false);
      setTitle('');
      setAmount('');
      setLinkedTxId('');
      setFileData(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengunggah foto bukti.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Bukti Transaksi & Struk Belanja
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Tersimpan permanen di cloud keluarga dan dapat dibuka oleh Suami maupun Istri kapan saja.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setErrorMsg('');
            setFileData(null);
            setDate(getTodayISO());
            setUploadOpen(true);
          }}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 whitespace-nowrap shrink-0"
        >
          <Camera className="w-4 h-4" />
          Unggah Foto Struk
        </button>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama struk, kategori, atau pengunggah..."
          className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
        />
      </div>

      {/* Gallery */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl px-6 py-14 text-center">
          <p className="text-sm font-semibold text-slate-800">Belum ada foto bukti transaksi</p>
          <p className="text-xs text-slate-500 mt-1">
            Unggah struk belanja dari sini atau lampirkan langsung saat mencatat pemasukan/pengeluaran.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((rcp) => (
            <div
              key={rcp.id}
              className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col"
            >
              <button
                type="button"
                onClick={() => setSelectedReceipt(rcp)}
                className="aspect-[4/3] w-full bg-slate-100 overflow-hidden"
              >
                <img
                  src={rcp.imageData}
                  alt={rcp.title}
                  className="w-full h-full object-cover hover:scale-105 transition-transform duration-200"
                />
              </button>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 truncate">{rcp.title}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {formatDateShortID(rcp.date)} · {rcp.category}
                  </p>
                  <p className="text-xs font-mono font-bold text-emerald-700 mt-1">
                    {formatRupiah(rcp.amount)}
                  </p>
                </div>
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="truncate">
                    {rcp.uploadedByName} ({ROLE_LABELS[rcp.uploadedByRole]})
                  </span>
                  {confirmDeleteId === rcp.id ? (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteReceipt(rcp);
                          setConfirmDeleteId(null);
                        }}
                        className="px-2 py-1 rounded-lg bg-red-600 text-[11px] font-semibold text-white hover:bg-red-700"
                      >
                        Hapus
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(rcp.id)}
                      aria-label="Hapus bukti"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Upload Modal */}
      {uploadOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs sm:p-4">
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-xl max-h-[90vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Unggah Foto Bukti Transaksi</h2>
              <button
                type="button"
                onClick={() => setUploadOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleUploadSubmit} className="overflow-y-auto p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Tautkan ke Transaksi (Opsional)
                </label>
                <select
                  value={linkedTxId}
                  onChange={(e) => handleLinkedTxSelect(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Simpan sebagai arsip bukti mandiri</option>
                  {transactions.slice(0, 30).map((t) => (
                    <option key={t.id} value={t.id}>
                      {formatDateShortID(t.date)} — {t.title} ({formatRupiah(t.amount)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Judul Bukti / Struk *
                </label>
                <input
                  type="text"
                  required
                  maxLength={LIMITS.TX_TITLE_MAX}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Struk Belanja Bulanan Minimarket"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Tanggal *</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Nominal</label>
                  <CurrencyInput
                    value={amount}
                    onChange={setAmount}
                    placeholder="0"
                    ariaLabel="Nominal struk"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Foto Struk *</label>
                {fileData ? (
                  <div className="rounded-xl border border-emerald-200 p-2 bg-emerald-50/40 space-y-2">
                    <img
                      src={fileData.dataUrl}
                      alt="Preview"
                      className="w-full max-h-48 object-contain rounded-lg bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setFileData(null)}
                      className="text-xs font-semibold text-red-600 hover:underline"
                    >
                      Ganti Foto
                    </button>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center gap-2 min-h-[110px] rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 cursor-pointer p-4 text-center">
                    <Camera className="w-6 h-6 text-emerald-700" />
                    <span className="text-xs font-medium text-slate-600">
                      {compressing ? 'Mengompres foto struk...' : 'Ketuk untuk memilih atau memotret struk'}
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
                <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                  {errorMsg}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUploadOpen(false)}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 text-sm text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting || compressing}
                  className="min-h-[42px] px-5 py-2 rounded-xl bg-emerald-700 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  {submitting ? 'Mengunggah...' : 'Simpan Permanen'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Lightbox Viewer */}
      {selectedReceipt && (
        <div
          onClick={() => setSelectedReceipt(null)}
          className="fixed inset-0 z-50 bg-slate-950/90 flex flex-col items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white rounded-2xl overflow-hidden shadow-2xl"
          >
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">{selectedReceipt.title}</h3>
                <p className="text-xs text-slate-500">
                  {formatDateShortID(selectedReceipt.date)} · {formatRupiah(selectedReceipt.amount)} ·{' '}
                  {selectedReceipt.uploadedByName} ({ROLE_LABELS[selectedReceipt.uploadedByRole]})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReceipt(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-slate-100 p-4 flex items-center justify-center">
              <img
                src={selectedReceipt.imageData}
                alt={selectedReceipt.title}
                className="max-h-[70vh] object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
