import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Lock,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Unlock,
  Upload,
  Users,
} from 'lucide-react';
import { useHousehold } from '../../contexts/HouseholdContext';
import { exportHouseholdBackupJSON } from '../../lib/exportReports';
import type { MemberRole } from '../../types/finance';
import { LIMITS, ROLE_LABELS } from '../../types/finance';
import { PWAInstallButton } from '../PWABanners';

export const FamilySettingsView: React.FC = () => {
  const {
    user,
    userProfile,
    household,
    members,
    accounts,
    transactions,
    budgets,
    savingsGoals,
    debts,
    updateHouseholdSettings,
    regenerateInviteCode,
    updateMyProfile,
    restoreBackupJSON,
    signOut,
    showToast,
  } = useHousehold();

  const [householdName, setHouseholdName] = useState(household?.name || '');
  const [displayName, setDisplayName] = useState(userProfile?.displayName || '');
  const [role, setRole] = useState<MemberRole>(userProfile?.role || 'suami');
  const [copied, setCopied] = useState(false);
  const [savingHousehold, setSavingHousehold] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [restoreError, setRestoreError] = useState('');

  const handleCopyCode = async () => {
    if (!household?.inviteCode) return;
    try {
      await navigator.clipboard.writeText(household.inviteCode);
      setCopied(true);
      showToast('success', 'Kode undangan berhasil disalin. Bagikan hanya kepada pasangan Anda.');
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      showToast('warning', 'Salin kode secara manual dari kotak kode undangan.');
    }
  };

  const handleRegenerate = async () => {
    setRegenerating(true);
    try {
      await regenerateInviteCode();
    } finally {
      setRegenerating(false);
    }
  };

  const handleSaveHousehold = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!householdName.trim()) return;
    setSavingHousehold(true);
    try {
      await updateHouseholdSettings({ name: householdName });
    } finally {
      setSavingHousehold(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    setSavingProfile(true);
    try {
      await updateMyProfile(displayName, role);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setRestoreError('');
    setRestoring(true);
    try {
      const text = await file.text();
      await restoreBackupJSON(text);
    } catch (err) {
      setRestoreError(
        err instanceof Error ? err.message : 'Gagal memulihkan file cadangan JSON.'
      );
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
          Pengaturan Ruang Keluarga & Akun
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Hubungkan akun Suami dan Istri secara aman ke satu database keluarga dan kelola cadangan data.
        </p>
      </div>

      {/* Connected Members & Invite Pairing */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Anggota Ruang Keluarga</h2>
              <p className="text-xs text-slate-500">
                Maksimal 2 anggota (Suami & Istri) agar privasi keuangan tetap terjaga.
              </p>
            </div>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          {members.map((m) => (
            <div
              key={m.id}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex items-center justify-between gap-3"
            >
              <div>
                <p className="text-sm font-bold text-slate-900">
                  {m.displayName} {m.uid === user?.uid ? '(Anda)' : ''}
                </p>
                <p className="text-xs text-emerald-700 font-medium mt-0.5">
                  Peran: {ROLE_LABELS[m.role]}
                </p>
              </div>
              <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0" />
            </div>
          ))}
          {members.length < 2 && (
            <div className="rounded-xl border border-dashed border-slate-300 p-4 flex flex-col justify-center">
              <p className="text-sm font-semibold text-slate-700">Menunggu Pasangan Bergabung</p>
              <p className="text-xs text-slate-500 mt-0.5">
                Bagikan Kode Undangan di bawah agar pasangan masuk ke database yang sama.
              </p>
            </div>
          )}
        </div>

        {/* Invite Code Box */}
        {household && (
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-700">
                Kode Undangan Keluarga (Privat)
              </label>
              <button
                type="button"
                onClick={() => updateHouseholdSettings({ inviteLocked: !household.inviteLocked })}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-emerald-700"
              >
                {household.inviteLocked ? (
                  <>
                    <Unlock className="w-3.5 h-3.5" /> Buka Kunci Undangan
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5" /> Kunci Undangan
                  </>
                )}
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="flex-1 min-h-[46px] rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 font-mono text-base font-bold tracking-widest text-slate-900 flex items-center justify-between">
                <span>{household.inviteCode}</span>
                <span className="text-[11px] font-sans font-medium tracking-normal text-slate-500">
                  {household.inviteLocked ? 'Terkunci' : members.length >= 2 ? 'Penuh (2/2)' : 'Aktif'}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopyCode}
                className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Tersalin' : 'Salin Kode'}
              </button>
              <button
                type="button"
                disabled={regenerating}
                onClick={handleRegenerate}
                className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <RefreshCw className={`w-4 h-4 ${regenerating ? 'animate-spin' : ''}`} />
                Ganti Kode
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Edit Household Name & Own Profile */}
      <div className="grid md:grid-cols-2 gap-6">
        <form
          onSubmit={handleSaveHousehold}
          className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
        >
          <h2 className="text-base font-bold text-slate-900">Identitas Ruang Keluarga</h2>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nama Keluarga
            </label>
            <input
              type="text"
              required
              maxLength={LIMITS.HOUSEHOLD_NAME_MAX}
              value={householdName}
              onChange={(e) => setHouseholdName(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={savingHousehold}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-700 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            {savingHousehold ? 'Menyimpan...' : 'Simpan Nama Keluarga'}
          </button>
        </form>

        <form
          onSubmit={handleSaveProfile}
          className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
        >
          <h2 className="text-base font-bold text-slate-900">Profil Akun Anda</h2>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nama Pencatat
            </label>
            <input
              type="text"
              required
              maxLength={LIMITS.DISPLAY_NAME_MAX}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Peran</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as MemberRole)}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="suami">Suami</option>
              <option value="istri">Istri</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-700 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            {savingProfile ? 'Menyimpan...' : 'Simpan Profil'}
          </button>
        </form>
      </div>

      {/* PWA Install, Data Backup & Sign Out */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Aplikasi PWA, Cadangan & Sesi</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Masuk sebagai {user?.email}. Data tetap aman di server setelah keluar dan login kembali.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() => {
                if (!household) return;
                exportHouseholdBackupJSON({
                  household,
                  accounts,
                  transactions,
                  budgets,
                  savingsGoals,
                  debts,
                });
                showToast('success', 'Cadangan data keluarga berhasil diunduh.');
              }}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="w-4 h-4" />
              Unduh Backup JSON
            </button>
            <label
              className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer ${
                restoring ? 'opacity-60 pointer-events-none' : ''
              }`}
            >
              <Upload className="w-4 h-4" />
              {restoring ? 'Memulihkan...' : 'Pulihkan Backup JSON'}
              <input
                type="file"
                accept="application/json,.json"
                disabled={restoring}
                onChange={handleRestoreFile}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={signOut}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
            >
              <LogOut className="w-4 h-4" />
              Keluar Akun
            </button>
          </div>
        </div>

        {restoreError && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
            {restoreError}
          </div>
        )}
      </div>
    </div>
  );
};
