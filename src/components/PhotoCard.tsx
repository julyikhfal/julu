import { useState } from 'react';
import { Check, Image as ImageIcon, Maximize2, MessageSquare, Star, X } from 'lucide-react';
import { CullStatus, PhotoItem } from '../types/photo';
import { getPhotoMetaLabel, getStatusLabel } from '../utils/formatters';

interface PhotoCardProps {
  photo: PhotoItem;
  isFocused: boolean;
  onFocus: () => void;
  onStatusChange: (id: string, status: CullStatus) => void;
  onNoteChange: (id: string, note: string) => void;
  onOpenLightbox: (id: string) => void;
}

export function PhotoCard({
  photo,
  isFocused,
  onFocus,
  onStatusChange,
  onNoteChange,
  onOpenLightbox,
}: PhotoCardProps) {
  const [imgError, setImgError] = useState(false);
  const [showNoteEditor, setShowNoteEditor] = useState(false);

  const toggleStatus = (target: CullStatus) => {
    onFocus();
    onStatusChange(photo.id, photo.status === target ? 'unreviewed' : target);
  };

  const borderStyle =
    photo.status === 'print'
      ? 'border-[#D97706] ring-1 ring-[#D97706]/30'
      : photo.status === 'pick'
      ? 'border-[#2563EB] ring-1 ring-[#2563EB]/25'
      : isFocused
      ? 'border-[#141413]'
      : 'border-[#E5E5E2]';

  return (
    <article
      onClick={onFocus}
      className={`group bg-white border rounded-xl overflow-hidden transition-colors duration-150 ${borderStyle} ${
        photo.status === 'skip' ? 'opacity-70' : ''
      }`}
    >
      {/* Image Frame */}
      <div className="relative aspect-[4/3] bg-[#EFEFED] overflow-hidden">
        {!imgError ? (
          <img
            src={photo.url}
            alt={photo.filename}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            onClick={(e) => {
              e.stopPropagation();
              onFocus();
              onOpenLightbox(photo.id);
            }}
            className="w-full h-full object-cover cursor-zoom-in transition-transform duration-300 ease-out group-hover:scale-[1.015]"
          />
        ) : (
          <div
            onClick={(e) => {
              e.stopPropagation();
              onFocus();
              onOpenLightbox(photo.id);
            }}
            className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-[#73736E] cursor-pointer"
          >
            <ImageIcon className="w-8 h-8 mb-2 opacity-60" />
            <span className="font-mono text-xs truncate max-w-full">{photo.filename}</span>
          </div>
        )}

        {/* Expand Lightbox Button on Hover */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onFocus();
            onOpenLightbox(photo.id);
          }}
          aria-label={`Perbesar ${photo.filename}`}
          className="absolute bottom-2.5 right-2.5 p-2 rounded-lg bg-[#141413]/75 text-white opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity duration-150 hover:bg-[#141413]"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      </div>

      {/* Metadata & Controls Footer */}
      <div className="p-3.5 space-y-3">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <h3
              className="font-mono text-[13px] font-semibold text-[#141413] truncate"
              title={photo.filename}
            >
              {photo.filename}
            </h3>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onFocus();
                setShowNoteEditor((prev) => !prev);
              }}
              aria-label={`Catatan untuk ${photo.filename}`}
              className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-md transition-colors whitespace-nowrap shrink-0 ${
                photo.note.trim() || showNoteEditor
                  ? 'text-[#2563EB] bg-[#EFF6FF]'
                  : 'text-[#5C5C58] hover:text-[#141413] hover:bg-[#F3F3F1]'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>{photo.note.trim() ? 'Ada Catatan' : 'Catatan'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs text-[#5C5C58] tabular-nums">
            <span>{getPhotoMetaLabel(photo)}</span>
            <span aria-hidden="true">·</span>
            <span
              className={
                photo.status === 'print'
                  ? 'font-medium text-[#B45309]'
                  : photo.status === 'pick'
                  ? 'font-medium text-[#1D4ED8]'
                  : 'text-[#73736E]'
              }
            >
              {getStatusLabel(photo.status)}
            </span>
          </div>
        </div>

        {/* 3 Clear Action Buttons */}
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleStatus('pick');
            }}
            aria-pressed={photo.status === 'pick'}
            className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-medium rounded-lg border transition-colors duration-150 whitespace-nowrap ${
              photo.status === 'pick'
                ? 'bg-[#2563EB] text-white border-[#2563EB]'
                : 'bg-white text-[#141413] border-[#E5E5E2] hover:bg-[#F3F3F1]'
            }`}
          >
            <Check className="w-3.5 h-3.5 shrink-0" />
            <span>Pilih</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleStatus('print');
            }}
            aria-pressed={photo.status === 'print'}
            className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-medium rounded-lg border transition-colors duration-150 whitespace-nowrap ${
              photo.status === 'print'
                ? 'bg-[#D97706] text-white border-[#D97706]'
                : 'bg-white text-[#141413] border-[#E5E5E2] hover:bg-[#F3F3F1]'
            }`}
          >
            <Star className="w-3.5 h-3.5 shrink-0" />
            <span>Cetak</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleStatus('skip');
            }}
            aria-pressed={photo.status === 'skip'}
            className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-medium rounded-lg border transition-colors duration-150 whitespace-nowrap ${
              photo.status === 'skip'
                ? 'bg-[#141413] text-white border-[#141413]'
                : 'bg-white text-[#5C5C58] border-[#E5E5E2] hover:bg-[#F3F3F1] hover:text-[#141413]'
            }`}
          >
            <X className="w-3.5 h-3.5 shrink-0" />
            <span>Lewati</span>
          </button>
        </div>

        {/* Inline Retouch Note Input */}
        {showNoteEditor && (
          <div className="pt-1" onClick={(e) => e.stopPropagation()}>
            <textarea
              rows={2}
              value={photo.note}
              onChange={(e) => onNoteChange(photo.id, e.target.value)}
              placeholder="Catatan revisi untuk tukang foto (mis. cerahkan wajah, crop 4x6)..."
              className="w-full px-2.5 py-2 text-xs bg-[#F8F8F7] border border-[#D4D4D0] rounded-lg text-[#141413] placeholder:text-[#8A8A84] focus:outline-none focus:border-[#2563EB] resize-none"
            />
          </div>
        )}
      </div>
    </article>
  );
}
