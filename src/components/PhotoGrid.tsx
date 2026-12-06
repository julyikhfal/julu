import { Check, Link2, Maximize2, Star, X } from 'lucide-react';
import { CullStatus, PhotoItem, ViewDensity } from '../types/photo';
import { getPhotoMetaLabel, getStatusLabel } from '../utils/formatters';
import { LinkImporterBox } from './LinkImporterBox';
import { PhotoCard } from './PhotoCard';

interface PhotoGridProps {
  photos: PhotoItem[];
  totalCount: number;
  density: ViewDensity;
  focusedId: string | null;
  isImporting: boolean;
  importError: string | null;
  importStatus: string | null;
  onFocus: (id: string) => void;
  onStatusChange: (id: string, status: CullStatus) => void;
  onNoteChange: (id: string, note: string) => void;
  onOpenLightbox: (id: string) => void;
  onImportLink: (url: string, append: boolean) => Promise<void>;
  onResetFilters: () => void;
}

export function PhotoGrid({
  photos,
  totalCount,
  density,
  focusedId,
  isImporting,
  importError,
  importStatus,
  onFocus,
  onStatusChange,
  onNoteChange,
  onOpenLightbox,
  onImportLink,
  onResetFilters,
}: PhotoGridProps) {
  if (totalCount === 0) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-14">
        <div className="bg-white border border-dashed border-[#C8C8C2] rounded-2xl p-8 sm:p-14 max-w-2xl mx-auto space-y-6">
          <div className="text-center space-y-2">
            <Link2 className="w-9 h-9 text-[#5C5C58] mx-auto mb-3" />
            <h2 className="font-serif text-2xl font-semibold text-[#141413]">
              Muat Foto Klien dari Google Drive atau Google Foto
            </h2>
            <p className="text-sm text-[#5C5C58] leading-relaxed max-w-lg mx-auto">
              Tempel link folder Google Drive atau link album bersama Google Foto yang diberikan
              tukang foto. Foto dan nama filenya akan langsung dimuat untuk disortir.
            </p>
          </div>

          <LinkImporterBox
            hasRealPhotos={false}
            isLoading={isImporting}
            errorMessage={importError}
            statusMessage={importStatus}
            onImportLink={onImportLink}
          />
        </div>
      </div>
    );
  }

  if (photos.length === 0) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-16 text-center">
        <p className="text-base font-medium text-[#141413] mb-1">
          Tidak ada foto yang cocok dengan filter atau pencarian
        </p>
        <p className="text-sm text-[#5C5C58] mb-5">
          Coba ubah tab status atau hapus kata kunci pencarian nama file.
        </p>
        <button
          type="button"
          onClick={onResetFilters}
          className="px-4 py-2 text-sm font-medium text-[#141413] bg-white border border-[#D4D4D0] hover:bg-[#F3F3F1] rounded-lg transition-colors"
        >
          Tampilkan Semua Foto
        </button>
      </div>
    );
  }

  if (density === 'list') {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6">
        <div className="bg-white border border-[#E5E5E2] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5E5E2] bg-[#F8F8F7] text-xs font-medium text-[#5C5C58]">
                  <th className="py-3 px-4 w-20">Pratinjau</th>
                  <th className="py-3 px-4">Nama File</th>
                  <th className="py-3 px-4 w-32">Sumber</th>
                  <th className="py-3 px-4 w-40">Status</th>
                  <th className="py-3 px-4">Catatan Tukang Foto</th>
                  <th className="py-3 px-4 text-right w-56">Aksi Sortir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECECE9]">
                {photos.map((photo) => {
                  const toggle = (target: CullStatus) => {
                    onFocus(photo.id);
                    onStatusChange(photo.id, photo.status === target ? 'unreviewed' : target);
                  };
                  return (
                    <tr
                      key={photo.id}
                      onClick={() => onFocus(photo.id)}
                      className={`hover:bg-[#F8F8F7] transition-colors ${
                        focusedId === photo.id ? 'bg-[#F5F7FF]' : ''
                      }`}
                    >
                      <td className="py-2.5 px-4">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenLightbox(photo.id);
                          }}
                          className="relative w-16 h-12 rounded-md overflow-hidden bg-[#EFEFED] block group"
                          title={`Perbesar ${photo.filename}`}
                        >
                          <img
                            src={photo.url}
                            alt={photo.filename}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                            <Maximize2 className="w-3.5 h-3.5 text-white" />
                          </span>
                        </button>
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[13px] font-medium text-[#141413]">
                        {photo.filename}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-[#5C5C58] tabular-nums">
                        {getPhotoMetaLabel(photo)}
                      </td>
                      <td className="py-2.5 px-4 text-xs font-medium">
                        <span
                          className={
                            photo.status === 'print'
                              ? 'text-[#B45309]'
                              : photo.status === 'pick'
                              ? 'text-[#1D4ED8]'
                              : 'text-[#5C5C58]'
                          }
                        >
                          {getStatusLabel(photo.status)}
                        </span>
                      </td>
                      <td className="py-2.5 px-4" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="text"
                          value={photo.note}
                          onChange={(e) => onNoteChange(photo.id, e.target.value)}
                          placeholder="Tambah catatan..."
                          className="w-full min-w-[180px] px-2.5 py-1.5 text-xs bg-white border border-[#E5E5E2] rounded-md text-[#141413] placeholder:text-[#8A8A84] focus:outline-none focus:border-[#2563EB]"
                        />
                      </td>
                      <td className="py-2.5 px-4" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => toggle('pick')}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border ${
                              photo.status === 'pick'
                                ? 'bg-[#2563EB] text-white border-[#2563EB]'
                                : 'bg-white text-[#141413] border-[#D4D4D0] hover:bg-[#F3F3F1]'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Pilih</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggle('print')}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border ${
                              photo.status === 'print'
                                ? 'bg-[#D97706] text-white border-[#D97706]'
                                : 'bg-white text-[#141413] border-[#D4D4D0] hover:bg-[#F3F3F1]'
                            }`}
                          >
                            <Star className="w-3.5 h-3.5" />
                            <span>Cetak</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggle('skip')}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border ${
                              photo.status === 'skip'
                                ? 'bg-[#141413] text-white border-[#141413]'
                                : 'bg-white text-[#5C5C58] border-[#D4D4D0] hover:bg-[#F3F3F1]'
                            }`}
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Lewati</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  const gridCols =
    density === 'large'
      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6'
      : 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-5';

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6">
      <div className={`grid ${gridCols}`}>
        {photos.map((photo) => (
          <PhotoCard
            key={photo.id}
            photo={photo}
            isFocused={focusedId === photo.id}
            onFocus={() => onFocus(photo.id)}
            onStatusChange={onStatusChange}
            onNoteChange={onNoteChange}
            onOpenLightbox={onOpenLightbox}
          />
        ))}
      </div>
    </div>
  );
}
