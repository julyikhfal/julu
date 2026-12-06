import { useEffect, useState } from 'react';
import { Check, Copy, Download, Mail, Send, Share2, X } from 'lucide-react';
import { MessageFormatOptions, PhotographerConfig, PhotoItem } from '../types/photo';
import {
  buildLightroomFilterString,
  buildMailtoHref,
  buildPhotographerMessage,
  buildWhatsAppHref,
  downloadCsvFile,
  downloadTextFile,
  normalizeWhatsAppNumber,
} from '../utils/formatters';

interface SendToPhotographerModalProps {
  isOpen: boolean;
  onClose: () => void;
  photos: PhotoItem[];
  config: PhotographerConfig;
  onConfigChange: (next: PhotographerConfig) => void;
  formatOptions: MessageFormatOptions;
  onFormatOptionsChange: (next: MessageFormatOptions) => void;
  onSentToPhotographer?: () => void;
}

export function SendToPhotographerModal({
  isOpen,
  onClose,
  photos,
  config,
  onConfigChange,
  formatOptions,
  onFormatOptionsChange,
  onSentToPhotographer,
}: SendToPhotographerModalProps) {
  const [copiedKey, setCopiedKey] = useState<'message' | 'lightroom' | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const selectedPhotos = photos.filter((p) => p.status === 'print' || p.status === 'pick');
  const messageText = buildPhotographerMessage(photos, config, formatOptions);
  const lightroomText = buildLightroomFilterString(photos, formatOptions.includeExtensions);
  const whatsappHref = buildWhatsAppHref(photos, config, formatOptions);
  const mailtoHref = buildMailtoHref(photos, config, formatOptions);
  const normalizedWa = normalizeWhatsAppNumber(config.whatsappNumber);

  const safeSlug = (config.clientName || 'klien')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  const handleCopy = async (value: string, key: 'message' | 'lightroom') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      if (key === 'message') onSentToPhotographer?.();
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Clipboard API fallback ignored
    }
  };

  const handleNativeShare = async () => {
    if (!navigator.share) return;
    try {
      await navigator.share({
        title: `Pilihan Foto ${config.clientName || 'Klien'}`,
        text: messageText,
      });
      onSentToPhotographer?.();
    } catch {
      // User dismissed share sheet
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Kirim nama file ke tukang foto"
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white border border-[#E5E5E2] rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-xl"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E5E5E2] flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-[#141413]">
              Kirim Nama File ke Tukang Foto
            </h2>
            <p className="text-xs text-[#5C5C58] tabular-nums">
              {selectedPhotos.length} file foto terpilih siap dikirim
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela kirim"
            className="p-2 text-[#5C5C58] hover:text-[#141413] hover:bg-[#F3F3F1] rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {/* Quick Recipient Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-[#5C5C58]">Nama Klien</label>
              <input
                type="text"
                value={config.clientName}
                onChange={(e) => onConfigChange({ ...config, clientName: e.target.value })}
                placeholder="Nama klien"
                className="w-full px-3 py-2 text-sm bg-white border border-[#D4D4D0] rounded-lg text-[#141413] focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-[#5C5C58]">
                WhatsApp Tukang Foto
              </label>
              <input
                type="tel"
                value={config.whatsappNumber}
                onChange={(e) => onConfigChange({ ...config, whatsappNumber: e.target.value })}
                placeholder="081234567890"
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#D4D4D0] rounded-lg text-[#141413] focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-[#5C5C58]">
                Email Tukang Foto
              </label>
              <input
                type="email"
                value={config.email}
                onChange={(e) => onConfigChange({ ...config, email: e.target.value })}
                placeholder="studio@email.com"
                className="w-full px-3 py-2 text-sm bg-white border border-[#D4D4D0] rounded-lg text-[#141413] focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>

          {/* Format Options */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#141413] bg-[#F8F8F7] border border-[#E5E5E2] rounded-xl px-4 py-3">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formatOptions.includeExtensions}
                onChange={(e) =>
                  onFormatOptionsChange({ ...formatOptions, includeExtensions: e.target.checked })
                }
                className="rounded border-[#D4D4D0] text-[#2563EB]"
              />
              <span>Sertakan ekstensi (.JPG)</span>
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formatOptions.groupByType}
                onChange={(e) =>
                  onFormatOptionsChange({ ...formatOptions, groupByType: e.target.checked })
                }
                className="rounded border-[#D4D4D0] text-[#2563EB]"
              />
              <span>Pisahkan Cetak &amp; Edit</span>
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formatOptions.includeNotes}
                onChange={(e) =>
                  onFormatOptionsChange({ ...formatOptions, includeNotes: e.target.checked })
                }
                className="rounded border-[#D4D4D0] text-[#2563EB]"
              />
              <span>Sertakan catatan revisi</span>
            </label>
          </div>

          {/* Preview */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#141413]">
                Pratinjau Daftar Nama File
              </span>
              <button
                type="button"
                onClick={() => handleCopy(lightroomText, 'lightroom')}
                disabled={selectedPhotos.length === 0}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2563EB] hover:underline disabled:opacity-40"
              >
                {copiedKey === 'lightroom' ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>
                  {copiedKey === 'lightroom'
                    ? 'Filter Lightroom Tersalin'
                    : 'Salin Format Lightroom (koma)'}
                </span>
              </button>
            </div>
            <pre className="p-4 bg-[#F8F8F7] border border-[#E5E5E2] rounded-xl font-mono text-xs text-[#141413] whitespace-pre-wrap max-h-56 overflow-y-auto leading-relaxed">
              {messageText}
            </pre>
          </div>
        </div>

        {/* Action Footer */}
        <div className="px-6 py-4 border-t border-[#E5E5E2] bg-[#F8F8F7] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleCopy(messageText, 'message')}
              disabled={selectedPhotos.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#141413] bg-white border border-[#D4D4D0] hover:bg-[#F3F3F1] disabled:opacity-45 rounded-lg transition-colors whitespace-nowrap"
            >
              {copiedKey === 'message' ? (
                <Check className="w-3.5 h-3.5 text-[#15803D]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedKey === 'message' ? 'Tersalin' : 'Salin Semua'}</span>
            </button>

            <button
              type="button"
              onClick={() => downloadTextFile(`pilihan-foto-${safeSlug}.txt`, messageText)}
              disabled={selectedPhotos.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#141413] bg-white border border-[#D4D4D0] hover:bg-[#F3F3F1] disabled:opacity-45 rounded-lg transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>.TXT</span>
            </button>

            <button
              type="button"
              onClick={() => downloadCsvFile(`pilihan-foto-${safeSlug}.csv`, photos, config)}
              disabled={selectedPhotos.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#141413] bg-white border border-[#D4D4D0] hover:bg-[#F3F3F1] disabled:opacity-45 rounded-lg transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>.CSV</span>
            </button>

            {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
              <button
                type="button"
                onClick={handleNativeShare}
                disabled={selectedPhotos.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#141413] bg-white border border-[#D4D4D0] hover:bg-[#F3F3F1] disabled:opacity-45 rounded-lg transition-colors whitespace-nowrap"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Bagikan</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <a
              href={mailtoHref}
              onClick={() => onSentToPhotographer?.()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-[#141413] bg-white border border-[#D4D4D0] hover:bg-[#F3F3F1] rounded-lg transition-colors whitespace-nowrap"
            >
              <Mail className="w-4 h-4" />
              <span>Email</span>
            </a>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onSentToPhotographer?.()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-lg transition-colors whitespace-nowrap"
            >
              <Send className="w-4 h-4" />
              <span>{normalizedWa ? 'Kirim WhatsApp' : 'Buka WhatsApp'}</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
