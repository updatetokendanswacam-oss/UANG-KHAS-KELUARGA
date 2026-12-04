import React, { useState } from 'react';
import { Download, RefreshCw, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall, usePWAUpdate } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  fullWidth?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false, fullWidth = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 transition-colors font-medium whitespace-nowrap shrink-0 ${
          compact ? 'px-3 py-2 text-xs min-h-[40px]' : 'px-3.5 py-2.5 text-sm min-h-[44px]'
        } ${fullWidth ? 'w-full' : ''}`}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Install Aplikasi</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    Pasang Keuangan Rumah Tangga
                  </h3>
                  <p className="text-xs text-slate-500">Buka langsung dari layar utama seperti aplikasi native</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Tutup panduan"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <div className="mt-4 space-y-3 text-sm text-slate-600">
                <p className="font-medium text-slate-800">Langkah di iPhone / iPad (Safari):</p>
                <ol className="list-decimal list-inside space-y-2 leading-relaxed">
                  <li>
                    Ketuk tombol <strong className="text-slate-900 inline-flex items-center gap-1"><Share className="w-3.5 h-3.5 inline" /> Bagikan (Share)</strong> di bar bawah Safari.
                  </li>
                  <li>
                    Gulir ke bawah lalu pilih <strong className="text-slate-900">Tambahkan ke Layar Utama (Add to Home Screen)</strong>.
                  </li>
                  <li>
                    Ketuk <strong className="text-slate-900">Tambah</strong> agar ikon aplikasi muncul di layar utama HP Anda.
                  </li>
                </ol>
              </div>
            ) : (
              <div className="mt-4 space-y-3 text-sm text-slate-600">
                <p className="font-medium text-slate-800">Langkah di Android (Chrome) atau Komputer:</p>
                <ol className="list-decimal list-inside space-y-2 leading-relaxed">
                  <li>
                    Buka menu browser (ikon titik tiga di pojok kanan atas) atau ikon install di bilah alamat.
                  </li>
                  <li>
                    Pilih <strong className="text-slate-900">Install Aplikasi</strong> atau <strong className="text-slate-900">Tambahkan ke Layar Utama</strong>.
                  </li>
                  <li>
                    Aplikasi akan terbuka penuh (standalone) dan tersinkronisasi dengan database keluarga.
                  </li>
                </ol>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full min-h-[44px] rounded-xl bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 transition-colors"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
};

interface OfflineSyncBarProps {
  pendingCount: number;
  isSyncing: boolean;
  onManualSync: () => void;
}

export const OfflineSyncBar: React.FC<OfflineSyncBarProps> = ({
  pendingCount,
  isSyncing,
  onManualSync,
}) => {
  const isOnline = useOnlineStatus();

  if (isOnline && pendingCount === 0) return null;

  return (
    <div
      role="status"
      className={`border-b px-4 py-2.5 text-xs sm:text-sm flex flex-wrap items-center justify-between gap-2 ${
        !isOnline
          ? 'bg-amber-50 border-amber-200 text-amber-900'
          : 'bg-emerald-50 border-emerald-200 text-emerald-900'
      }`}
    >
      <div className="flex items-center gap-2">
        {!isOnline ? (
          <WifiOff className="w-4 h-4 text-amber-700 shrink-0" />
        ) : (
          <RefreshCw className={`w-4 h-4 text-emerald-700 shrink-0 ${isSyncing ? 'animate-spin' : ''}`} />
        )}
        <span>
          {!isOnline
            ? pendingCount > 0
              ? `Mode Offline — ${pendingCount} transaksi menunggu antrean lokal (belum tersimpan di server).`
              : 'Koneksi internet terputus — tampilan dasar aktif. Transaksi baru akan masuk antrean hingga server mengonfirmasi.'
            : isSyncing
              ? `Menyinkronkan ${pendingCount} transaksi tertunda ke server keluarga...`
              : `${pendingCount} transaksi lokal siap disinkronkan ke server.`}
        </span>
      </div>

      {isOnline && pendingCount > 0 && !isSyncing && (
        <button
          type="button"
          onClick={onManualSync}
          className="px-3 py-1 rounded-lg bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800 whitespace-nowrap"
        >
          Sinkronkan Sekarang
        </button>
      )}
    </div>
  );
};

export const PWAUpdateBanner: React.FC = () => {
  const { needRefresh, applyUpdate, dismissUpdate } = usePWAUpdate();

  if (!needRefresh) return null;

  return (
    <div className="fixed bottom-20 lg:bottom-5 right-4 left-4 lg:left-auto lg:w-96 z-50 rounded-2xl bg-slate-900 text-white p-4 shadow-xl border border-slate-700 flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm font-semibold">Pembaruan Aplikasi Tersedia</p>
        <p className="text-xs text-slate-300 mt-0.5">
          Versi terbaru siap diterapkan dengan aman tanpa menghapus data transaksi.
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={dismissUpdate}
          className="px-2.5 py-1.5 text-xs text-slate-300 hover:text-white"
        >
          Nanti
        </button>
        <button
          type="button"
          onClick={applyUpdate}
          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white whitespace-nowrap"
        >
          Perbarui
        </button>
      </div>
    </div>
  );
};
