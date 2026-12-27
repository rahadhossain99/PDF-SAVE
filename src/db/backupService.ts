import { CustomChapterRecord, PdfDocumentMeta, UserPreferences } from '../types';
import {
  clearAllVaultData,
  getAllCustomChapters,
  getAllPdfMetadata,
  getPdfBlob,
  saveCustomChapter,
  savePdfDocument,
  updatePdfMetadata
} from './indexedDb';
import {
  isRunningInAndroidApk,
  saveBackupJsonToAndroidDownloads
} from '../services/nativeBridge';

export interface FullBackupPayloadV2 {
  app: 'oddhay-hsc-pdf-pwa';
  version: 2;
  exportedAt: string;
  prefs: UserPreferences;
  documents: PdfDocumentMeta[];
  customChapters: CustomChapterRecord[];
  pdfBinaries: Record<string, string>;
}

export interface BackupExportResult {
  fileName: string;
  docCount: number;
  chapterCount: number;
  savedToAndroidDownloads: boolean;
}

export interface BackupRestoreResult {
  restoredDocs: number;
  restoredWithFiles: number;
  restoredChapters: number;
  restoredPrefs: Partial<UserPreferences> | null;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const step = 0x8000;
  const chunks: string[] = [];
  for (let i = 0; i < bytes.length; i += step) {
    const slice = bytes.subarray(i, Math.min(i + step, bytes.length));
    chunks.push(String.fromCharCode(...slice));
  }
  return btoa(chunks.join(''));
}

function base64ToBlob(base64: string, mimeType = 'application/pdf'): Blob {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

/**
 * Exports a complete v2 JSON backup containing all PDF metadata, custom chapters,
 * preferences, and embedded PDF binaries. On Android APK, streams directly into
 * public Downloads folder via MediaStore.
 */
export async function exportFullBackupJson(prefs: UserPreferences): Promise<BackupExportResult> {
  const [docs, customChapters] = await Promise.all([
    getAllPdfMetadata(),
    getAllCustomChapters()
  ]);

  const pdfBinaries: Record<string, string> = {};
  for (const doc of docs) {
    try {
      const blob = await getPdfBlob(doc.id);
      if (blob) {
        const buf = await blob.arrayBuffer();
        pdfBinaries[doc.id] = arrayBufferToBase64(buf);
      }
    } catch {
      // Skip unreadable blob without failing entire export
    }
    // Yield between PDFs so UI stays responsive during large exports
    await new Promise<void>((r) => setTimeout(r, 0));
  }

  const payload: FullBackupPayloadV2 = {
    app: 'oddhay-hsc-pdf-pwa',
    version: 2,
    exportedAt: new Date().toISOString(),
    prefs,
    documents: docs,
    customChapters,
    pdfBinaries
  };

  const jsonStr = JSON.stringify(payload);
  const now = new Date();
  const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const fileName = `oddhay-backup-${dateStr}.json`;

  if (isRunningInAndroidApk()) {
    const savedName = await saveBackupJsonToAndroidDownloads(fileName, jsonStr);
    if (!savedName) {
      throw new Error('Android Downloads save failed');
    }
    return {
      fileName: savedName,
      docCount: docs.length,
      chapterCount: customChapters.length,
      savedToAndroidDownloads: true
    };
  }

  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);

  return {
    fileName,
    docCount: docs.length,
    chapterCount: customChapters.length,
    savedToAndroidDownloads: false
  };
}

/**
 * Restores all PDFs (with binaries), custom chapters, and settings from an Oddhay JSON backup file.
 */
export async function restoreFullBackupJson(file: File): Promise<BackupRestoreResult> {
  const text = await file.text();
  let parsed: Partial<FullBackupPayloadV2>;
  try {
    parsed = JSON.parse(text) as Partial<FullBackupPayloadV2>;
  } catch {
    throw new Error('সঠিক JSON ব্যাকআপ ফাইল নয়।');
  }

  if (
    parsed.app !== 'oddhay-hsc-pdf-pwa' ||
    !Array.isArray(parsed.documents) ||
    !Array.isArray(parsed.customChapters)
  ) {
    throw new Error('এটি অধ্যায় অ্যাপের বৈধ ব্যাকআপ ফাইল নয়।');
  }

  await clearAllVaultData();

  for (const ch of parsed.customChapters) {
    if (ch && ch.id && ch.subjectId && ch.titleBn) {
      await saveCustomChapter(ch);
    }
  }

  const binaries = parsed.pdfBinaries || {};
  let restoredDocs = 0;
  let restoredWithFiles = 0;

  for (const doc of parsed.documents) {
    if (!doc || !doc.id || !doc.subjectId) continue;
    const b64 = binaries[doc.id];
    if (typeof b64 === 'string' && b64.length > 0) {
      const pdfBlob = base64ToBlob(b64, 'application/pdf');
      await savePdfDocument(doc, pdfBlob);
      restoredWithFiles += 1;
    } else {
      await updatePdfMetadata(doc);
    }
    restoredDocs += 1;
  }

  const restoredPrefs =
    parsed.prefs && typeof parsed.prefs === 'object' ? parsed.prefs : null;

  return {
    restoredDocs,
    restoredWithFiles,
    restoredChapters: parsed.customChapters.length,
    restoredPrefs
  };
}

/** Legacy alias kept for compatibility */
export async function exportLibraryIndexJson(): Promise<void> {
  const [docs, customChapters] = await Promise.all([
    getAllPdfMetadata(),
    getAllCustomChapters()
  ]);
  const payload = {
    app: 'oddhay-hsc-pdf-pwa',
    version: 1,
    exportedAt: new Date().toISOString(),
    totalPdfs: docs.length,
    customChapters,
    documents: docs
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `oddhay-library-index-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
