export type CullStatus = 'unreviewed' | 'pick' | 'print' | 'skip';

export type FilterTab = 'all' | 'selected' | 'pick' | 'print' | 'unreviewed' | 'skip';

export type SortMode = 'name-asc' | 'name-desc' | 'status';

export type ViewDensity = 'large' | 'medium' | 'list';

export type ActiveSection = 'gallery' | 'list' | 'sessions' | 'photographer' | 'admin';

export type PhotoSource = 'sample' | 'google-drive' | 'google-photos';

export interface PhotoItem {
  id: string;
  filename: string;
  url: string;
  sizeBytes: number;
  width?: number;
  height?: number;
  lastModified?: number;
  status: CullStatus;
  note: string;
  isSample?: boolean;
  source?: PhotoSource;
  sourceUrl?: string;
}

export interface PhotographerConfig {
  studioName: string;
  photographerName: string;
  whatsappNumber: string;
  email: string;
  clientName: string;
  sessionTitle: string;
  sourceLink: string;
  maxQuota: number;
  generalNotes: string;
}

export interface MessageFormatOptions {
  includeExtensions: boolean;
  includeNotes: boolean;
  groupByType: boolean;
  includeSkipList: boolean;
}
