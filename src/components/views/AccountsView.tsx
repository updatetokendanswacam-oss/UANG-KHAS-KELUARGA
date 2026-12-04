import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Edit3, Plus, Trash2, X } from 'lucide-react';
import { useHousehold } from '../../contexts/HouseholdContext';
import { computeAccountBalances } from '../../lib/financeCalculations';
import { formatDateShortID, formatRupiah } from '../../lib/format';
import type { Account, AccountType, Transaction } from '../../types/finance';
import { ACCOUNT_TYPE_LABELS, LIMITS, TX_TYPE_LABELS } from '../../types/finance';
import { CurrencyInput } from '../CurrencyInput';

interface AccountsViewProps {
  onOpenTransfer: () => void;
  onSelectTx: (tx: Transaction) => void;
}

export const AccountsView: React.FC<AccountsViewProps> = ({ onOpenTransfer, onSelectTx }) => {
  const { accounts, transactions, addAccount, updateAccount, deleteAccount } = useHousehold();

  const summaries = useMemo(
    () => computeAccountBalances(accounts, transactions),
    [accounts, transactions]
  );
  const totalBalance = summaries.reduce((s, a) => s + a.currentBalance, 0);

  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);

  const [name, setName] = useState('');
  const [type, setType] = useState<AccountType>('bank');
  const [initialBalance, setInitialBalance] = useState('0');
  const [accountNumber, setAccountNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const openCreate = () => {
    setEditing(null);
    setName('');
    setType('bank');
    setInitialBalance('0');
    setAccountNumber('');
    setNotes('');
    setErrorMsg('');
    setModalOpen(true);
  };

  const openEdit = (acc: Account) => {
    setEditing(acc);
    setName(acc.name);
    setType(acc.type);
    setInitialBalance(String(acc.initialBalance));
    setAccountNumber(acc.accountNumber || '');
    setNotes(acc.notes || '');
    setErrorMsg('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const payload = {
        name,
        type,
        initialBalance: Number(initialBalance) || 0,
        accountNumber,
        notes,
      };
      if (editing) {
        await updateAccount(editing, payload);
      } else {
        await addAccount(payload);
      }
      setModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan rekening.');
    } finally {
      setSubmitting(false);
    }
  };

  const selectedAccount = accounts.find((a) => a.id === selectedAccountId) || null;
  const accountTransactions = useMemo(() => {
    if (!selectedAccountId) return [];
    return transactions.filter(
      (tx) => tx.accountId === selectedAccountId || tx.toAccountId === selectedAccountId
    );
  }, [transactions, selectedAccountId]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Rekening dan Kas Keluarga
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Total saldo seluruh kas, rekening bank, dompet digital, dan tabungan:{' '}
            <strong className="font-mono tabular-nums text-emerald-700">
              {formatRupiah(totalBalance)}
            </strong>
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenTransfer}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
          >
            <ArrowLeftRight className="w-4 h-4 text-emerald-700" />
            Transfer Antar Rekening
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Tambah Rekening
          </button>
        </div>
      </div>

      {/* Accounts Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {summaries.map((item) => {
          const isSelected = selectedAccountId === item.account.id;
          return (
            <div
              key={item.account.id}
              onClick={() => setSelectedAccountId(isSelected ? null : item.account.id)}
              className={`bg-white border rounded-2xl p-5 space-y-3 cursor-pointer transition-colors ${
                isSelected
                  ? 'border-emerald-600 ring-1 ring-emerald-600'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-emerald-700">
                    {ACCOUNT_TYPE_LABELS[item.account.type]}
                  </p>
                  <h3 className="text-base font-bold text-slate-900 truncate mt-0.5">
                    {item.account.name}
                  </h3>
                  {item.account.accountNumber && (
                    <p className="text-xs font-mono text-slate-400 mt-0.5">
                      {item.account.accountNumber}
                    </p>
                  )}
                </div>

                <div
                  className="flex items-center gap-1 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  {confirmDeleteId === item.account.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          if (accounts.length > 1) {
                            await deleteAccount(item.account.id);
                            if (selectedAccountId === item.account.id) setSelectedAccountId(null);
                          }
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
                        onClick={() => openEdit(item.account)}
                        aria-label="Edit rekening"
                        className="p-2 rounded-lg text-slate-400 hover:text-emerald-700 hover:bg-emerald-50"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (accounts.length > 1) setConfirmDeleteId(item.account.id);
                        }}
                        disabled={accounts.length <= 1}
                        aria-label="Hapus rekening"
                        className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-30"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {confirmDeleteId === item.account.id && item.txCount > 0 && (
                <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                  Rekening ini memiliki {item.txCount} mutasi tercatat. Yakin ingin menghapus?
                </p>
              )}

              <div className="pt-2 border-t border-slate-100">
                <p className="text-xs text-slate-500">Saldo Saat Ini</p>
                <p
                  className={`text-xl font-bold font-mono tabular-nums mt-0.5 ${
                    item.currentBalance < 0 ? 'text-red-600' : 'text-slate-900'
                  }`}
                >
                  {formatRupiah(item.currentBalance)}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs pt-1 text-slate-500">
                <div>
                  Masuk:{' '}
                  <span className="font-mono text-emerald-700 font-medium">
                    +{formatRupiah(item.totalIn)}
                  </span>
                </div>
                <div className="text-right">
                  Keluar:{' '}
                  <span className="font-mono text-slate-700 font-medium">
                    -{formatRupiah(item.totalOut)}
                  </span>
                </div>
              </div>

              <p className="text-[11px] text-emerald-700 font-medium">
                {isSelected ? 'Menampilkan riwayat mutasi di bawah' : `Lihat ${item.txCount} mutasi rekening`}
              </p>
            </div>
          );
        })}
      </div>

      {/* Selected Account Mutation History */}
      {selectedAccount && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Mutasi Rekening: {selectedAccount.name}
              </h2>
              <p className="text-xs text-slate-500">
                Saldo awal: {formatRupiah(selectedAccount.initialBalance)} · {accountTransactions.length} transaksi terkait
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedAccountId(null)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-900"
            >
              Tutup
            </button>
          </div>
          {accountTransactions.length === 0 ? (
            <p className="px-5 py-8 text-center text-xs text-slate-500">
              Belum ada mutasi transaksi pada rekening ini.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {accountTransactions.map((tx) => {
                const isIncomingToThis =
                  (tx.type === 'income' && tx.accountId === selectedAccount.id) ||
                  (tx.type === 'receivable_payment' && tx.accountId === selectedAccount.id) ||
                  (tx.type === 'transfer' && tx.toAccountId === selectedAccount.id) ||
                  (tx.type === 'saving_in' && tx.toAccountId === selectedAccount.id) ||
                  (tx.type === 'saving_out' && tx.accountId === selectedAccount.id);

                return (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => onSelectTx(tx)}
                    className="w-full px-5 py-3 flex items-center justify-between gap-4 hover:bg-slate-50 text-left"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{tx.title}</p>
                      <p className="text-xs text-slate-500">
                        {formatDateShortID(tx.date)} · {TX_TYPE_LABELS[tx.type]} · {tx.category}
                      </p>
                    </div>
                    <span
                      className={`text-sm font-bold font-mono tabular-nums ${
                        isIncomingToThis ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {isIncomingToThis ? '+' : '-'}
                      {formatRupiah(tx.amount)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Add/Edit Account Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs sm:p-4">
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-xl">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editing ? 'Edit Rekening / Kas' : 'Tambah Rekening / Kas'}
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
                  Nama Rekening / Kas *
                </label>
                <input
                  type="text"
                  required
                  maxLength={LIMITS.ACCOUNT_NAME_MAX}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Bank BCA Keluarga / GoPay Istri"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Jenis *</label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as AccountType)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {(Object.keys(ACCOUNT_TYPE_LABELS) as AccountType[]).map((k) => (
                    <option key={k} value={k}>
                      {ACCOUNT_TYPE_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Saldo Awal
                </label>
                <CurrencyInput
                  value={initialBalance}
                  onChange={setInitialBalance}
                  allowNegative
                  placeholder="0"
                  ariaLabel="Saldo awal rekening"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Nomor Rekening / Nomor HP (Opsional)
                </label>
                <input
                  type="text"
                  maxLength={LIMITS.ACCOUNT_NUMBER_MAX}
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="1234-5678-90"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Catatan</label>
                <input
                  type="text"
                  maxLength={300}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Keterangan singkat..."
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
                  onClick={() => setModalOpen(false)}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 text-sm text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[42px] px-5 py-2 rounded-xl bg-emerald-700 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan Rekening'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
