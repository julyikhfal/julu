import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { AdminLoginView } from './components/AdminLoginView';
import { AdminSessionsSection } from './components/AdminSessionsSection';
import { FilenameListSection } from './components/FilenameListSection';
import { FilterToolbar } from './components/FilterToolbar';
import { LightboxModal } from './components/LightboxModal';
import { PhotoGrid } from './components/PhotoGrid';
import { PhotographerSettingsSection } from './components/PhotographerSettingsSection';
import { SendToPhotographerModal } from './components/SendToPhotographerModal';
import { SessionHeroBar } from './components/SessionHeroBar';
import { ShortcutsModal } from './components/ShortcutsModal';
import { TopBar } from './components/TopBar';
import { DEFAULT_PHOTOGRAPHER_CONFIG, SAMPLE_PHOTOS } from './data/samplePhotos';
import { auth, googleProvider } from './firebase';
import {
  deleteSessionFromCloud,
  listSavedSessions,
  loadSessionWithPhotos,
  loadStudioProfile,
  SavedSessionSummary,
  saveFullSessionToCloud,
  saveStudioProfile,
  SessionStatus,
  syncBatchPhotoStatusesToCloud,
  syncPhotoChangesToCloud,
  updateSessionDetailsInCloud,
  updateSessionStatusInCloud,
  verifyAdminAccess,
} from './services/sessionStore';
import {
  ActiveSection,
  CullStatus,
  FilterTab,
  MessageFormatOptions,
  PhotographerConfig,
  PhotoItem,
  PhotoSource,
  SortMode,
  ViewDensity,
} from './types/photo';

const CONFIG_STORAGE_KEY = 'ronasort_photographer_config_v1';
const FORMAT_STORAGE_KEY = 'ronasort_format_options_v1';

const DEFAULT_FORMAT_OPTIONS: MessageFormatOptions = {
  includeExtensions: true,
  includeNotes: true,
  groupByType: true,
  includeSkipList: false,
};

function loadStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

interface ImportApiResponse {
  source: PhotoSource;
  title: string | null;
  photos: Array<{
    id: string;
    filename: string;
    url: string;
    sizeBytes: number;
    width?: number;
    height?: number;
    source: PhotoSource;
    sourceUrl?: string;
  }>;
  error?: string;
}

export default function App() {
  const [photos, setPhotos] = useState<PhotoItem[]>(SAMPLE_PHOTOS);
  const [config, setConfig] = useState<PhotographerConfig>(() =>
    loadStoredJson(CONFIG_STORAGE_KEY, DEFAULT_PHOTOGRAPHER_CONFIG)
  );
  const [formatOptions, setFormatOptions] = useState<MessageFormatOptions>(() =>
    loadStoredJson(FORMAT_STORAGE_KEY, DEFAULT_FORMAT_OPTIONS)
  );

  const [activeSection, setActiveSection] = useState<ActiveSection>('gallery');
  const [activeFilter, setActiveFilter] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('name-asc');
  const [density, setDensity] = useState<ViewDensity>('medium');

  const [focusedId, setFocusedId] = useState<string | null>(SAMPLE_PHOTOS[0]?.id ?? null);
  const [lightboxId, setLightboxId] = useState<string | null>(null);
  const [isSendModalOpen, setIsSendModalOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);

  const [isImporting, setIsImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);

  // Firebase Auth & Admin state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Cloud Firestore sessions state
  const [savedSessions, setSavedSessions] = useState<SavedSessionSummary[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [isSessionsLoading, setIsSessionsLoading] = useState(false);
  const [isSavingCloud, setIsSavingCloud] = useState(false);
  const [cloudSyncNotice, setCloudSyncNotice] = useState<string | null>(null);

  const photosRef = useRef<PhotoItem[]>(photos);
  photosRef.current = photos;
  const noteTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const detailsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearPendingSyncTimers = useCallback(() => {
    Object.values(noteTimersRef.current).forEach((timer) => clearTimeout(timer));
    noteTimersRef.current = {};
    if (detailsTimerRef.current) {
      clearTimeout(detailsTimerRef.current);
      detailsTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearPendingSyncTimers();
  }, [clearPendingSyncTimers]);

  useEffect(() => {
    try {
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Storage quota exceeded or disabled
    }
  }, [config]);

  useEffect(() => {
    try {
      localStorage.setItem(FORMAT_STORAGE_KEY, JSON.stringify(formatOptions));
    } catch {
      // Storage quota exceeded or disabled
    }
  }, [formatOptions]);

  const refreshSavedSessions = useCallback(async () => {
    setIsSessionsLoading(true);
    try {
      const list = await listSavedSessions();
      setSavedSessions(list);
    } catch {
      setCloudSyncNotice('Gagal memuat daftar sesi');
    } finally {
      setIsSessionsLoading(false);
    }
  }, []);

  // Subscribe to Firebase Authentication state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUser(null);
        setIsAdmin(false);
        setSavedSessions([]);
        setActiveSessionId(null);
        setCloudSyncNotice(null);
        setAuthReady(true);
        return;
      }

      setUser(firebaseUser);
      try {
        const adminOk = await verifyAdminAccess(firebaseUser);
        setIsAdmin(adminOk);
        if (adminOk) {
          const [profile, sessions] = await Promise.all([
            loadStudioProfile(firebaseUser.uid).catch(() => null),
            listSavedSessions(firebaseUser.uid).catch(() => []),
          ]);
          if (profile) {
            setConfig((prev) => ({
              ...prev,
              studioName: profile.studioName || prev.studioName,
              photographerName: profile.photographerName || prev.photographerName,
              whatsappNumber: profile.whatsappNumber || prev.whatsappNumber,
              email: profile.email || prev.email,
              maxQuota:
                typeof profile.maxQuota === 'number' && prev.maxQuota === DEFAULT_PHOTOGRAPHER_CONFIG.maxQuota
                  ? profile.maxQuota
                  : prev.maxQuota,
            }));
          }
          setSavedSessions(sessions);
        } else {
          setSavedSessions([]);
          setActiveSessionId(null);
        }
      } catch {
        setIsAdmin(false);
        setSavedSessions([]);
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, []);

  const handleGoogleLogin = useCallback(async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError('Login dibatalkan sebelum selesai.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Popup login diblokir browser. Izinkan popup lalu coba lagi.');
      } else {
        setAuthError('Gagal masuk dengan akun Google. Silakan coba lagi.');
      }
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const handleLogout = useCallback(async () => {
    clearPendingSyncTimers();
    await signOut(auth);
    setActiveSessionId(null);
    setSavedSessions([]);
    setCloudSyncNotice(null);
  }, [clearPendingSyncTimers]);

  const hasSampleOnly = useMemo(
    () => photos.length > 0 && photos.every((p) => p.isSample),
    [photos]
  );

  const handleSaveCurrentSession = useCallback(async () => {
    if (!user || !isAdmin) {
      setActiveSection('admin');
      return;
    }
    if (photos.length === 0) return;

    setIsSavingCloud(true);
    setCloudSyncNotice('Menyimpan sesi...');
    try {
      const existingSummary = savedSessions.find((s) => s.id === activeSessionId);
      const { sessionId, photosWithDbIds } = await saveFullSessionToCloud(
        user.uid,
        activeSessionId,
        config,
        photos,
        existingSummary?.status || 'active'
      );
      setActiveSessionId(sessionId);
      setPhotos(photosWithDbIds);
      setFocusedId((prev) => {
        if (!prev) return photosWithDbIds[0]?.id ?? null;
        const idx = photos.findIndex((p) => p.id === prev);
        return idx >= 0 && photosWithDbIds[idx] ? photosWithDbIds[idx].id : photosWithDbIds[0]?.id ?? null;
      });
      await refreshSavedSessions();
      setCloudSyncNotice('Tersimpan di cloud');
    } catch {
      setCloudSyncNotice('Gagal menyimpan ke cloud');
    } finally {
      setIsSavingCloud(false);
    }
  }, [user, isAdmin, photos, savedSessions, activeSessionId, config, refreshSavedSessions]);

  const handleSaveCloudProfile = useCallback(async () => {
    if (!user || !isAdmin) return;
    setIsSavingCloud(true);
    try {
      await saveStudioProfile(user.uid, config);
      if (activeSessionId) {
        await updateSessionDetailsInCloud(activeSessionId, config);
        await refreshSavedSessions();
        setCloudSyncNotice('Tersimpan di cloud');
      }
    } finally {
      setIsSavingCloud(false);
    }
  }, [user, isAdmin, config, activeSessionId, refreshSavedSessions]);

  const handleOpenSavedSession = useCallback(
    async (sessionId: string) => {
      clearPendingSyncTimers();
      setCloudSyncNotice('Memuat sesi...');
      try {
        const res = await loadSessionWithPhotos(sessionId);
        if (!res) {
          setCloudSyncNotice('Sesi tidak ditemukan');
          return;
        }
        setPhotos(res.photos);
        setFocusedId(res.photos[0]?.id ?? null);
        setLightboxId(null);
        setActiveSessionId(res.session.id);
        setConfig((prev) => ({
          ...prev,
          clientName: res.session.clientName,
          sessionTitle: res.session.sessionTitle,
          sourceLink: res.session.sourceLink,
          maxQuota: res.session.maxQuota,
          generalNotes: res.session.generalNotes,
        }));
        setActiveFilter('all');
        setSearchQuery('');
        setImportError(null);
        setImportStatus(null);
        setCloudSyncNotice('Tersimpan di cloud');
        setActiveSection('gallery');
      } catch {
        setCloudSyncNotice('Gagal membuka sesi');
      }
    },
    [clearPendingSyncTimers]
  );

  const handleCreateNewBlank = useCallback(() => {
    clearPendingSyncTimers();
    setActiveSessionId(null);
    setPhotos([]);
    setFocusedId(null);
    setLightboxId(null);
    setConfig((prev) => ({
      ...prev,
      clientName: '',
      sessionTitle: 'Sesi Sortir Foto Klien',
      sourceLink: '',
      generalNotes: '',
    }));
    setActiveFilter('all');
    setSearchQuery('');
    setImportError(null);
    setImportStatus(null);
    setCloudSyncNotice(null);
    setActiveSection('gallery');
  }, [clearPendingSyncTimers]);

  const handleSessionStatusChange = useCallback(
    async (sessionId: string, status: SessionStatus) => {
      try {
        await updateSessionStatusInCloud(sessionId, status);
        setSavedSessions((prev) =>
          prev.map((s) => (s.id === sessionId ? { ...s, status, updatedAtMs: Date.now() } : s))
        );
      } catch {
        setCloudSyncNotice('Gagal memperbarui status sesi');
      }
    },
    []
  );

  const handleDeleteSavedSession = useCallback(
    async (sessionId: string) => {
      try {
        await deleteSessionFromCloud(sessionId);
        if (activeSessionId === sessionId) {
          clearPendingSyncTimers();
          setActiveSessionId(null);
          setCloudSyncNotice(null);
        }
        setSavedSessions((prev) => prev.filter((s) => s.id !== sessionId));
      } catch {
        setCloudSyncNotice('Gagal menghapus sesi');
      }
    },
    [activeSessionId, clearPendingSyncTimers]
  );

  const handleConfigChange = useCallback(
    (next: PhotographerConfig) => {
      setConfig(next);
      if (activeSessionId && isAdmin && user) {
        setCloudSyncNotice('Menyimpan perubahan...');
        if (detailsTimerRef.current) clearTimeout(detailsTimerRef.current);
        const targetSessionId = activeSessionId;
        detailsTimerRef.current = setTimeout(async () => {
          try {
            await updateSessionDetailsInCloud(targetSessionId, next);
            setSavedSessions((prev) =>
              prev.map((s) =>
                s.id === targetSessionId
                  ? {
                      ...s,
                      clientName: next.clientName || 'Klien',
                      sessionTitle: next.sessionTitle || 'Sesi Sortir Foto',
                      sourceLink: next.sourceLink,
                      maxQuota: next.maxQuota,
                      generalNotes: next.generalNotes,
                      updatedAtMs: Date.now(),
                    }
                  : s
              )
            );
            setCloudSyncNotice('Tersimpan di cloud');
          } catch {
            setCloudSyncNotice('Gagal sinkronisasi data sesi');
          }
        }, 1200);
      }
    },
    [activeSessionId, isAdmin, user]
  );

  const handleImportLink = useCallback(
    async (rawUrl: string, append: boolean) => {
      setIsImporting(true);
      setImportError(null);
      setImportStatus(null);

      try {
        const res = await fetch('/api/import-link', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: rawUrl }),
        });

        const data = (await res.json()) as ImportApiResponse;
        if (!res.ok || data.error) {
          setImportError(data.error || 'Gagal memuat foto dari tautan tersebut.');
          return;
        }

        const importedItems: PhotoItem[] = (data.photos || []).map((item) => ({
          id: item.id,
          filename: item.filename,
          url: item.url,
          sizeBytes: item.sizeBytes || 0,
          width: item.width,
          height: item.height,
          status: 'unreviewed',
          note: '',
          isSample: false,
          source: item.source,
          sourceUrl: item.sourceUrl,
        }));

        if (importedItems.length === 0) {
          setImportError('Tidak ditemukan file foto pada tautan tersebut.');
          return;
        }

        const prevPhotos = photosRef.current;
        const base = append && !prevPhotos.every((p) => p.isSample) ? prevPhotos : [];
        const existingIds = new Set(base.map((p) => p.id));
        const uniqueNew = importedItems.filter((item) => !existingIds.has(item.id));
        const merged = [...base, ...uniqueNew];

        const nextConfig: PhotographerConfig = {
          ...config,
          sourceLink: rawUrl.trim(),
          sessionTitle:
            !append && data.title
              ? data.title
              : config.sessionTitle || data.title || 'Sesi Sortir Foto Klien',
        };

        setPhotos(merged);
        setConfig(nextConfig);

        if (merged.length > 0 && (!append || prevPhotos.every((p) => p.isSample))) {
          setFocusedId(merged[0].id);
        }

        // If replacing gallery with a brand new link, detach previous saved session ID so old client data is never overwritten accidentally
        if (!append) {
          clearPendingSyncTimers();
          setActiveSessionId(null);
          setCloudSyncNotice(null);
        } else if (activeSessionId && isAdmin && user) {
          try {
            const { sessionId, photosWithDbIds } = await saveFullSessionToCloud(
              user.uid,
              activeSessionId,
              nextConfig,
              merged
            );
            setActiveSessionId(sessionId);
            setPhotos(photosWithDbIds);
            await refreshSavedSessions();
            setCloudSyncNotice('Tersimpan di cloud');
          } catch {
            setCloudSyncNotice('Gagal sinkronisasi foto tambahan');
          }
        }

        const sourceLabel = data.source === 'google-drive' ? 'Google Drive' : 'Google Foto';
        setImportStatus(`Berhasil memuat ${importedItems.length} foto dari ${sourceLabel}.`);
        setActiveFilter('all');
        setActiveSection('gallery');
      } catch {
        setImportError('Terjadi kendala koneksi saat membaca tautan. Coba lagi.');
      } finally {
        setIsImporting(false);
      }
    },
    [config, activeSessionId, isAdmin, user, clearPendingSyncTimers, refreshSavedSessions]
  );

  const handleClearAll = useCallback(() => {
    clearPendingSyncTimers();
    setActiveSessionId(null);
    setPhotos([]);
    setFocusedId(null);
    setLightboxId(null);
    setImportError(null);
    setImportStatus(null);
    setCloudSyncNotice(null);
  }, [clearPendingSyncTimers]);

  const handleRestoreSample = useCallback(() => {
    clearPendingSyncTimers();
    setActiveSessionId(null);
    setPhotos(SAMPLE_PHOTOS);
    setFocusedId(SAMPLE_PHOTOS[0]?.id ?? null);
    setActiveFilter('all');
    setSearchQuery('');
    setImportError(null);
    setImportStatus(null);
    setCloudSyncNotice(null);
  }, [clearPendingSyncTimers]);

  const handleStatusChange = useCallback(
    (id: string, status: CullStatus) => {
      const nextPhotos = photosRef.current.map((p) => (p.id === id ? { ...p, status } : p));
      setPhotos(nextPhotos);

      if (activeSessionId && isAdmin && user) {
        setCloudSyncNotice('Menyimpan...');
        syncPhotoChangesToCloud(activeSessionId, id, { status }, nextPhotos)
          .then(() => {
            setCloudSyncNotice('Tersimpan di cloud');
            const printCount = nextPhotos.filter((p) => p.status === 'print').length;
            const pickCount = nextPhotos.filter((p) => p.status === 'pick').length;
            setSavedSessions((prev) =>
              prev.map((s) =>
                s.id === activeSessionId
                  ? {
                      ...s,
                      printCount,
                      pickCount,
                      selectedCount: printCount + pickCount,
                      updatedAtMs: Date.now(),
                    }
                  : s
              )
            );
          })
          .catch(() => {
            setCloudSyncNotice('Gagal sinkronisasi status');
          });
      }
    },
    [activeSessionId, isAdmin, user]
  );

  const handleNoteChange = useCallback(
    (id: string, note: string) => {
      const nextPhotos = photosRef.current.map((p) => (p.id === id ? { ...p, note } : p));
      setPhotos(nextPhotos);

      if (activeSessionId && isAdmin && user) {
        setCloudSyncNotice('Menyimpan catatan...');
        if (noteTimersRef.current[id]) clearTimeout(noteTimersRef.current[id]);
        const targetSessionId = activeSessionId;
        noteTimersRef.current[id] = setTimeout(async () => {
          try {
            await syncPhotoChangesToCloud(targetSessionId, id, { note }, photosRef.current);
            setCloudSyncNotice('Tersimpan di cloud');
          } catch {
            setCloudSyncNotice('Gagal menyimpan catatan');
          }
        }, 1200);
      }
    },
    [activeSessionId, isAdmin, user]
  );

  const counts = useMemo<Record<FilterTab, number>>(() => {
    let pick = 0;
    let print = 0;
    let unreviewed = 0;
    let skip = 0;

    for (const p of photos) {
      if (p.status === 'pick') pick += 1;
      else if (p.status === 'print') print += 1;
      else if (p.status === 'skip') skip += 1;
      else unreviewed += 1;
    }

    return {
      all: photos.length,
      selected: pick + print,
      pick,
      print,
      unreviewed,
      skip,
    };
  }, [photos]);

  const filteredPhotos = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = photos.filter((photo) => {
      if (activeFilter === 'selected' && photo.status !== 'pick' && photo.status !== 'print') {
        return false;
      }
      if (activeFilter === 'pick' && photo.status !== 'pick') return false;
      if (activeFilter === 'print' && photo.status !== 'print') return false;
      if (activeFilter === 'unreviewed' && photo.status !== 'unreviewed') return false;
      if (activeFilter === 'skip' && photo.status !== 'skip') return false;

      if (
        query &&
        !photo.filename.toLowerCase().includes(query) &&
        !photo.note.toLowerCase().includes(query)
      ) {
        return false;
      }
      return true;
    });

    const statusRank: Record<CullStatus, number> = {
      print: 0,
      pick: 1,
      unreviewed: 2,
      skip: 3,
    };

    return [...filtered].sort((a, b) => {
      if (sortMode === 'name-asc') {
        return a.filename.localeCompare(b.filename, undefined, { numeric: true, sensitivity: 'base' });
      }
      if (sortMode === 'name-desc') {
        return b.filename.localeCompare(a.filename, undefined, { numeric: true, sensitivity: 'base' });
      }
      const diff = statusRank[a.status] - statusRank[b.status];
      return diff !== 0
        ? diff
        : a.filename.localeCompare(b.filename, undefined, { numeric: true, sensitivity: 'base' });
    });
  }, [photos, activeFilter, searchQuery, sortMode]);

  const handleBatchSelectVisible = useCallback(() => {
    const visibleIds = new Set(filteredPhotos.map((p) => p.id));
    const updates: Array<{ id: string; status: CullStatus }> = [];
    const nextPhotos = photosRef.current.map((p) => {
      if (visibleIds.has(p.id) && p.status !== 'print' && p.status !== 'pick') {
        updates.push({ id: p.id, status: 'pick' });
        return { ...p, status: 'pick' as CullStatus };
      }
      return p;
    });

    setPhotos(nextPhotos);

    if (activeSessionId && isAdmin && user && updates.length > 0) {
      setCloudSyncNotice('Menyimpan pilihan...');
      syncBatchPhotoStatusesToCloud(activeSessionId, updates, nextPhotos)
        .then(() => {
          setCloudSyncNotice('Tersimpan di cloud');
          refreshSavedSessions();
        })
        .catch(() => setCloudSyncNotice('Gagal sinkronisasi massal'));
    }
  }, [filteredPhotos, activeSessionId, isAdmin, user, refreshSavedSessions]);

  const handleResetStatuses = useCallback(() => {
    const updates: Array<{ id: string; status: CullStatus }> = [];
    const nextPhotos = photosRef.current.map((p) => {
      if (p.status !== 'unreviewed') {
        updates.push({ id: p.id, status: 'unreviewed' });
      }
      return { ...p, status: 'unreviewed' as CullStatus };
    });

    setPhotos(nextPhotos);

    if (activeSessionId && isAdmin && user && updates.length > 0) {
      setCloudSyncNotice('Mereset pilihan...');
      syncBatchPhotoStatusesToCloud(activeSessionId, updates, nextPhotos)
        .then(() => {
          setCloudSyncNotice('Tersimpan di cloud');
          refreshSavedSessions();
        })
        .catch(() => setCloudSyncNotice('Gagal reset di cloud'));
    }
  }, [activeSessionId, isAdmin, user, refreshSavedSessions]);

  const handleSentToPhotographer = useCallback(() => {
    if (activeSessionId && isAdmin && user) {
      handleSessionStatusChange(activeSessionId, 'sent');
    }
  }, [activeSessionId, isAdmin, user, handleSessionStatusChange]);

  // Grid keyboard shortcuts when no modal/lightbox is active
  useEffect(() => {
    if (
      activeSection !== 'gallery' ||
      lightboxId !== null ||
      isSendModalOpen ||
      isShortcutsOpen ||
      filteredPhotos.length === 0
    ) {
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      if (isTyping) return;

      const currentIdx = filteredPhotos.findIndex((p) => p.id === focusedId);
      const activePhoto = currentIdx >= 0 ? filteredPhotos[currentIdx] : filteredPhotos[0];

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        const nextIdx = currentIdx < 0 ? 0 : Math.min(filteredPhotos.length - 1, currentIdx + 1);
        setFocusedId(filteredPhotos[nextIdx].id);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const prevIdx = currentIdx <= 0 ? 0 : currentIdx - 1;
        setFocusedId(filteredPhotos[prevIdx].id);
      } else if ((e.key === ' ' || e.key === 'Enter') && activePhoto) {
        if (target?.tagName === 'BUTTON') return;
        e.preventDefault();
        setLightboxId(activePhoto.id);
      } else if ((e.key.toLowerCase() === 'p' || e.key === '1') && activePhoto) {
        e.preventDefault();
        handleStatusChange(activePhoto.id, activePhoto.status === 'pick' ? 'unreviewed' : 'pick');
      } else if ((e.key.toLowerCase() === 'f' || e.key === '2') && activePhoto) {
        e.preventDefault();
        handleStatusChange(activePhoto.id, activePhoto.status === 'print' ? 'unreviewed' : 'print');
      } else if ((e.key.toLowerCase() === 'x' || e.key === '3') && activePhoto) {
        e.preventDefault();
        handleStatusChange(activePhoto.id, activePhoto.status === 'skip' ? 'unreviewed' : 'skip');
      } else if ((e.key === '0' || e.key.toLowerCase() === 'u') && activePhoto) {
        e.preventDefault();
        handleStatusChange(activePhoto.id, 'unreviewed');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeSection,
    lightboxId,
    isSendModalOpen,
    isShortcutsOpen,
    filteredPhotos,
    focusedId,
    handleStatusChange,
  ]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F8F7] text-[#141413] relative">
      <TopBar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        onOpenSendModal={() => setIsSendModalOpen(true)}
        selectedCount={counts.selected}
        isAdmin={isAdmin}
        savedSessionCount={savedSessions.length}
      />

      <main className="flex-1">
        {activeSection === 'gallery' && (
          <>
            <SessionHeroBar
              config={config}
              totalPhotos={photos.length}
              selectedCount={counts.selected}
              printCount={counts.print}
              pickCount={counts.pick}
              hasSampleOnly={hasSampleOnly}
              isImporting={isImporting}
              importError={importError}
              importStatus={importStatus}
              isAdmin={isAdmin}
              activeSessionId={activeSessionId}
              isSavingCloud={isSavingCloud}
              cloudSyncNotice={cloudSyncNotice}
              onImportLink={handleImportLink}
              onClearAll={handleClearAll}
              onRestoreSample={handleRestoreSample}
              onEditPhotographer={() => setActiveSection('photographer')}
              onSaveToCloud={handleSaveCurrentSession}
              onOpenSessions={() => setActiveSection('sessions')}
              onOpenAdminLogin={() => setActiveSection('admin')}
            />

            <FilterToolbar
              activeFilter={activeFilter}
              onFilterChange={setActiveFilter}
              counts={counts}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              sortMode={sortMode}
              onSortChange={setSortMode}
              density={density}
              onDensityChange={setDensity}
              visibleCount={filteredPhotos.length}
              onBatchSelectVisible={handleBatchSelectVisible}
              onResetStatuses={handleResetStatuses}
              onOpenShortcuts={() => setIsShortcutsOpen(true)}
            />

            <PhotoGrid
              photos={filteredPhotos}
              totalCount={photos.length}
              density={density}
              focusedId={focusedId}
              isImporting={isImporting}
              importError={importError}
              importStatus={importStatus}
              onFocus={setFocusedId}
              onStatusChange={handleStatusChange}
              onNoteChange={handleNoteChange}
              onOpenLightbox={setLightboxId}
              onImportLink={handleImportLink}
              onResetFilters={() => {
                setActiveFilter('all');
                setSearchQuery('');
              }}
            />
          </>
        )}

        {activeSection === 'list' && (
          <FilenameListSection
            photos={photos}
            config={config}
            formatOptions={formatOptions}
            onFormatOptionsChange={setFormatOptions}
            onStatusChange={handleStatusChange}
            onNoteChange={handleNoteChange}
            onOpenSendModal={() => setIsSendModalOpen(true)}
            onGoToGallery={() => setActiveSection('gallery')}
          />
        )}

        {activeSection === 'sessions' &&
          (user && isAdmin ? (
            <AdminSessionsSection
              sessions={savedSessions}
              activeSessionId={activeSessionId}
              currentPhotoCount={photos.length}
              isLoading={isSessionsLoading}
              isSaving={isSavingCloud}
              onRefresh={refreshSavedSessions}
              onOpenSession={handleOpenSavedSession}
              onSaveCurrentSession={handleSaveCurrentSession}
              onCreateNewBlank={handleCreateNewBlank}
              onStatusChange={handleSessionStatusChange}
              onDeleteSession={handleDeleteSavedSession}
            />
          ) : (
            <AdminLoginView
              authReady={authReady}
              user={user}
              isAdmin={isAdmin}
              isSigningIn={isSigningIn}
              authError={authError}
              onGoogleLogin={handleGoogleLogin}
              onLogout={handleLogout}
              onGoToSessions={() => setActiveSection('sessions')}
              onGoToPhotographerSettings={() => setActiveSection('photographer')}
            />
          ))}

        {activeSection === 'photographer' && (
          <PhotographerSettingsSection
            config={config}
            onChange={handleConfigChange}
            onGoToGallery={() => setActiveSection('gallery')}
            onOpenSendModal={() => setIsSendModalOpen(true)}
            isAdmin={isAdmin}
            isSavingCloud={isSavingCloud}
            onSaveCloudProfile={handleSaveCloudProfile}
          />
        )}

        {activeSection === 'admin' && (
          <AdminLoginView
            authReady={authReady}
            user={user}
            isAdmin={isAdmin}
            isSigningIn={isSigningIn}
            authError={authError}
            onGoogleLogin={handleGoogleLogin}
            onLogout={handleLogout}
            onGoToSessions={() => setActiveSection('sessions')}
            onGoToPhotographerSettings={() => setActiveSection('photographer')}
          />
        )}
      </main>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-[#E5E5E2] bg-white mt-12">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#5C5C58]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[#141413]">RonaSort</span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-[#15803D]">Gratis 100% tanpa biaya langganan</span>
            <span aria-hidden="true">·</span>
            <span>Sortir foto klien dari Google Drive &amp; Google Foto</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveSection('photographer')}
              className="hover:text-[#141413] hover:underline"
            >
              Kontak Tukang Foto
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('list')}
              className="hover:text-[#141413] hover:underline"
            >
              Lihat Daftar File ({counts.selected})
            </button>
            <button
              type="button"
              onClick={() => setIsSendModalOpen(true)}
              className="font-medium text-[#2563EB] hover:underline"
            >
              Kirim ke Tukang Foto
            </button>
          </div>
        </div>
      </footer>

      {/* Modals */}
      <LightboxModal
        photos={filteredPhotos}
        currentId={lightboxId}
        onClose={() => setLightboxId(null)}
        onSelectPhoto={(id) => {
          setLightboxId(id);
          setFocusedId(id);
        }}
        onStatusChange={handleStatusChange}
        onNoteChange={handleNoteChange}
      />

      <SendToPhotographerModal
        isOpen={isSendModalOpen}
        onClose={() => setIsSendModalOpen(false)}
        photos={photos}
        config={config}
        onConfigChange={handleConfigChange}
        formatOptions={formatOptions}
        onFormatOptionsChange={setFormatOptions}
        onSentToPhotographer={handleSentToPhotographer}
      />

      <ShortcutsModal
        isOpen={isShortcutsOpen}
        onClose={() => setIsShortcutsOpen(false)}
      />
    </div>
  );
}
