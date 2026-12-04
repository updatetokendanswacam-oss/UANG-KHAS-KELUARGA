import React, { Suspense, lazy, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Camera,
  CreditCard,
  History,
  LayoutDashboard,
  Menu,
  PiggyBank,
  Plus,
  Scale,
  Settings,
  Target,
  X,
} from 'lucide-react';
import { AuthOnboarding } from './components/AuthOnboarding';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineSyncBar, PWAInstallButton, PWAUpdateBanner } from './components/PWABanners';
import { TransactionDetailModal } from './components/TransactionDetailModal';
import { TransactionModal } from './components/TransactionModal';
import { HouseholdProvider, useHousehold } from './contexts/HouseholdContext';

const AccountsView = lazy(() =>
  import('./components/views/AccountsView').then((m) => ({ default: m.AccountsView }))
);
const BudgetsView = lazy(() =>
  import('./components/views/BudgetsView').then((m) => ({ default: m.BudgetsView }))
);
const DashboardView = lazy(() =>
  import('./components/views/DashboardView').then((m) => ({ default: m.DashboardView }))
);
const DebtsView = lazy(() =>
  import('./components/views/DebtsView').then((m) => ({ default: m.DebtsView }))
);
const FamilySettingsView = lazy(() =>
  import('./components/views/FamilySettingsView').then((m) => ({ default: m.FamilySettingsView }))
);
const ReceiptsView = lazy(() =>
  import('./components/views/ReceiptsView').then((m) => ({ default: m.ReceiptsView }))
);
const ReportsView = lazy(() =>
  import('./components/views/ReportsView').then((m) => ({ default: m.ReportsView }))
);
const SavingsView = lazy(() =>
  import('./components/views/SavingsView').then((m) => ({ default: m.SavingsView }))
);
const TransactionsListView = lazy(() =>
  import('./components/views/TransactionsListView').then((m) => ({
    default: m.TransactionsListView,
  }))
);
import type { NavTab, Transaction } from './types/finance';
import { ROLE_LABELS } from './types/finance';

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'pemasukan', label: 'Pemasukan', icon: ArrowDownLeft },
  { id: 'pengeluaran', label: 'Pengeluaran', icon: ArrowUpRight },
  { id: 'anggaran', label: 'Anggaran Bulanan', icon: Target },
  { id: 'tabungan', label: 'Tabungan Keluarga', icon: PiggyBank },
  { id: 'utang_piutang', label: 'Utang & Piutang', icon: Scale },
  { id: 'rekening', label: 'Rekening & Kas', icon: CreditCard },
  { id: 'riwayat', label: 'Riwayat Transaksi', icon: History },
  { id: 'laporan', label: 'Laporan Keuangan', icon: BarChart3 },
  { id: 'bukti', label: 'Bukti Transaksi', icon: Camera },
  { id: 'pengaturan', label: 'Pengaturan Keluarga', icon: Settings },
];

const AppShell: React.FC = () => {
  const {
    user,
    authLoading,
    userProfile,
    household,
    offlineQueue,
    isSyncingQueue,
    syncOfflineQueue,
    toast,
    clearToast,
  } = useHousehold();

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txModalMode, setTxModalMode] = useState<'income' | 'expense' | 'transfer'>('expense');
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [detailTx, setDetailTx] = useState<Transaction | null>(null);

  const openNewTx = (mode: 'income' | 'expense' | 'transfer' = 'expense') => {
    setEditingTx(null);
    setTxModalMode(mode);
    setTxModalOpen(true);
  };

  const openEditTx = (tx: Transaction) => {
    setEditingTx(tx);
    setTxModalOpen(true);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3 p-6">
        <img src="/icon.svg" alt="Logo" className="w-12 h-12 rounded-2xl" />
        <p className="text-sm font-semibold text-slate-700">Memuat Keuangan Rumah Tangga...</p>
      </div>
    );
  }

  if (!user || !userProfile?.householdId) {
    return <AuthOnboarding />;
  }

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];

  const handleSelectNav = (tab: NavTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Desktop Sidebar (256px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2.5">
          <img src="/icon.svg" alt="Ikon aplikasi" className="w-9 h-9 rounded-xl shrink-0" />
          <div className="min-w-0">
            <p className="text-sm font-bold tracking-tight text-slate-900 truncate">
              Keuangan Rumah Tangga
            </p>
            <p className="text-xs text-slate-500 truncate">{household?.name || 'Ruang Keluarga'}</p>
          </div>
        </div>

        <div className="px-4 pt-4 pb-2">
          <button
            type="button"
            onClick={() => openNewTx('expense')}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Catat Transaksi
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-0.5" aria-label="Menu utama">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                className={`w-full min-h-[40px] flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-emerald-50 text-emerald-800 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-emerald-700' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100 space-y-3">
          <PWAInstallButton compact fullWidth />
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <p className="font-semibold text-slate-900 truncate">{userProfile.displayName}</p>
              <p className="text-slate-500">{ROLE_LABELS[userProfile.role]}</p>
            </div>
            <button
              type="button"
              onClick={() => handleSelectNav('pengaturan')}
              className="text-emerald-700 font-semibold hover:underline shrink-0"
            >
              Akun
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Compact Sticky Top Bar (Mobile: 52px; Desktop: contextual bar) */}
        <header className="sticky top-0 z-20 h-[54px] bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden min-h-[40px] min-w-[40px] -ml-1 flex items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm sm:text-base font-bold text-slate-900 truncate">
              {activeNavMeta.label}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:block lg:hidden">
              <PWAInstallButton compact />
            </div>
            <button
              type="button"
              onClick={() => openNewTx('expense')}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Transaksi</span>
            </button>
          </div>
        </header>

        {/* Real Connectivity / Pending Queue Bar (only rendered when offline or syncing) */}
        <OfflineSyncBar
          pendingCount={offlineQueue.length}
          isSyncing={isSyncingQueue}
          onManualSync={syncOfflineQueue}
        />

        {/* Page Viewport */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 pb-24 lg:pb-10">
          <Suspense
            fallback={
              <div className="py-16 text-center text-sm text-slate-500">Memuat tampilan...</div>
            }
          >
            {activeTab === 'dashboard' && (
              <DashboardView
                onOpenNewTx={openNewTx}
                onSelectTx={setDetailTx}
                onNavigate={handleSelectNav}
              />
            )}
            {activeTab === 'pemasukan' && (
              <TransactionsListView
                mode="income"
                onOpenNew={openNewTx}
                onEdit={openEditTx}
                onSelectDetail={setDetailTx}
              />
            )}
            {activeTab === 'pengeluaran' && (
              <TransactionsListView
                mode="expense"
                onOpenNew={openNewTx}
                onEdit={openEditTx}
                onSelectDetail={setDetailTx}
              />
            )}
            {activeTab === 'anggaran' && <BudgetsView />}
            {activeTab === 'tabungan' && <SavingsView />}
            {activeTab === 'utang_piutang' && <DebtsView />}
            {activeTab === 'rekening' && (
              <AccountsView
                onOpenTransfer={() => openNewTx('transfer')}
                onSelectTx={setDetailTx}
              />
            )}
            {activeTab === 'riwayat' && (
              <TransactionsListView
                mode="all"
                onOpenNew={openNewTx}
                onEdit={openEditTx}
                onSelectDetail={setDetailTx}
              />
            )}
            {activeTab === 'laporan' && <ReportsView />}
            {activeTab === 'bukti' && <ReceiptsView />}
            {activeTab === 'pengaturan' && <FamilySettingsView />}
          </Suspense>
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (56px height, obeying 15% sticky cap) */}
      <nav
        aria-label="Navigasi cepat mobile"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="grid grid-cols-5 h-14 items-center">
          {(
            [
              { id: 'dashboard', label: 'Beranda', icon: LayoutDashboard },
              { id: 'pemasukan', label: 'Masuk', icon: ArrowDownLeft },
              { id: 'pengeluaran', label: 'Keluar', icon: ArrowUpRight },
              { id: 'laporan', label: 'Laporan', icon: BarChart3 },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 ${
                  active ? 'text-emerald-700 font-semibold' : 'text-slate-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] leading-none">{item.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-slate-500"
          >
            <Menu className="w-5 h-5" />
            <span className="text-[10px] leading-none">Menu</span>
          </button>
        </div>
      </nav>

      {/* Mobile Full Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
          />
          <div className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <img src="/icon.svg" alt="Logo" className="w-8 h-8 rounded-lg" />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">Keuangan Rumah Tangga</p>
                  <p className="text-xs text-slate-500 truncate">{household?.name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup menu"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectNav(item.id)}
                    className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                      active
                        ? 'bg-emerald-50 text-emerald-800 font-semibold'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${active ? 'text-emerald-700' : 'text-slate-400'}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="p-4 border-t border-slate-100 space-y-3">
              <PWAInstallButton compact fullWidth />
              <p className="text-xs text-slate-500">
                {userProfile.displayName} · {ROLE_LABELS[userProfile.role]}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      <TransactionModal
        isOpen={txModalOpen}
        initialMode={txModalMode}
        editingTx={editingTx}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
        }}
      />

      <TransactionDetailModal
        transaction={detailTx}
        onClose={() => setDetailTx(null)}
        onEdit={(tx) => {
          setDetailTx(null);
          openEditTx(tx);
        }}
      />

      {/* Server-Confirmed Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed top-16 right-4 left-4 sm:left-auto sm:max-w-sm z-50 rounded-xl border px-4 py-3 shadow-lg flex items-center justify-between gap-3 text-xs sm:text-sm font-medium ${
            toast.type === 'success'
              ? 'bg-emerald-900 border-emerald-800 text-white'
              : toast.type === 'warning'
                ? 'bg-amber-50 border-amber-300 text-amber-950'
                : 'bg-red-600 border-red-700 text-white'
          }`}
        >
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={clearToast}
            aria-label="Tutup notifikasi"
            className="p-1 rounded-lg hover:bg-black/10 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <HouseholdProvider>
        <AppShell />
      </HouseholdProvider>
      <PWAUpdateBanner />
    </ErrorBoundary>
  );
}
