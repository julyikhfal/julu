import { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { CullStatus, PhotographerConfig, PhotoItem, PhotoSource } from '../types/photo';

export type SessionStatus = 'draft' | 'active' | 'sent';

export interface SavedSessionSummary {
  id: string;
  ownerId: string;
  clientName: string;
  sessionTitle: string;
  sourceType: PhotoSource | 'mixed';
  sourceLink: string;
  maxQuota: number;
  generalNotes: string;
  status: SessionStatus;
  totalPhotos: number;
  selectedCount: number;
  printCount: number;
  pickCount: number;
  createdAtMs: number;
  updatedAtMs: number;
}

const BOOTSTRAPPED_ADMIN_EMAIL = 'cetakfotooo17@gmail.com';

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `item_${Date.now()}`;
}

function clampStr(raw: string | undefined, max: number): string {
  return (raw || '').trim().slice(0, max);
}

function timestampToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof (val as { toMillis?: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

export async function verifyAdminAccess(user: User): Promise<boolean> {
  if (!user.emailVerified) return false;
  if (user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL) {
    try {
      const adminRef = doc(db, 'admins', user.uid);
      const snap = await getDoc(adminRef);
      if (!snap.exists()) {
        await setDoc(adminRef, {
          uid: user.uid,
          email: clampStr(user.email, 200),
          displayName: clampStr(user.displayName || 'Admin Studio', 120),
          role: 'admin',
          createdAt: serverTimestamp(),
        });
      }
    } catch {
      // Bootstrapped email still passes rules even if admin doc write is skipped
    }
    return true;
  }

  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists() && snap.data()?.role === 'admin';
  } catch {
    return false;
  }
}

export async function loadStudioProfile(
  uid: string
): Promise<Partial<PhotographerConfig> | null> {
  const path = `studioProfiles/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'studioProfiles', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      studioName: typeof data.studioName === 'string' ? data.studioName : '',
      photographerName: typeof data.photographerName === 'string' ? data.photographerName : '',
      whatsappNumber: typeof data.whatsappNumber === 'string' ? data.whatsappNumber : '',
      email: typeof data.email === 'string' ? data.email : '',
      maxQuota: typeof data.defaultQuota === 'number' ? data.defaultQuota : 20,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveStudioProfile(
  uid: string,
  config: PhotographerConfig
): Promise<void> {
  const path = `studioProfiles/${uid}`;
  try {
    await setDoc(doc(db, 'studioProfiles', uid), {
      ownerId: uid,
      studioName: clampStr(config.studioName, 120),
      photographerName: clampStr(config.photographerName, 120),
      whatsappNumber: clampStr(config.whatsappNumber, 30),
      email: clampStr(config.email, 200),
      defaultQuota: Math.max(0, Math.min(5000, Math.round(config.maxQuota || 0))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listSavedSessions(uid?: string): Promise<SavedSessionSummary[]> {
  const path = 'sessions';
  const ownerId = uid || auth.currentUser?.uid;
  if (!ownerId) return [];
  try {
    const q = query(collection(db, path), where('ownerId', '==', ownerId), limit(50));
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId || ''),
        clientName: String(data.clientName || ''),
        sessionTitle: String(data.sessionTitle || ''),
        sourceType: (data.sourceType as PhotoSource | 'mixed') || 'sample',
        sourceLink: String(data.sourceLink || ''),
        maxQuota: Number(data.maxQuota || 0),
        generalNotes: String(data.generalNotes || ''),
        status: (data.status as SessionStatus) || 'active',
        totalPhotos: Number(data.totalPhotos || 0),
        selectedCount: Number(data.selectedCount || 0),
        printCount: Number(data.printCount || 0),
        pickCount: Number(data.pickCount || 0),
        createdAtMs: timestampToMs(data.createdAt),
        updatedAtMs: timestampToMs(data.updatedAt),
      };
    });
    return rows.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadSessionWithPhotos(
  sessionId: string,
  uid?: string
): Promise<{
  session: SavedSessionSummary;
  photos: PhotoItem[];
} | null> {
  const sessionPath = `sessions/${sessionId}`;
  const ownerId = uid || auth.currentUser?.uid;
  if (!ownerId) return null;
  try {
    const sessionSnap = await getDoc(doc(db, 'sessions', sessionId));
    if (!sessionSnap.exists()) return null;
    const data = sessionSnap.data();

    const photosPath = `sessions/${sessionId}/photos`;
    const photosSnap = await getDocs(
      query(collection(db, photosPath), where('ownerId', '==', ownerId), limit(500))
    );

    const photosWithOrder = photosSnap.docs.map((pDoc) => {
      const p = pDoc.data();
      return {
        orderIndex: Number(p.orderIndex || 0),
        item: {
          id: pDoc.id,
          filename: String(p.filename || ''),
          url: String(p.url || ''),
          sizeBytes: Number(p.sizeBytes || 0),
          source: (p.source as PhotoSource) || 'sample',
          sourceUrl: typeof p.sourceUrl === 'string' ? p.sourceUrl : undefined,
          status: (p.status as CullStatus) || 'unreviewed',
          note: String(p.note || ''),
          isSample: p.source === 'sample',
        } as PhotoItem,
      };
    });
    photosWithOrder.sort((a, b) => a.orderIndex - b.orderIndex);
    const photos = photosWithOrder.map((entry) => entry.item);

    return {
      session: {
        id: sessionSnap.id,
        ownerId: String(data.ownerId || ''),
        clientName: String(data.clientName || ''),
        sessionTitle: String(data.sessionTitle || ''),
        sourceType: (data.sourceType as PhotoSource | 'mixed') || 'sample',
        sourceLink: String(data.sourceLink || ''),
        maxQuota: Number(data.maxQuota || 0),
        generalNotes: String(data.generalNotes || ''),
        status: (data.status as SessionStatus) || 'active',
        totalPhotos: Number(data.totalPhotos || photos.length),
        selectedCount: Number(data.selectedCount || 0),
        printCount: Number(data.printCount || 0),
        pickCount: Number(data.pickCount || 0),
        createdAtMs: timestampToMs(data.createdAt),
        updatedAtMs: timestampToMs(data.updatedAt),
      },
      photos,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, sessionPath);
  }
}

function computeSessionCounters(photos: PhotoItem[]) {
  let printCount = 0;
  let pickCount = 0;
  for (const p of photos) {
    if (p.status === 'print') printCount += 1;
    else if (p.status === 'pick') pickCount += 1;
  }
  return {
    totalPhotos: photos.length,
    printCount,
    pickCount,
    selectedCount: printCount + pickCount,
  };
}

function detectSourceType(photos: PhotoItem[]): PhotoSource | 'mixed' {
  const sources = new Set(photos.map((p) => p.source || 'sample'));
  if (sources.size === 0) return 'sample';
  if (sources.size === 1) return Array.from(sources)[0];
  return 'mixed';
}

export async function saveFullSessionToCloud(
  uid: string,
  existingSessionId: string | null,
  config: PhotographerConfig,
  photos: PhotoItem[],
  status: SessionStatus = 'active'
): Promise<{ sessionId: string; photosWithDbIds: PhotoItem[] }> {
  const requestedId = existingSessionId ? sanitizeId(existingSessionId) : null;
  let sessionId = requestedId || `sesi_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  let sessionPath = `sessions/${sessionId}`;

  try {
    const counters = computeSessionCounters(photos);
    const sourceType = detectSourceType(photos);
    let sessionRef = doc(db, 'sessions', sessionId);

    let existingCreatedAt: unknown = null;
    if (requestedId) {
      const prevSnap = await getDoc(sessionRef);
      if (prevSnap.exists()) {
        if (prevSnap.data().ownerId === uid) {
          existingCreatedAt = prevSnap.data().createdAt;
          // Clean old photos if replacing a session's photo list
          const oldPhotosSnap = await getDocs(
            query(
              collection(db, `sessions/${sessionId}/photos`),
              where('ownerId', '==', uid),
              limit(500)
            )
          );
          if (!oldPhotosSnap.empty) {
            const delDocs = oldPhotosSnap.docs;
            for (let i = 0; i < delDocs.length; i += 400) {
              const delBatch = writeBatch(db);
              delDocs.slice(i, i + 400).forEach((d) => delBatch.delete(d.ref));
              await delBatch.commit();
            }
          }
        } else {
          sessionId = `sesi_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
          sessionPath = `sessions/${sessionId}`;
          sessionRef = doc(db, 'sessions', sessionId);
        }
      }
    }

    const sessionPayload = {
      ownerId: uid,
      clientName: clampStr(config.clientName || 'Klien Baru', 120) || 'Klien Baru',
      sessionTitle: clampStr(config.sessionTitle || 'Sesi Sortir Foto', 160) || 'Sesi Sortir Foto',
      sourceType,
      sourceLink: clampStr(config.sourceLink, 600),
      maxQuota: Math.max(0, Math.min(5000, Math.round(config.maxQuota || 0))),
      generalNotes: clampStr(config.generalNotes, 1000),
      status,
      totalPhotos: counters.totalPhotos,
      selectedCount: counters.selectedCount,
      printCount: counters.printCount,
      pickCount: counters.pickCount,
      createdAt: existingCreatedAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const photosWithDbIds: PhotoItem[] = photos.map((p, idx) => ({
      ...p,
      id: sanitizeId(`${idx + 1}_${p.id}`),
    }));

    // Commit session + first chunk of photos atomically in one batch
    const firstBatch = writeBatch(db);
    firstBatch.set(sessionRef, sessionPayload);

    const firstChunk = photosWithDbIds.slice(0, 380);
    firstChunk.forEach((p, idx) => {
      const pRef = doc(db, 'sessions', sessionId, 'photos', p.id);
      firstBatch.set(pRef, {
        sessionId,
        ownerId: uid,
        filename: clampStr(p.filename, 240) || `foto_${idx + 1}.jpg`,
        url: clampStr(p.url, 1000),
        sizeBytes: Math.max(0, Math.round(p.sizeBytes || 0)),
        source: p.source || 'sample',
        ...(p.sourceUrl ? { sourceUrl: clampStr(p.sourceUrl, 1000) } : {}),
        status: p.status,
        note: clampStr(p.note, 500),
        orderIndex: idx,
        updatedAt: serverTimestamp(),
      });
    });

    await firstBatch.commit();

    // Commit remaining photos if > 380
    for (let i = 380; i < photosWithDbIds.length; i += 400) {
      const nextBatch = writeBatch(db);
      photosWithDbIds.slice(i, i + 400).forEach((p, offset) => {
        const idx = i + offset;
        const pRef = doc(db, 'sessions', sessionId, 'photos', p.id);
        nextBatch.set(pRef, {
          sessionId,
          ownerId: uid,
          filename: clampStr(p.filename, 240) || `foto_${idx + 1}.jpg`,
          url: clampStr(p.url, 1000),
          sizeBytes: Math.max(0, Math.round(p.sizeBytes || 0)),
          source: p.source || 'sample',
          ...(p.sourceUrl ? { sourceUrl: clampStr(p.sourceUrl, 1000) } : {}),
          status: p.status,
          note: clampStr(p.note, 500),
          orderIndex: idx,
          updatedAt: serverTimestamp(),
        });
      });
      await nextBatch.commit();
    }

    return { sessionId, photosWithDbIds };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, sessionPath);
  }
}

export async function syncPhotoChangesToCloud(
  sessionId: string,
  photoId: string,
  patch: { status?: CullStatus; note?: string },
  allPhotos: PhotoItem[]
): Promise<void> {
  const photoPath = `sessions/${sessionId}/photos/${photoId}`;
  try {
    const counters = computeSessionCounters(allPhotos);
    const batch = writeBatch(db);
    const photoUpdate: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.status !== undefined) photoUpdate.status = patch.status;
    if (patch.note !== undefined) photoUpdate.note = clampStr(patch.note, 500);

    batch.update(doc(db, 'sessions', sessionId, 'photos', photoId), photoUpdate);
    batch.update(doc(db, 'sessions', sessionId), {
      totalPhotos: counters.totalPhotos,
      selectedCount: counters.selectedCount,
      printCount: counters.printCount,
      pickCount: counters.pickCount,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, photoPath);
  }
}

export async function syncBatchPhotoStatusesToCloud(
  sessionId: string,
  updates: Array<{ id: string; status: CullStatus }>,
  allPhotos: PhotoItem[]
): Promise<void> {
  if (updates.length === 0) return;
  const sessionPath = `sessions/${sessionId}`;
  try {
    const counters = computeSessionCounters(allPhotos);
    for (let i = 0; i < updates.length; i += 390) {
      const chunk = updates.slice(i, i + 390);
      const batch = writeBatch(db);
      for (const item of chunk) {
        batch.update(doc(db, 'sessions', sessionId, 'photos', item.id), {
          status: item.status,
          updatedAt: serverTimestamp(),
        });
      }
      if (i === 0) {
        batch.update(doc(db, 'sessions', sessionId), {
          totalPhotos: counters.totalPhotos,
          selectedCount: counters.selectedCount,
          printCount: counters.printCount,
          pickCount: counters.pickCount,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, sessionPath);
  }
}

export async function updateSessionStatusInCloud(
  sessionId: string,
  status: SessionStatus
): Promise<void> {
  const path = `sessions/${sessionId}`;
  try {
    await updateDoc(doc(db, 'sessions', sessionId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateSessionDetailsInCloud(
  sessionId: string,
  config: PhotographerConfig
): Promise<void> {
  const path = `sessions/${sessionId}`;
  try {
    await updateDoc(doc(db, 'sessions', sessionId), {
      clientName: clampStr(config.clientName || 'Klien', 120) || 'Klien',
      sessionTitle: clampStr(config.sessionTitle || 'Sesi Sortir Foto', 160) || 'Sesi Sortir Foto',
      sourceLink: clampStr(config.sourceLink, 600),
      maxQuota: Math.max(0, Math.min(5000, Math.round(config.maxQuota || 0))),
      generalNotes: clampStr(config.generalNotes, 1000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSessionFromCloud(sessionId: string, uid?: string): Promise<void> {
  const path = `sessions/${sessionId}`;
  const ownerId = uid || auth.currentUser?.uid;
  if (!ownerId) return;
  try {
    const photosSnap = await getDocs(
      query(
        collection(db, `sessions/${sessionId}/photos`),
        where('ownerId', '==', ownerId),
        limit(500)
      )
    );
    const docs = photosSnap.docs;
    for (let i = 0; i < docs.length; i += 400) {
      const batch = writeBatch(db);
      docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }

    const finalBatch = writeBatch(db);
    finalBatch.delete(doc(db, 'sessions', sessionId));
    await finalBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
