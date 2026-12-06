import { useState } from 'react';
import { Link2, Loader2 } from 'lucide-react';
import { isSupportedGoogleLink } from '../utils/formatters';

interface LinkImporterBoxProps {
  hasRealPhotos: boolean;
  isLoading: boolean;
  errorMessage: string | null;
  statusMessage: string | null;
  onImportLink: (url: string, append: boolean) => Promise<void>;
  compact?: boolean;
}

export function LinkImporterBox({
  hasRealPhotos,
  isLoading,
  errorMessage,
  statusMessage,
  onImportLink,
  compact = false,
}: LinkImporterBoxProps) {
  const [urlInput, setUrlInput] = useState('');
  const [appendMode, setAppendMode] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const detectedSource = urlInput.trim() ? isSupportedGoogleLink(urlInput) : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setLocalError('Tempel link Google Drive atau Google Foto terlebih dahulu.');
      return;
    }

    const kind = isSupportedGoogleLink(trimmed);
    if (!kind) {
      setLocalError(
        'Hanya link Google Drive (drive.google.com) dan Google Foto (photos.app.goo.gl / photos.google.com) yang diterima.'
      );
      return;
    }

    setLocalError(null);
    await onImportLink(trimmed, hasRealPhotos ? appendMode : false);
  };

  const activeError = localError || errorMessage;

  return (
    <form onSubmit={handleSubmit} className={compact ? 'space-y-2.5' : 'space-y-3'}>
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <div className="relative flex-1">
          <Link2 className="w-4 h-4 text-[#73736E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="url"
            value={urlInput}
            onChange={(e) => {
              setUrlInput(e.target.value);
              if (localError) setLocalError(null);
            }}
            disabled={isLoading}
            placeholder="Tempel link Google Drive (folder/file) atau Google Foto (album bersama)..."
            aria-label="Link Google Drive atau Google Foto"
            className="w-full pl-10 pr-28 py-2.5 text-sm bg-white border border-[#D4D4D0] rounded-lg text-[#141413] placeholder:text-[#8A8A84] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 disabled:opacity-60"
          />
          {detectedSource && (
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-[#2563EB] pointer-events-none">
              {detectedSource === 'google-drive' ? 'Google Drive' : 'Google Foto'}
            </span>
          )}
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#141413] hover:bg-[#2A2A28] disabled:opacity-60 rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Memuat Foto...</span>
            </>
          ) : (
            <span>Muat Foto dari Link</span>
          )}
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C5C58]">
        <span>
          Sumber yang didukung: Link folder/file Google Drive (akses publik) dan Link album bersama
          Google Foto.
        </span>

        {hasRealPhotos && (
          <label className="inline-flex items-center gap-2 text-[#141413] cursor-pointer whitespace-nowrap">
            <input
              type="checkbox"
              checked={appendMode}
              onChange={(e) => setAppendMode(e.target.checked)}
              className="rounded border-[#D4D4D0] text-[#2563EB]"
            />
            <span>Tambahkan ke daftar foto saat ini</span>
          </label>
        )}
      </div>

      {activeError && (
        <p role="alert" className="text-xs font-medium text-[#B91C1C]">
          {activeError}
        </p>
      )}

      {!activeError && statusMessage && (
        <p role="status" className="text-xs font-medium text-[#15803D]">
          {statusMessage}
        </p>
      )}
    </form>
  );
}
