import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { useHousehold } from '../../contexts/HouseholdContext';
import {
  exportHouseholdBackupJSON,
  exportReportToExcel,
  exportReportToPDF,
} from '../../lib/exportReports';
import {
  computeAccountBalances,
  computeFinancialReport,
  computeSavingsProgress,
  type ReportPreset,
} from '../../lib/financeCalculations';
import {
  formatDateShortID,
  formatRupiah,
  getCurrentMonthISO,
  getTodayISO,
} from '../../lib/format';
import {
  ACCOUNT_TYPE_LABELS,
  ROLE_LABELS,
  SAVINGS_CATEGORY_LABELS,
  TX_TYPE_LABELS,
} from '../../types/finance';

const REPORT_PRESETS: { id: ReportPreset; label: string }[] = [
  { id: 'harian', label: 'Laporan Harian' },
  { id: 'mingguan', label: 'Laporan Mingguan' },
  { id: 'bulanan', label: 'Laporan Bulanan' },
  { id: 'tahunan', label: 'Laporan Tahunan' },
  { id: 'pemasukan_suami', label: 'Pemasukan Suami' },
  { id: 'pemasukan_istri', label: 'Pemasukan Istri' },
  { id: 'pengeluaran_keluarga', label: 'Pengeluaran Keluarga' },
  { id: 'per_kategori', label: 'Laporan Per Kategori' },
  { id: 'tabungan', label: 'Laporan Tabungan' },
  { id: 'utang_piutang', label: 'Utang & Piutang' },
  { id: 'saldo_rekening', label: 'Saldo Seluruh Rekening' },
];

export const ReportsView: React.FC = () => {
  const { household, accounts, transactions, budgets, savingsGoals, debts, showToast } =
    useHousehold();

  const [preset, setPreset] = useState<ReportPreset>('bulanan');
  const [selectedDate, setSelectedDate] = useState(getTodayISO());
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthISO());
  const [selectedYear, setSelectedYear] = useState(getTodayISO().slice(0, 4));
  const [exporting, setExporting] = useState<'pdf' | 'excel' | null>(null);

  const accountBalances = useMemo(
    () => computeAccountBalances(accounts, transactions),
    [accounts, transactions]
  );
  const savingsProgress = useMemo(
    () => computeSavingsProgress(savingsGoals, transactions),
    [savingsGoals, transactions]
  );
  const report = useMemo(
    () =>
      computeFinancialReport(
        preset,
        accounts,
        transactions,
        selectedDate,
        selectedMonth,
        selectedYear
      ),
    [preset, accounts, transactions, selectedDate, selectedMonth, selectedYear]
  );

  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a.name])), [accounts]);

  const handleExportPDF = async () => {
    setExporting('pdf');
    try {
      await exportReportToPDF(
        household?.name || 'Keuangan Rumah Tangga',
        report,
        accountBalances,
        savingsProgress,
        debts
      );
      showToast('success', 'Laporan PDF berhasil diunduh.');
    } catch {
      showToast('error', 'Gagal membuat file PDF. Coba lagi.');
    } finally {
      setExporting(null);
    }
  };

  const handleExportExcel = async () => {
    setExporting('excel');
    try {
      await exportReportToExcel(
        household?.name || 'Keuangan Rumah Tangga',
        report,
        accountBalances,
        savingsProgress,
        debts
      );
      showToast('success', 'Laporan Excel (.xlsx) berhasil diunduh.');
    } catch {
      showToast('error', 'Gagal membuat file Excel. Coba lagi.');
    } finally {
      setExporting(null);
    }
  };

  const handleBackupJSON = () => {
    if (!household) return;
    exportHouseholdBackupJSON({
      household,
      accounts,
      transactions,
      budgets,
      savingsGoals,
      debts,
    });
    showToast('success', 'File cadangan data (JSON) berhasil diunduh.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Laporan Keuangan Otomatis
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Seluruh angka dihitung langsung dari database keluarga. Unduh ke PDF, Excel, atau cadangan data.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={exporting !== null}
            onClick={handleExportPDF}
            className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 whitespace-nowrap"
          >
            <FileText className="w-4 h-4" />
            {exporting === 'pdf' ? 'Menyiapkan PDF...' : 'Unduh PDF'}
          </button>
          <button
            type="button"
            disabled={exporting !== null}
            onClick={handleExportExcel}
            className="min-h-[42px] inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs sm:text-sm font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-60 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4" />
            {exporting === 'excel' ? 'Menyiapkan Excel...' : 'Unduh Excel'}
          </button>
          <button
            type="button"
            onClick={handleBackupJSON}
            className="min-h-[42px] inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Cadangan JSON
          </button>
        </div>
      </div>

      {/* Report Selector & Date Controls */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {REPORT_PRESETS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPreset(item.id)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                preset === item.id
                  ? 'bg-emerald-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="text-xs text-slate-600">
            <span className="font-semibold text-slate-900">{report.periodLabel}</span> · Rentang{' '}
            <span className="font-mono">{formatDateShortID(report.startDate)}</span> s/d{' '}
            <span className="font-mono">{formatDateShortID(report.endDate)}</span>
          </div>

          <div className="flex items-center gap-2">
            {(preset === 'harian' || preset === 'mingguan') && (
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                aria-label="Pilih tanggal laporan"
                className="min-h-[40px] rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-mono"
              />
            )}
            {preset === 'tahunan' && (
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                aria-label="Pilih tahun laporan"
                className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-mono"
              >
                {[2024, 2025, 2026, 2027, 2028].map((y) => (
                  <option key={y} value={String(y)}>
                    Tahun {y}
                  </option>
                ))}
              </select>
            )}
            {preset !== 'harian' && preset !== 'mingguan' && preset !== 'tahunan' && (
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                aria-label="Pilih bulan laporan"
                className="min-h-[40px] rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-mono"
              />
            )}
          </div>
        </div>
      </div>

      {/* Mandatory 6 Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-[11px] text-slate-500">Saldo Awal</p>
          <p className="mt-1 text-sm sm:text-base font-bold font-mono tabular-nums text-slate-900">
            {formatRupiah(report.openingBalance)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-[11px] text-slate-500">Total Pemasukan</p>
          <p className="mt-1 text-sm sm:text-base font-bold font-mono tabular-nums text-emerald-700">
            {formatRupiah(report.totalIncome)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-[11px] text-slate-500">Total Pengeluaran</p>
          <p className="mt-1 text-sm sm:text-base font-bold font-mono tabular-nums text-red-600">
            {formatRupiah(report.totalExpense)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-[11px] text-slate-500">Total Tabungan</p>
          <p className="mt-1 text-sm sm:text-base font-bold font-mono tabular-nums text-slate-900">
            {formatRupiah(report.totalSavingsNet)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-[11px] text-slate-500">Total Transfer</p>
          <p className="mt-1 text-sm sm:text-base font-bold font-mono tabular-nums text-slate-900">
            {formatRupiah(report.totalTransfer)}
          </p>
        </div>
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4">
          <p className="text-[11px] text-emerald-800 font-medium">Saldo Akhir</p>
          <p className="mt-1 text-sm sm:text-base font-bold font-mono tabular-nums text-emerald-900">
            {formatRupiah(report.closingBalance)}
          </p>
        </div>
      </div>

      {/* Specialized Report Tables */}
      {preset === 'saldo_rekening' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 font-bold text-sm text-slate-900">
            Laporan Saldo Seluruh Rekening & Kas
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                  <th className="py-3 px-4">Rekening</th>
                  <th className="py-3 px-4">Jenis</th>
                  <th className="py-3 px-4 text-right">Saldo Awal</th>
                  <th className="py-3 px-4 text-right">Total Masuk</th>
                  <th className="py-3 px-4 text-right">Total Keluar</th>
                  <th className="py-3 px-4 text-right">Saldo Akhir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {accountBalances.map((a) => (
                  <tr key={a.account.id}>
                    <td className="py-3 px-4 font-semibold text-slate-900">{a.account.name}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {ACCOUNT_TYPE_LABELS[a.account.type]}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs">
                      {formatRupiah(a.account.initialBalance)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-emerald-700">
                      +{formatRupiah(a.totalIn)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-red-600">
                      -{formatRupiah(a.totalOut)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                      {formatRupiah(a.currentBalance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {preset === 'tabungan' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 font-bold text-sm text-slate-900">
            Ringkasan Target Tabungan Keluarga
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                  <th className="py-3 px-4">Target Tabungan</th>
                  <th className="py-3 px-4">Kategori</th>
                  <th className="py-3 px-4 text-right">Terkumpul</th>
                  <th className="py-3 px-4 text-right">Target</th>
                  <th className="py-3 px-4 text-right">Pencapaian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {savingsProgress.map((s) => (
                  <tr key={s.goal.id}>
                    <td className="py-3 px-4 font-semibold text-slate-900">{s.goal.name}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {SAVINGS_CATEGORY_LABELS[s.goal.category]}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-emerald-700">
                      {formatRupiah(s.collectedAmount)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-600">
                      {formatRupiah(s.goal.targetAmount)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900">
                      {s.percentage}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {preset === 'utang_piutang' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 font-bold text-sm text-slate-900">
            Daftar Utang & Piutang Keluarga
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                  <th className="py-3 px-4">Pihak</th>
                  <th className="py-3 px-4">Jenis</th>
                  <th className="py-3 px-4 text-right">Awal</th>
                  <th className="py-3 px-4 text-right">Terbayar</th>
                  <th className="py-3 px-4 text-right">Sisa</th>
                  <th className="py-3 px-4">Jatuh Tempo</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {debts.map((d) => (
                  <tr key={d.id}>
                    <td className="py-3 px-4 font-semibold text-slate-900">{d.partyName}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {d.kind === 'utang' ? 'Utang' : 'Piutang'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs">
                      {formatRupiah(d.initialAmount)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-emerald-700">
                      {formatRupiah(d.paidAmount)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                      {formatRupiah(Math.max(0, d.initialAmount - d.paidAmount))}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">
                      {formatDateShortID(d.dueDate)}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold">
                      {d.status === 'lunas' ? (
                        <span className="text-emerald-700">Lunas</span>
                      ) : (
                        <span className="text-amber-700">Belum Lunas</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {preset === 'per_kategori' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 font-bold text-sm text-slate-900">
            Rekapitulasi Per Kategori
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                  <th className="py-3 px-4">Kategori</th>
                  <th className="py-3 px-4">Jenis</th>
                  <th className="py-3 px-4 text-right">Jumlah Transaksi</th>
                  <th className="py-3 px-4 text-right">Total Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.categoryBreakdown.map((c, idx) => (
                  <tr key={idx}>
                    <td className="py-3 px-4 font-semibold text-slate-900">{c.category}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {TX_TYPE_LABELS[c.type as keyof typeof TX_TYPE_LABELS] ?? c.type}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs">{c.count}</td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                      {formatRupiah(c.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detailed Transaction Breakdown */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">
            Rincian Transaksi ({report.transactions.length} data)
          </h2>
        </div>

        {report.transactions.length === 0 ? (
          <p className="px-5 py-10 text-center text-xs text-slate-500">
            Tidak ada transaksi pada periode dan jenis laporan ini.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4">Transaksi</th>
                  <th className="py-3 px-4">Kategori</th>
                  <th className="py-3 px-4 hidden md:table-cell">Rekening</th>
                  <th className="py-3 px-4 hidden sm:table-cell">Pencatat</th>
                  <th className="py-3 px-4 text-right">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.transactions.map((tx) => (
                  <tr key={tx.id}>
                    <td className="py-3 px-4 whitespace-nowrap font-mono text-xs text-slate-600">
                      {formatDateShortID(tx.date)}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{tx.title}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {tx.category} · {TX_TYPE_LABELS[tx.type]}
                    </td>
                    <td className="py-3 px-4 hidden md:table-cell text-xs text-slate-600">
                      {accountMap.get(tx.accountId) ?? '-'}
                    </td>
                    <td className="py-3 px-4 hidden sm:table-cell text-xs text-slate-600">
                      {tx.recordedByName} ({ROLE_LABELS[tx.recordedByRole]})
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                      {formatRupiah(tx.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
