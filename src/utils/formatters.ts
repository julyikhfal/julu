import { CullStatus, MessageFormatOptions, PhotographerConfig, PhotoItem, PhotoSource } from '../types/photo';

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getPhotoMetaLabel(photo: { sizeBytes: number; source?: PhotoSource }): string {
  const size = formatFileSize(photo.sizeBytes);
  if (size) return size;
  if (photo.source === 'google-drive') return 'Google Drive';
  if (photo.source === 'google-photos') return 'Google Foto';
  return 'Foto';
}

export function stripExtension(filename: string): string {
  const lastDot = filename.lastIndexOf('.');
  if (lastDot <= 0) return filename;
  return filename.slice(0, lastDot);
}

export function formatDisplayFilename(filename: string, includeExtensions: boolean): string {
  return includeExtensions ? filename : stripExtension(filename);
}

export function normalizeWhatsAppNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith('8')) {
    return `62${digits}`;
  }
  return digits;
}

export function getStatusLabel(status: CullStatus): string {
  switch (status) {
    case 'pick':
      return 'Dipilih (Edit)';
    case 'print':
      return 'Cetak / Album';
    case 'skip':
      return 'Dilewati';
    default:
      return 'Belum Disortir';
  }
}

export function isSupportedGoogleLink(rawUrl: string): 'google-drive' | 'google-photos' | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (host === 'drive.google.com' || host === 'docs.google.com') return 'google-drive';
    if (host === 'photos.app.goo.gl' || host === 'photos.google.com') return 'google-photos';
    return null;
  } catch {
    return null;
  }
}

export function buildLightroomFilterString(
  photos: PhotoItem[],
  includeExtensions: boolean,
  statuses: CullStatus[] = ['pick', 'print']
): string {
  const matched = photos.filter((p) => statuses.includes(p.status));
  return matched.map((p) => formatDisplayFilename(p.filename, includeExtensions)).join(', ');
}

export function buildPhotographerMessage(
  photos: PhotoItem[],
  config: PhotographerConfig,
  options: MessageFormatOptions
): string {
  const printPhotos = photos.filter((p) => p.status === 'print');
  const pickPhotos = photos.filter((p) => p.status === 'pick');
  const skipPhotos = photos.filter((p) => p.status === 'skip');
  const selectedAll = [...printPhotos, ...pickPhotos];

  const lines: string[] = [];
  const greetingName = config.photographerName.trim() || 'Tim Fotografer';
  lines.push(`Halo ${greetingName}, berikut hasil sortir pilihan foto klien:`);
  lines.push('');

  if (config.clientName.trim()) {
    lines.push(`Klien: ${config.clientName.trim()}`);
  }
  if (config.sessionTitle.trim()) {
    lines.push(`Sesi: ${config.sessionTitle.trim()}`);
  }
  if (config.sourceLink?.trim()) {
    lines.push(`Link Sumber: ${config.sourceLink.trim()}`);
  }
  lines.push(
    `Total Dipilih: ${selectedAll.length} foto (${printPhotos.length} cetak/album, ${pickPhotos.length} edit)`
  );
  lines.push('');

  const formatEntry = (photo: PhotoItem, index: number): string => {
    const name = formatDisplayFilename(photo.filename, options.includeExtensions);
    const noteText = options.includeNotes && photo.note.trim() ? ` — Catatan: ${photo.note.trim()}` : '';
    return `${index + 1}. ${name}${noteText}`;
  };

  if (selectedAll.length === 0) {
    lines.push('(Belum ada foto yang dipilih)');
  } else if (options.groupByType) {
    if (printPhotos.length > 0) {
      lines.push(`*PRIORITAS CETAK / ALBUM (${printPhotos.length}):*`);
      printPhotos.forEach((p, idx) => lines.push(formatEntry(p, idx)));
      lines.push('');
    }
    if (pickPhotos.length > 0) {
      lines.push(`*PILIHAN EDIT (${pickPhotos.length}):*`);
      pickPhotos.forEach((p, idx) => lines.push(formatEntry(p, idx)));
      lines.push('');
    }
  } else {
    lines.push(`*DAFTAR NAMA FILE PILIHAN (${selectedAll.length}):*`);
    selectedAll.forEach((p, idx) => lines.push(formatEntry(p, idx)));
    lines.push('');
  }

  if (options.includeSkipList && skipPhotos.length > 0) {
    lines.push(`*DILEWATI / TIDAK DIPAKAI (${skipPhotos.length}):*`);
    skipPhotos.forEach((p, idx) => lines.push(formatEntry(p, idx)));
    lines.push('');
  }

  if (config.generalNotes.trim()) {
    lines.push(`Catatan Umum Klien: ${config.generalNotes.trim()}`);
    lines.push('');
  }

  if (selectedAll.length > 0) {
    lines.push('Filter Lightroom / Pencarian Cepat:');
    lines.push(buildLightroomFilterString(photos, options.includeExtensions));
  }

  return lines.join('\n').trim();
}

export function buildWhatsAppHref(
  photos: PhotoItem[],
  config: PhotographerConfig,
  options: MessageFormatOptions
): string {
  const phone = normalizeWhatsAppNumber(config.whatsappNumber);
  const text = encodeURIComponent(buildPhotographerMessage(photos, config, options));
  if (phone) {
    return `https://wa.me/${phone}?text=${text}`;
  }
  return `https://wa.me/?text=${text}`;
}

export function buildMailtoHref(
  photos: PhotoItem[],
  config: PhotographerConfig,
  options: MessageFormatOptions
): string {
  const to = encodeURIComponent(config.email.trim());
  const subjectText = `Hasil Sortir Foto: ${config.clientName || 'Klien'}${
    config.sessionTitle ? ` (${config.sessionTitle})` : ''
  }`;
  const subject = encodeURIComponent(subjectText);
  const body = encodeURIComponent(buildPhotographerMessage(photos, config, options));
  return `mailto:${to}?subject=${subject}&body=${body}`;
}

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadCsvFile(filename: string, photos: PhotoItem[], config: PhotographerConfig): void {
  const selected = photos.filter((p) => p.status === 'print' || p.status === 'pick');
  const header = ['No', 'Nama File', 'Status', 'Catatan Revisi', 'Klien', 'Sesi', 'Sumber'];
  const escapeCsv = (val: string): string => `"${val.replace(/"/g, '""')}"`;

  const rows = selected.map((photo, idx) => [
    String(idx + 1),
    escapeCsv(photo.filename),
    escapeCsv(getStatusLabel(photo.status)),
    escapeCsv(photo.note || ''),
    escapeCsv(config.clientName || ''),
    escapeCsv(config.sessionTitle || ''),
    escapeCsv(photo.sourceUrl || config.sourceLink || ''),
  ]);

  const csvContent = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
