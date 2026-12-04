import React, { useState } from 'react';
import {
  ArrowRight,
  Home,
  KeyRound,
  LogOut,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { useHousehold } from '../contexts/HouseholdContext';
import type { MemberRole } from '../types/finance';
import { PWAInstallButton } from './PWABanners';

export const AuthOnboarding: React.FC = () => {
  const { user, signInWithGoogle, signOut, createHousehold, joinHousehold } = useHousehold();
  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [householdName, setHouseholdName] = useState('Keluarga Harmonis');
  const [inviteCode, setInviteCode] = useState('');
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [role, setRole] = useState<MemberRole>('suami');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleLogin = async () => {
    setErrorMsg('');
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('auth/unauthorized-domain')) {
        setErrorMsg(
          `Domain "${window.location.hostname}" belum terdaftar di Firebase Authentication. Tambahkan domain ini di Firebase Console → Authentication → Settings → Authorized domains.`
        );
      } else {
        setErrorMsg(msg || 'Gagal masuk dengan akun Google.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const nameToUse = displayName.trim() || user?.displayName || (role === 'suami' ? 'Suami' : 'Istri');
      if (mode === 'create') {
        await createHousehold(householdName, nameToUse, role);
      } else {
        await joinHousehold(inviteCode, nameToUse, role);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghubungkan ruang keluarga.');
    } finally {
      setSubmitting(false);
    }
  };

  // Step 1: Login screen (Not authenticated)
  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <img src="/icon.svg" alt="Ikon Keuangan Rumah Tangga" className="w-9 h-9 rounded-xl" />
            <span className="text-lg font-bold tracking-tight text-slate-900">
              Keuangan Rumah Tangga
            </span>
          </div>
          <PWAInstallButton compact />
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-10 lg:py-16 grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <p className="text-xs font-semibold tracking-wider text-emerald-700 uppercase">
              Database Bersama · Sinkronisasi Realtime · PWA
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 leading-[1.15] text-balance">
              Kelola keuangan keluarga bersama Suami dan Istri dalam satu ruang yang transparan.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl">
              Catat pemasukan, pengeluaran harian, anggaran bulanan, target tabungan, utang-piutang, hingga bukti struk belanja secara realtime dari perangkat masing-masing.
            </p>

            <div className="grid sm:grid-cols-3 gap-5 pt-4 border-t border-slate-200">
              <div className="space-y-1.5">
                <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                  <Users className="w-5 h-5" />
                </div>
                <p className="text-sm font-semibold text-slate-900">Satu Database Keluarga</p>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Suami dan Istri login dengan akun sendiri, semua data langsung tersinkron.
                </p>
              </div>
              <div className="space-y-1.5">
                <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                  <Wallet className="w-5 h-5" />
                </div>
                <p className="text-sm font-semibold text-slate-900">Saldo & Laporan Akurat</p>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Transfer dan tabungan tidak dihitung ganda. Unduh laporan PDF & Excel.
                </p>
              </div>
              <div className="space-y-1.5">
                <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <p className="text-sm font-semibold text-slate-900">Privat & Permanen</p>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Tersimpan di Cloud Firestore dan dilindungi aturan akses khusus pasangan.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs">
              <h2 className="text-xl font-bold text-slate-900">Masuk ke Ruang Keluarga</h2>
              <p className="mt-1.5 text-sm text-slate-500">
                Gunakan akun Google pribadi Suami atau Istri untuk memulai pencatatan keuangan bersama.
              </p>

              {errorMsg && (
                <div className="mt-4 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
                  {errorMsg}
                </div>
              )}

              <button
                type="button"
                onClick={handleLogin}
                disabled={submitting}
                className="mt-6 w-full min-h-[48px] inline-flex items-center justify-center gap-3 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 transition-colors cursor-pointer"
              >
                <svg className="w-5 h-5 bg-white rounded-full p-0.5" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/>
                  <path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"/>
                  <path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"/>
                  <path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/>
                </svg>
                <span>{submitting ? 'Menghubungkan...' : 'Masuk dengan Akun Google'}</span>
              </button>

              <div className="mt-6 pt-5 border-t border-slate-100 space-y-2 text-xs text-slate-500">
                <p>1. Anggota pertama membuat Ruang Keluarga dan mendapatkan Kode Undangan.</p>
                <p>2. Pasangan masuk dengan akun Google miliknya lalu memasukkan Kode Undangan.</p>
                <p>3. Keduanya langsung melihat dan mengelola database keuangan yang sama.</p>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // Step 2: Authenticated, needs to Create or Join a Household
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs">
        <div className="flex items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div className="flex items-center gap-3 min-w-0">
            <img src="/icon.svg" alt="Logo" className="w-10 h-10 rounded-xl shrink-0" />
            <div className="min-w-0">
              <h1 className="text-lg font-bold text-slate-900 truncate">Hubungkan Ruang Keluarga</h1>
              <p className="text-xs text-slate-500 truncate">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={signOut}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
          >
            <LogOut className="w-4 h-4" />
            Keluar
          </button>
        </div>

        {/* Mode selector */}
        <div className="mt-5 grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => {
              setMode('create');
              setErrorMsg('');
            }}
            className={`min-h-[42px] inline-flex items-center justify-center gap-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
              mode === 'create'
                ? 'bg-white text-emerald-800 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Home className="w-4 h-4" />
            Buat Ruang Baru
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('join');
              setErrorMsg('');
            }}
            className={`min-h-[42px] inline-flex items-center justify-center gap-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
              mode === 'join'
                ? 'bg-white text-emerald-800 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <KeyRound className="w-4 h-4" />
            Gabung Pasangan
          </button>
        </div>

        <form onSubmit={handleSetupSubmit} className="mt-6 space-y-4">
          {mode === 'create' ? (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nama Ruang Keluarga
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={householdName}
                onChange={(e) => setHouseholdName(e.target.value)}
                placeholder="Contoh: Keluarga Budi & Sari"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Kode Undangan dari Pasangan
              </label>
              <input
                type="text"
                required
                maxLength={32}
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                placeholder="Contoh: KRT-8X4M-9P2Q"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono uppercase tracking-wider text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
              />
              <p className="mt-1.5 text-xs text-slate-500">
                Minta Kode Undangan di menu Pengaturan Keluarga pada perangkat pasangan Anda.
              </p>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nama Pencatat (ditampilkan pada setiap transaksi)
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={user.displayName || 'Masukkan nama Anda'}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Peran dalam Keluarga
            </label>
            <div className="grid grid-cols-2 gap-3">
              {(['suami', 'istri'] as MemberRole[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRole(r)}
                  className={`min-h-[46px] rounded-xl border text-sm font-semibold transition-colors ${
                    role === r
                      ? 'border-emerald-700 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {r === 'suami' ? 'Suami' : 'Istri'}
                </button>
              ))}
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 transition-colors cursor-pointer"
          >
            <span>
              {submitting
                ? 'Menyimpan ke Server...'
                : mode === 'create'
                  ? 'Buat Ruang Keuangan Keluarga'
                  : 'Gabung ke Ruang Keluarga'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
