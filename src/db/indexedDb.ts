import { CustomChapterRecord, PdfDocumentMeta, SubjectId } from '../types';
import {
  deletePdfNativelyInAndroid,
  syncPdfBufferToAndroidNative
} from '../services/nativeBridge';

const DB_NAME = 'oddhay_hsc_pdf_vault_v1';
const DB_VERSION = 1;

const STORE_META = 'pdf_metadata';
const STORE_BLOBS = 'pdf_blobs';
const STORE_CHAPTERS = 'custom_chapters';
const META_BACKUP_LS_KEY = 'oddhay_hsc_meta_mirror_v1';

interface StoredPdfBinaryRecord {
  id: string;
  /** Independent raw byte copy so deleting the original file from phone storage never breaks access */
  buffer?: ArrayBuffer;
  mimeType?: string;
  /** Legacy fallback field */
  blob?: Blob;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORE_META)) {
        const metaStore = db.createObjectStore(STORE_META, { keyPath: 'id' });
        metaStore.createIndex('subjectId', 'subjectId', { unique: false });
        metaStore.createIndex('chapterId', 'chapterId', { unique: false });
        metaStore.createIndex('createdAt', 'createdAt', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORE_BLOBS)) {
        db.createObjectStore(STORE_BLOBS, { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains(STORE_CHAPTERS)) {
        const chapStore = db.createObjectStore(STORE_CHAPTERS, { keyPath: 'id' });
        chapStore.createIndex('subjectId', 'subjectId', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('IndexedDB open failed'));
  });

  return dbPromise;
}

function mirrorMetadataToLocalStorage(docs: PdfDocumentMeta[]): void {
  try {
    localStorage.setItem(META_BACKUP_LS_KEY, JSON.stringify(docs));
  } catch {
    // Ignore localStorage quota errors
  }
}

export async function savePdfDocument(meta: PdfDocumentMeta, fileBlob: Blob): Promise<void> {
  await requestPersistentStorage();
  const rawBuffer = await fileBlob.arrayBuffer();
  const standaloneCopy = rawBuffer.slice(0);

  // If running inside Android APK, also mirror to native filesDir/pdfs/<id>.pdf
  syncPdfBufferToAndroidNative(meta.id, standaloneCopy);

  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_META, STORE_BLOBS], 'readwrite');
    tx.objectStore(STORE_META).put(meta);
    tx.objectStore(STORE_BLOBS).put({
      id: meta.id,
      buffer: standaloneCopy,
      mimeType: 'application/pdf'
    } satisfies StoredPdfBinaryRecord);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to save PDF'));
  });

  const all = await getAllPdfMetadata();
  mirrorMetadataToLocalStorage(all);
}

export async function updatePdfMetadata(meta: PdfDocumentMeta): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_META], 'readwrite');
    tx.objectStore(STORE_META).put(meta);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to update PDF metadata'));
  });

  const all = await getAllPdfMetadata();
  mirrorMetadataToLocalStorage(all);
}

/**
 * Batch updates sortOrder for reordered PDFs within a chapter atomically.
 */
export async function updatePdfSortOrders(updates: PdfDocumentMeta[]): Promise<void> {
  if (updates.length === 0) return;
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_META], 'readwrite');
    const store = tx.objectStore(STORE_META);
    for (const item of updates) {
      store.put(item);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to reorder PDFs'));
  });

  const all = await getAllPdfMetadata();
  mirrorMetadataToLocalStorage(all);
}

export async function deletePdfDocument(id: string): Promise<void> {
  deletePdfNativelyInAndroid(id);

  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_META, STORE_BLOBS], 'readwrite');
    tx.objectStore(STORE_META).delete(id);
    tx.objectStore(STORE_BLOBS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to delete PDF'));
  });

  const all = await getAllPdfMetadata();
  mirrorMetadataToLocalStorage(all);
}

export async function getAllPdfMetadata(): Promise<PdfDocumentMeta[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_META], 'readonly');
    const req = tx.objectStore(STORE_META).getAll();
    req.onsuccess = () => {
      const list = (req.result as PdfDocumentMeta[]) || [];
      list.sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt - b.createdAt);
      resolve(list);
    };
    req.onerror = () => reject(req.error || new Error('Failed to load PDF list'));
  });
}

export async function getPdfBlob(id: string): Promise<Blob | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_BLOBS], 'readonly');
    const req = tx.objectStore(STORE_BLOBS).get(id);
    req.onsuccess = () => {
      const rec = req.result as StoredPdfBinaryRecord | undefined;
      if (!rec) {
        resolve(null);
        return;
      }
      if (rec.buffer) {
        resolve(new Blob([rec.buffer], { type: rec.mimeType || 'application/pdf' }));
        return;
      }
      if (rec.blob) {
        resolve(rec.blob);
        return;
      }
      resolve(null);
    };
    req.onerror = () => reject(req.error || new Error('Failed to load PDF binary'));
  });
}

export async function saveCustomChapter(chapter: CustomChapterRecord): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_CHAPTERS], 'readwrite');
    tx.objectStore(STORE_CHAPTERS).put(chapter);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to save custom chapter'));
  });
}

export async function deleteCustomChapter(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_CHAPTERS], 'readwrite');
    tx.objectStore(STORE_CHAPTERS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to delete custom chapter'));
  });
}

export async function getAllCustomChapters(): Promise<CustomChapterRecord[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_CHAPTERS], 'readonly');
    const req = tx.objectStore(STORE_CHAPTERS).getAll();
    req.onsuccess = () => {
      const list = (req.result as CustomChapterRecord[]) || [];
      list.sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
      resolve(list);
    };
    req.onerror = () => reject(req.error || new Error('Failed to load custom chapters'));
  });
}

export async function getStorageQuota(): Promise<{
  quotaBytes: number | null;
  usageBytes: number | null;
}> {
  if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.estimate) {
    try {
      const est = await navigator.storage.estimate();
      return {
        quotaBytes: typeof est.quota === 'number' ? est.quota : null,
        usageBytes: typeof est.usage === 'number' ? est.usage : null
      };
    } catch {
      return { quotaBytes: null, usageBytes: null };
    }
  }
  return { quotaBytes: null, usageBytes: null };
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
    try {
      return await navigator.storage.persist();
    } catch {
      return false;
    }
  }
  return false;
}

export async function clearAllVaultData(): Promise<void> {
  const existing = await getAllPdfMetadata();
  for (const d of existing) {
    deletePdfNativelyInAndroid(d.id);
  }

  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_META, STORE_BLOBS, STORE_CHAPTERS], 'readwrite');
    tx.objectStore(STORE_META).clear();
    tx.objectStore(STORE_BLOBS).clear();
    tx.objectStore(STORE_CHAPTERS).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to clear vault'));
  });
  try {
    localStorage.removeItem(META_BACKUP_LS_KEY);
  } catch {
    // Ignore
  }
}

export function countBySubject(docs: PdfDocumentMeta[]): Record<SubjectId, number> {
  const counts: Record<SubjectId, number> = {
    'bio-1': 0,
    'bio-2': 0,
    'phy-1': 0,
    'phy-2': 0,
    'math-1': 0,
    'math-2': 0,
    'chem-1': 0,
    'chem-2': 0,
    english: 0
  };
  for (const d of docs) {
    if (counts[d.subjectId] !== undefined) {
      counts[d.subjectId] += 1;
    }
  }
  return counts;
}
