import type {
  Account,
  Budget,
  DebtRecord,
  Household,
  SavingsGoal,
  Transaction,
} from '../types/finance';
import {
  ACCOUNT_TYPE_LABELS,
  ROLE_LABELS,
  SAVINGS_CATEGORY_LABELS,
  TX_TYPE_LABELS,
} from '../types/finance';
import type {
  AccountBalanceSummary,
  FinancialReportResult,
  SavingsGoalProgress,
} from './financeCalculations';
import { formatDateShortID, formatRupiah, getTodayISO } from './format';

export async function exportReportToPDF(
  householdName: string,
  report: FinancialReportResult,
  accountBalances: AccountBalanceSummary[],
  savingsProgress: SavingsGoalProgress[],
  debts: DebtRecord[]
) {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const accountMap = new Map(accountBalances.map((a) => [a.account.id, a.account.name]));

  // Header
  doc.setFillColor(21, 128, 61);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text('KEUANGAN RUMAH TANGGA', 14, 12);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`${householdName}  |  ${report.periodLabel}`, 14, 19);
  doc.text(`Dicetak: ${formatDateShortID(getTodayISO())}`, 14, 24);

  // Summary Table
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Ringkasan Keuangan', 14, 37);

  autoTable(doc, {
    startY: 40,
    head: [['Indikator', 'Nominal']],
    body: [
      ['Saldo Awal Periode', formatRupiah(report.openingBalance)],
      ['Total Pemasukan', formatRupiah(report.totalIncome)],
      ['Total Pengeluaran', formatRupiah(report.totalExpense)],
      ['Mutasi Tabungan Bersih', formatRupiah(report.totalSavingsNet)],
      ['Total Transfer Antar Rekening', formatRupiah(report.totalTransfer)],
      ['Saldo Akhir Periode', formatRupiah(report.closingBalance)],
    ],
    theme: 'grid',
    headStyles: { fillColor: [21, 128, 61], textColor: 255, fontSize: 9 },
    styles: { fontSize: 9, cellPadding: 2.5 },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
  });

  let nextY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 95;

  if (report.preset === 'saldo_rekening') {
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('Saldo Seluruh Rekening & Kas', 14, nextY + 10);
    autoTable(doc, {
      startY: nextY + 13,
      head: [['Nama Rekening', 'Jenis', 'Saldo Awal', 'Masuk', 'Keluar', 'Saldo Akhir']],
      body: accountBalances.map((a) => [
        a.account.name,
        ACCOUNT_TYPE_LABELS[a.account.type],
        formatRupiah(a.account.initialBalance),
        formatRupiah(a.totalIn),
        formatRupiah(a.totalOut),
        formatRupiah(a.currentBalance),
      ]),
      theme: 'striped',
      headStyles: { fillColor: [30, 41, 59], fontSize: 8 },
      styles: { fontSize: 8 },
    });
  } else if (report.preset === 'tabungan') {
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('Rincian Target Tabungan Keluarga', 14, nextY + 10);
    autoTable(doc, {
      startY: nextY + 13,
      head: [['Target Tabungan', 'Kategori', 'Terkumpul', 'Target', 'Progres']],
      body: savingsProgress.map((s) => [
        s.goal.name,
        SAVINGS_CATEGORY_LABELS[s.goal.category],
        formatRupiah(s.collectedAmount),
        formatRupiah(s.goal.targetAmount),
        `${s.percentage}%`,
      ]),
      theme: 'striped',
      headStyles: { fillColor: [30, 41, 59], fontSize: 8 },
      styles: { fontSize: 8 },
    });
  } else if (report.preset === 'utang_piutang') {
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('Rincian Utang & Piutang', 14, nextY + 10);
    autoTable(doc, {
      startY: nextY + 13,
      head: [['Pihak', 'Jenis', 'Nominal Awal', 'Terbayar', 'Sisa', 'Jatuh Tempo', 'Status']],
      body: debts.map((d) => [
        d.partyName,
        d.kind === 'utang' ? 'Utang' : 'Piutang',
        formatRupiah(d.initialAmount),
        formatRupiah(d.paidAmount),
        formatRupiah(Math.max(0, d.initialAmount - d.paidAmount)),
        formatDateShortID(d.dueDate),
        d.status === 'lunas' ? 'Lunas' : 'Belum Lunas',
      ]),
      theme: 'striped',
      headStyles: { fillColor: [30, 41, 59], fontSize: 8 },
      styles: { fontSize: 8 },
    });
  } else if (report.preset === 'per_kategori') {
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('Ringkasan Per Kategori', 14, nextY + 10);
    autoTable(doc, {
      startY: nextY + 13,
      head: [['Kategori', 'Jenis', 'Jumlah Transaksi', 'Total Nominal']],
      body: report.categoryBreakdown.map((c) => [
        c.category,
        TX_TYPE_LABELS[c.type as keyof typeof TX_TYPE_LABELS] ?? c.type,
        String(c.count),
        formatRupiah(c.total),
      ]),
      theme: 'striped',
      headStyles: { fillColor: [30, 41, 59], fontSize: 8 },
      styles: { fontSize: 8 },
      columnStyles: { 3: { halign: 'right' } },
    });
  }

  nextY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? nextY + 20;
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text(`Rincian Transaksi (${report.transactions.length} data)`, 14, nextY + 10);

  autoTable(doc, {
    startY: nextY + 13,
    head: [['Tanggal', 'Transaksi', 'Kategori', 'Jenis', 'Rekening', 'Pencatat', 'Nominal']],
    body: report.transactions.map((tx) => [
      formatDateShortID(tx.date),
      tx.title,
      tx.category,
      TX_TYPE_LABELS[tx.type],
      accountMap.get(tx.accountId) ?? '-',
      `${tx.recordedByName} (${ROLE_LABELS[tx.recordedByRole]})`,
      formatRupiah(tx.amount),
    ]),
    theme: 'striped',
    headStyles: { fillColor: [21, 128, 61], fontSize: 7.5 },
    styles: { fontSize: 7.5, cellPadding: 2 },
    columnStyles: { 6: { halign: 'right', fontStyle: 'bold' } },
  });

  const safeName = report.preset.replace(/[^a-z0-9_]/gi, '_');
  doc.save(`Laporan_${safeName}_${getTodayISO()}.pdf`);
}

export async function exportReportToExcel(
  householdName: string,
  report: FinancialReportResult,
  accountBalances: AccountBalanceSummary[],
  savingsProgress: SavingsGoalProgress[],
  debts: DebtRecord[]
) {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  const accountMap = new Map(accountBalances.map((a) => [a.account.id, a.account.name]));

  // Sheet 1: Ringkasan
  const summaryRows = [
    ['KEUANGAN RUMAH TANGGA', householdName],
    ['Laporan', report.periodLabel],
    ['Rentang Tanggal', `${report.startDate} s/d ${report.endDate}`],
    ['Dicetak Pada', getTodayISO()],
    [],
    ['Indikator', 'Nominal (Rp)'],
    ['Saldo Awal Periode', report.openingBalance],
    ['Total Pemasukan', report.totalIncome],
    ['Total Pengeluaran', report.totalExpense],
    ['Mutasi Tabungan Bersih', report.totalSavingsNet],
    ['Total Transfer Antar Rekening', report.totalTransfer],
    ['Saldo Akhir Periode', report.closingBalance],
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan');

  // Sheet 2: Transaksi
  const txRows = report.transactions.map((tx) => ({
    Tanggal: tx.date,
    'Nama Transaksi': tx.title,
    Jenis: TX_TYPE_LABELS[tx.type],
    Kategori: tx.category,
    Kelompok: tx.categoryGroup,
    Nominal: tx.amount,
    Rekening: accountMap.get(tx.accountId) ?? '-',
    'Rekening Tujuan': tx.toAccountId ? accountMap.get(tx.toAccountId) ?? '-' : '-',
    'Metode / Sumber': tx.paymentMethod || tx.source || '-',
    Pencatat: tx.recordedByName,
    Peran: ROLE_LABELS[tx.recordedByRole],
    Keterangan: tx.notes,
  }));
  const wsTx = XLSX.utils.json_to_sheet(txRows.length ? txRows : [{ Info: 'Tidak ada transaksi pada periode ini' }]);
  XLSX.utils.book_append_sheet(wb, wsTx, 'Rincian Transaksi');

  // Sheet 3: Rekening & Kas
  const accRows = accountBalances.map((a) => ({
    'Nama Rekening': a.account.name,
    Jenis: ACCOUNT_TYPE_LABELS[a.account.type],
    'Saldo Awal': a.account.initialBalance,
    'Total Masuk': a.totalIn,
    'Total Keluar': a.totalOut,
    'Saldo Akhir': a.currentBalance,
    'Nomor Rekening': a.account.accountNumber,
  }));
  const wsAcc = XLSX.utils.json_to_sheet(accRows.length ? accRows : [{ Info: 'Belum ada rekening' }]);
  XLSX.utils.book_append_sheet(wb, wsAcc, 'Saldo Rekening');

  // Sheet 4: Tabungan
  const savRows = savingsProgress.map((s) => ({
    'Nama Tabungan': s.goal.name,
    Kategori: SAVINGS_CATEGORY_LABELS[s.goal.category],
    'Target Nominal': s.goal.targetAmount,
    'Saldo Terkumpul': s.collectedAmount,
    'Sisa Target': s.remainingAmount,
    'Persentase (%)': s.percentage,
    'Tanggal Mulai': s.goal.startDate,
    'Target Tanggal': s.goal.targetDate,
  }));
  const wsSav = XLSX.utils.json_to_sheet(savRows.length ? savRows : [{ Info: 'Belum ada target tabungan' }]);
  XLSX.utils.book_append_sheet(wb, wsSav, 'Tabungan');

  // Sheet 5: Utang & Piutang
  const debtRows = debts.map((d) => ({
    Pihak: d.partyName,
    Jenis: d.kind === 'utang' ? 'Utang' : 'Piutang',
    'Nominal Awal': d.initialAmount,
    'Jumlah Terbayar': d.paidAmount,
    'Sisa Kewajiban': Math.max(0, d.initialAmount - d.paidAmount),
    'Tanggal Transaksi': d.date,
    'Jatuh Tempo': d.dueDate,
    Status: d.status === 'lunas' ? 'Lunas' : 'Belum Lunas',
    Keterangan: d.notes,
  }));
  const wsDebt = XLSX.utils.json_to_sheet(debtRows.length ? debtRows : [{ Info: 'Belum ada data utang/piutang' }]);
  XLSX.utils.book_append_sheet(wb, wsDebt, 'Utang & Piutang');

  const safeName = report.preset.replace(/[^a-z0-9_]/gi, '_');
  XLSX.writeFile(wb, `Laporan_${safeName}_${getTodayISO()}.xlsx`);
}

export function exportHouseholdBackupJSON(data: {
  household: Household;
  accounts: Account[];
  transactions: Transaction[];
  budgets: Budget[];
  savingsGoals: SavingsGoal[];
  debts: DebtRecord[];
}) {
  const payload = {
    exportedAt: new Date().toISOString(),
    app: 'Keuangan Rumah Tangga',
    householdName: data.household.name,
    accounts: data.accounts,
    transactions: data.transactions,
    budgets: data.budgets,
    savingsGoals: data.savingsGoals,
    debts: data.debts,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Backup_Keuangan_Keluarga_${getTodayISO()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
