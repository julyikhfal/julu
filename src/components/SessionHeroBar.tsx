import { Cloud, Loader2, LogIn, RotateCcw, Save, Trash2 } from 'lucide-react';
import { PhotographerConfig } from '../types/photo';
import { LinkImporterBox } from './LinkImporterBox';

interface SessionHeroBarProps {
  config: PhotographerConfig;
  totalPhotos: number;
  selectedCount: number;
  printCount: number;
  pickCount: number;
  hasSampleOnly: boolean;
  isImporting: boolean;
  importError: string | null;
  importStatus: string | null;
  isAdmin: boolean;
  activeSessionId: string | null;
  isSavingCloud: boolean;
  cloudSyncNotice: string | null;
  onImportLink: (url: string, append: boolean) => Promise<void>;
  onClearAll: () => void;
  onRestoreSample: () => void;
  onEditPhotographer: () => void;
  onSaveToCloud: () => Promise<void>;
  onOpenSessions: () => void;
  onOpenAdminLogin: () => void;
}

export function SessionHeroBar({
  config,
  totalPhotos,
  selectedCount,
  printCount,
  pickCount,
  hasSampleOnly,
  isImporting,
  importError,
  importStatus,
  isAdmin,
  activeSessionId,
  isSavingCloud,
  cloudSyncNotice,
  onImportLink,
  onClearAll,
  onRestoreSample,
  onEditPhotographer,
  onSaveToCloud,
  onOpenSessions,
  onOpenAdminLogin,
}: SessionHeroBarProps) {
  const quotaPct =
    config.maxQuota > 0 ? Math.min(100, Math.round((selectedCount / config.maxQuota) * 100)) : 0;
  const overQuota = config.maxQuota > 0 && selectedCount > config.maxQuota;

  return (
    <section className="border-b border-[#E5E5E2] bg-white">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          {/* Left: Session & Client Summary */}
          <div className="space-y-2.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-[13px] text-[#5C5C58]">
              <span className="font-medium text-[#15803D]">Gratis 100% · Tanpa batas foto</span>
              <span aria-hidden="true">·</span>
              <span>Klien: {config.clientName || 'Belum diisi'}</span>
              <span aria-hidden="true">·</span>
              <span>
                Tukang Foto: {config.photographerName || 'Belum diatur'}
                {config.studioName ? ` (${config.studioName})` : ''}
              </span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onEditPhotographer}
                className="text-[#2563EB] hover:underline font-medium whitespace-nowrap"
              >
                Ubah data sesi &amp; kontak
              </button>
              {isAdmin && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={onOpenSessions}
                    className="inline-flex items-center gap-1 text-[#15803D] hover:underline font-medium whitespace-nowrap"
                  >
                    <Cloud className="w-3.5 h-3.5" />
                    <span>
                      {cloudSyncNotice ||
                        (activeSessionId
                          ? 'Sinkronisasi cloud aktif'
                          : 'Belum disimpan ke cloud')}
                    </span>
                  </button>
                </>
              )}
            </div>

            <h1
              className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-[#141413]"
              style={{ textWrap: 'balance' }}
            >
              {config.sessionTitle || 'Sesi Sortir Foto Klien'}
            </h1>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-[#5C5C58] tabular-nums">
              <span>
                <strong className="font-semibold text-[#141413]">{totalPhotos}</strong> foto dimuat
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="font-semibold text-[#141413]">{selectedCount}</strong> terpilih
                {config.maxQuota > 0 ? ` dari target ${config.maxQuota}` : ''}
              </span>
              <span aria-hidden="true">·</span>
              <span>{printCount} prioritas cetak</span>
              <span aria-hidden="true">·</span>
              <span>{pickCount} pilihan edit</span>
              {overQuota && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-[#B45309]">
                    Melebihi target (+{selectedCount - config.maxQuota} foto)
                  </span>
                </>
              )}
            </div>

            {config.maxQuota > 0 && (
              <div className="pt-1 max-w-md">
                <div className="h-1.5 w-full bg-[#ECECE9] rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-200 ${
                      overQuota ? 'bg-[#D97706]' : 'bg-[#2563EB]'
                    }`}
                    style={{ width: `${quotaPct}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Right: Cloud Save / Admin Login / Clear & Restore */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isAdmin ? (
              totalPhotos > 0 && (
                <button
                  type="button"
                  onClick={onSaveToCloud}
                  disabled={isSavingCloud}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-semibold text-[#141413] bg-white hover:bg-[#F3F3F1] border border-[#D4D4D0] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 disabled:opacity-60"
                >
                  {isSavingCloud ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4 text-[#2563EB]" />
                  )}
                  <span>{activeSessionId ? 'Simpan Perubahan' : 'Simpan Sesi ke Cloud'}</span>
                </button>
              )
            ) : (
              <button
                type="button"
                onClick={onOpenAdminLogin}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-[#141413] bg-white hover:bg-[#F3F3F1] border border-[#D4D4D0] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0"
              >
                <LogIn className="w-4 h-4 text-[#2563EB]" />
                <span>Login Admin</span>
              </button>
            )}

            {totalPhotos > 0 ? (
              <button
                type="button"
                onClick={onClearAll}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-[#5C5C58] hover:text-[#B91C1C] hover:bg-[#FEF2F2] border border-[#E5E5E2] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-4 h-4" />
                <span>{hasSampleOnly ? 'Hapus Foto Contoh' : 'Kosongkan Galeri'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onRestoreSample}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-[#5C5C58] hover:text-[#141413] hover:bg-[#F3F3F1] border border-[#E5E5E2] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Muat Foto Contoh</span>
              </button>
            )}
          </div>
        </div>

        {/* Google Drive & Google Photos Link Importer */}
        <div className="pt-5 border-t border-[#ECECE9]">
          <LinkImporterBox
            hasRealPhotos={totalPhotos > 0 && !hasSampleOnly}
            isLoading={isImporting}
            errorMessage={importError}
            statusMessage={importStatus}
            onImportLink={onImportLink}
            compact
          />
        </div>
      </div>
    </section>
  );
}
