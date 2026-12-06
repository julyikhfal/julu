import { useState } from 'react';
import { Check, Copy, Download, Mail, Send, Trash2 } from 'lucide-react';
import { CullStatus, MessageFormatOptions, PhotographerConfig, PhotoItem } from '../types/photo';
import {
  buildLightroomFilterString,
  buildMailtoHref,
  buildPhotographerMessage,
  buildWhatsAppHref,
  downloadCsvFile,
  downloadTextFile,
  formatDisplayFilename,
  getStatusLabel,
} from '../utils/formatters';

interface FilenameListSectionProps {
  photos: PhotoItem[];
  config: PhotographerConfig;
  formatOptions: MessageFormatOptions;
  onFormatOptionsChange: (next: MessageFormatOptions) => void;
  onStatusChange: (id: string, status: CullStatus) => void;
  onNoteChange: (id: string, note: string) => void;
  onOpenSendModal: () => void;
  onGoToGallery: () => void;
}

export function FilenameListSection({
  photos,
  config,
  formatOptions,
  onFormatOptionsChange,
  onStatusChange,
  onNoteChange,
  onOpenSendModal,
  onGoToGallery,
}: FilenameListSectionProps) {
  const [copiedType, setCopiedType] = useState<'names' | 'lightroom' | 'message' | null>(null);

  const printPhotos = photos.filter((p) => p.status === 'print');
  const pickPhotos = photos.filter((p) => p.status === 'pick');
  const selectedPhotos = [...printPhotos, ...pickPhotos];

  const lightroomString = buildLightroomFilterString(photos, formatOptions.includeExtensions);
  const fullMessage = buildPhotographerMessage(photos, config, formatOptions);
  const plainFilenames = selectedPhotos
    .map((p) => formatDisplayFilename(p.filename, formatOptions.includeExtensions))
    .join('\n');

  const handleCopy = async (text: string, type: 'names' | 'lightroom' | 'message') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const safeClientSlug = (config.clientName || 'klien')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  return (
    <section className="max-w-[1440px] mx-auto px-4 sm:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E5E5E2] pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#5C5C58]">
            Siap kirim ke {config.photographerName || 'Tukang Foto'}
            {config.studioName ? ` · ${config.studioName}` : ''}
          </p>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#141413]">
            Daftar Nama File Pilihan Klien
          </h2>
          <p className="text-sm text-[#5C5C58] tabular-nums">
            {selectedPhotos.length} file terpilih ({printPhotos.length} cetak/album · {pickPhotos.length}{' '}
            pilihan edit)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleCopy(plainFilenames, 'names')}
            disabled={selectedPhotos.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#141413] bg-white border border-[#D4D4D0] hover:bg-[#F3F3F1] disabled:opacity-45 rounded-lg transition-colors whitespace-nowrap"
          >
            {copiedType === 'names' ? <Check className="w-4 h-4 text-[#15803D]" /> : <Copy className="w-4 h-4" />}
            <span>{copiedType === 'names' ? 'Nama File Tersalin' : 'Salin Nama File'}</span>
          </button>

          <button
            type="button"
            onClick={() => downloadTextFile(`pilihan-foto-${safeClientSlug}.txt`, fullMessage)}
            disabled={selectedPhotos.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#141413] bg-white border border-[#D4D4D0] hover:bg-[#F3F3F1] disabled:opacity-45 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Unduh .TXT</span>
          </button>

          <button
            type="button"
            onClick={() => downloadCsvFile(`pilihan-foto-${safeClientSlug}.csv`, photos, config)}
            disabled={selectedPhotos.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#141413] bg-white border border-[#D4D4D0] hover:bg-[#F3F3F1] disabled:opacity-45 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Unduh .CSV</span>
          </button>

          <button
            type="button"
            onClick={onOpenSendModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap"
          >
            <Send className="w-4 h-4" />
            <span>Kirim Langsung</span>
          </button>
        </div>
      </div>

      {selectedPhotos.length === 0 ? (
        <div className="bg-white border border-[#E5E5E2] rounded-2xl p-12 text-center max-w-xl mx-auto">
          <h3 className="text-lg font-semibold text-[#141413] mb-2">
            Belum ada foto yang dipilih
          </h3>
          <p className="text-sm text-[#5C5C58] mb-6">
            Tandai foto dengan tombol <strong>Pilih</strong> atau <strong>Cetak</strong> di galeri
            agar nama filenya muncul di sini dan siap dikirim ke tukang foto.
          </p>
          <button
            type="button"
            onClick={onGoToGallery}
            className="px-5 py-2.5 text-sm font-medium text-white bg-[#141413] hover:bg-[#2A2A28] rounded-lg transition-colors"
          >
            Kembali ke Galeri Sortir
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Editable Selected Filenames Table */}
          <div className="lg:col-span-7 bg-white border border-[#E5E5E2] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E5E5E2] flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-[#141413]">
                Rincian File Terpilih ({selectedPhotos.length})
              </h3>
              <label className="inline-flex items-center gap-2 text-xs text-[#5C5C58] cursor-pointer">
                <input
                  type="checkbox"
                  checked={formatOptions.includeExtensions}
                  onChange={(e) =>
                    onFormatOptionsChange({
                      ...formatOptions,
                      includeExtensions: e.target.checked,
                    })
                  }
                  className="rounded border-[#D4D4D0] text-[#2563EB]"
                />
                <span>Tampilkan ekstensi (.JPG/.PNG)</span>
              </label>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E5E5E2] bg-[#F8F8F7] text-xs font-medium text-[#5C5C58]">
                    <th className="py-2.5 px-4 w-10">#</th>
                    <th className="py-2.5 px-4">Nama File</th>
                    <th className="py-2.5 px-4 w-32">Kategori</th>
                    <th className="py-2.5 px-4">Catatan Revisi</th>
                    <th className="py-2.5 px-4 w-14 text-right">Hapus</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECECE9]">
                  {selectedPhotos.map((photo, idx) => (
                    <tr key={photo.id} className="hover:bg-[#F8F8F7]">
                      <td className="py-3 px-4 text-xs text-[#73736E] tabular-nums">{idx + 1}</td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={photo.url}
                            alt={photo.filename}
                            referrerPolicy="no-referrer"
                            className="w-10 h-8 rounded object-cover bg-[#EFEFED] shrink-0"
                          />
                          <span className="font-mono text-[13px] font-medium text-[#141413]">
                            {formatDisplayFilename(photo.filename, formatOptions.includeExtensions)}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                        <span
                          className={
                            photo.status === 'print' ? 'text-[#B45309]' : 'text-[#1D4ED8]'
                          }
                        >
                          {getStatusLabel(photo.status)}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="text"
                          value={photo.note}
                          onChange={(e) => onNoteChange(photo.id, e.target.value)}
                          placeholder="Tulis catatan edit..."
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#E5E5E2] rounded-md text-[#141413] placeholder:text-[#8A8A84] focus:outline-none focus:border-[#2563EB]"
                        />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => onStatusChange(photo.id, 'unreviewed')}
                          title={`Keluarkan ${photo.filename} dari pilihan`}
                          aria-label={`Keluarkan ${photo.filename} dari pilihan`}
                          className="p-1.5 text-[#73736E] hover:text-[#B91C1C] rounded-md hover:bg-[#FEF2F2] transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right: Lightroom Filter & Direct Send Box */}
          <div className="lg:col-span-5 space-y-6">
            {/* Lightroom / File Search Box */}
            <div className="bg-white border border-[#E5E5E2] rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#141413]">
                  Filter Cepat Lightroom / Explorer
                </h3>
                <button
                  type="button"
                  onClick={() => handleCopy(lightroomString, 'lightroom')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#2563EB] bg-[#EFF6FF] hover:bg-[#DBEAFE] rounded-md transition-colors whitespace-nowrap"
                >
                  {copiedType === 'lightroom' ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedType === 'lightroom' ? 'Tersalin' : 'Salin Filter'}</span>
                </button>
              </div>
              <p className="text-xs text-[#5C5C58] leading-relaxed">
                Tempel teks di bawah ke kolom Filter Filename di Adobe Lightroom Classic atau
                pencarian folder komputer untuk langsung menyaring file terpilih.
              </p>
              <pre className="p-3.5 bg-[#F8F8F7] border border-[#E5E5E2] rounded-lg font-mono text-xs text-[#141413] whitespace-pre-wrap break-all leading-relaxed">
                {lightroomString}
              </pre>
            </div>

            {/* Direct Send Message Preview */}
            <div className="bg-white border border-[#E5E5E2] rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#141413]">
                  Pratinjau Pesan ke Tukang Foto
                </h3>
                <button
                  type="button"
                  onClick={() => handleCopy(fullMessage, 'message')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#141413] bg-[#F3F3F1] hover:bg-[#E5E5E2] rounded-md transition-colors whitespace-nowrap"
                >
                  {copiedType === 'message' ? (
                    <Check className="w-3.5 h-3.5 text-[#15803D]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedType === 'message' ? 'Tersalin' : 'Salin Pesan'}</span>
                </button>
              </div>

              <pre className="p-3.5 bg-[#F8F8F7] border border-[#E5E5E2] rounded-lg font-mono text-xs text-[#141413] whitespace-pre-wrap max-h-64 overflow-y-auto leading-relaxed">
                {fullMessage}
              </pre>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <a
                  href={buildWhatsAppHref(photos, config, formatOptions)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-lg transition-colors whitespace-nowrap"
                >
                  <Send className="w-4 h-4" />
                  <span>Kirim via WhatsApp</span>
                </a>
                <a
                  href={buildMailtoHref(photos, config, formatOptions)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-[#141413] bg-white border border-[#D4D4D0] hover:bg-[#F3F3F1] rounded-lg transition-colors whitespace-nowrap"
                >
                  <Mail className="w-4 h-4" />
                  <span>Kirim via Email</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
