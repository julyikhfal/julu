import { useEffect } from 'react';
import { Check, ChevronLeft, ChevronRight, ExternalLink, RotateCcw, Star, X } from 'lucide-react';
import { CullStatus, PhotoItem } from '../types/photo';
import { getPhotoMetaLabel, getStatusLabel } from '../utils/formatters';

interface LightboxModalProps {
  photos: PhotoItem[];
  currentId: string | null;
  onClose: () => void;
  onSelectPhoto: (id: string) => void;
  onStatusChange: (id: string, status: CullStatus) => void;
  onNoteChange: (id: string, note: string) => void;
}

export function LightboxModal({
  photos,
  currentId,
  onClose,
  onSelectPhoto,
  onStatusChange,
  onNoteChange,
}: LightboxModalProps) {
  const currentIndex = photos.findIndex((p) => p.id === currentId);
  const currentPhoto = currentIndex >= 0 ? photos[currentIndex] : null;

  useEffect(() => {
    if (!currentPhoto) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;

      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      if (isTyping) return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (currentIndex < photos.length - 1) {
          onSelectPhoto(photos[currentIndex + 1].id);
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (currentIndex > 0) {
          onSelectPhoto(photos[currentIndex - 1].id);
        }
      } else if (e.key.toLowerCase() === 'p' || e.key === '1') {
        e.preventDefault();
        onStatusChange(currentPhoto.id, currentPhoto.status === 'pick' ? 'unreviewed' : 'pick');
      } else if (e.key.toLowerCase() === 'f' || e.key === '2') {
        e.preventDefault();
        onStatusChange(currentPhoto.id, currentPhoto.status === 'print' ? 'unreviewed' : 'print');
      } else if (e.key.toLowerCase() === 'x' || e.key === '3') {
        e.preventDefault();
        onStatusChange(currentPhoto.id, currentPhoto.status === 'skip' ? 'unreviewed' : 'skip');
      } else if (e.key === '0' || e.key.toLowerCase() === 'u') {
        e.preventDefault();
        onStatusChange(currentPhoto.id, 'unreviewed');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentPhoto, currentIndex, photos, onClose, onSelectPhoto, onStatusChange]);

  if (!currentPhoto) return null;

  const toggleStatus = (target: CullStatus) => {
    onStatusChange(currentPhoto.id, currentPhoto.status === target ? 'unreviewed' : target);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Pratinjau foto ${currentPhoto.filename}`}
      className="fixed inset-0 z-50 bg-[#050505] text-white flex flex-col"
    >
      {/* Top Lightbox Header */}
      <div className="flex items-center justify-between gap-4 px-4 sm:px-6 h-14 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-mono text-sm font-medium text-white truncate">
            {currentPhoto.filename}
          </span>
          <span aria-hidden="true" className="text-white/40">
            ·
          </span>
          <span className="text-xs text-white/70 tabular-nums whitespace-nowrap">
            {currentIndex + 1} / {photos.length}
          </span>
          <span aria-hidden="true" className="hidden sm:inline text-white/40">
            ·
          </span>
          <span className="hidden sm:inline text-xs text-white/70 tabular-nums whitespace-nowrap">
            {getPhotoMetaLabel(currentPhoto)}
          </span>
          <span aria-hidden="true" className="hidden sm:inline text-white/40">
            ·
          </span>
          <span
            className={`hidden sm:inline text-xs font-medium whitespace-nowrap ${
              currentPhoto.status === 'print'
                ? 'text-amber-400'
                : currentPhoto.status === 'pick'
                ? 'text-blue-400'
                : 'text-white/70'
            }`}
          >
            {getStatusLabel(currentPhoto.status)}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {currentPhoto.sourceUrl && (
            <a
              href={currentPhoto.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white/80 hover:text-white bg-white/10 hover:bg-white/20 rounded-lg transition-colors whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Lihat Sumber</span>
            </a>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white/85 hover:text-white bg-white/10 hover:bg-white/20 rounded-lg transition-colors whitespace-nowrap"
          >
            <span>Tutup</span>
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Photo Viewport */}
      <div className="relative flex-1 min-h-0 flex items-center justify-center p-4 sm:p-8 select-none">
        {currentIndex > 0 && (
          <button
            type="button"
            onClick={() => onSelectPhoto(photos[currentIndex - 1].id)}
            aria-label="Foto sebelumnya"
            className="absolute left-3 sm:left-6 z-10 p-3 rounded-full bg-black/60 hover:bg-black/90 text-white border border-white/15 transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        <img
          src={currentPhoto.url}
          alt={currentPhoto.filename}
          referrerPolicy="no-referrer"
          className="max-h-full max-w-full object-contain rounded-sm"
        />

        {currentIndex < photos.length - 1 && (
          <button
            type="button"
            onClick={() => onSelectPhoto(photos[currentIndex + 1].id)}
            aria-label="Foto berikutnya"
            className="absolute right-3 sm:right-6 z-10 p-3 rounded-full bg-black/60 hover:bg-black/90 text-white border border-white/15 transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Bottom Controls & Note Bar */}
      <div className="border-t border-white/10 bg-[#0D0D0E] px-4 sm:px-6 py-3.5 shrink-0 space-y-3">
        <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Culling buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => toggleStatus('pick')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                currentPhoto.status === 'pick'
                  ? 'bg-[#2563EB] text-white border-[#2563EB]'
                  : 'bg-white/5 text-white border-white/15 hover:bg-white/15'
              }`}
            >
              <Check className="w-4 h-4" />
              <span>Pilih (P)</span>
            </button>

            <button
              type="button"
              onClick={() => toggleStatus('print')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                currentPhoto.status === 'print'
                  ? 'bg-[#D97706] text-white border-[#D97706]'
                  : 'bg-white/5 text-white border-white/15 hover:bg-white/15'
              }`}
            >
              <Star className="w-4 h-4" />
              <span>Cetak (F)</span>
            </button>

            <button
              type="button"
              onClick={() => toggleStatus('skip')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                currentPhoto.status === 'skip'
                  ? 'bg-white text-[#141413] border-white'
                  : 'bg-white/5 text-white/80 border-white/15 hover:bg-white/15'
              }`}
            >
              <X className="w-4 h-4" />
              <span>Lewati (X)</span>
            </button>

            {currentPhoto.status !== 'unreviewed' && (
              <button
                type="button"
                onClick={() => onStatusChange(currentPhoto.id, 'unreviewed')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white/75 hover:text-white rounded-lg hover:bg-white/10 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset (0)</span>
              </button>
            )}
          </div>

          {/* Note input */}
          <div className="flex-1 max-w-xl">
            <input
              type="text"
              value={currentPhoto.note}
              onChange={(e) => onNoteChange(currentPhoto.id, e.target.value)}
              placeholder="Catatan revisi untuk tukang foto pada file ini..."
              className="w-full px-3 py-2 text-xs bg-white/10 border border-white/15 rounded-lg text-white placeholder:text-white/45 focus:outline-none focus:border-[#2563EB]"
            />
          </div>
        </div>

        {/* Filmstrip */}
        <div className="max-w-5xl mx-auto flex items-center gap-2 overflow-x-auto pb-1">
          {photos.map((item) => {
            const active = item.id === currentPhoto.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectPhoto(item.id)}
                title={item.filename}
                className={`relative w-14 h-10 rounded overflow-hidden shrink-0 border-2 transition-opacity ${
                  active
                    ? 'border-white opacity-100'
                    : item.status === 'print'
                    ? 'border-[#D97706] opacity-75 hover:opacity-100'
                    : item.status === 'pick'
                    ? 'border-[#2563EB] opacity-75 hover:opacity-100'
                    : 'border-transparent opacity-45 hover:opacity-80'
                }`}
              >
                <img
                  src={item.url}
                  alt={item.filename}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
