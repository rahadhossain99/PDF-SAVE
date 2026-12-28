import { PdfDocumentMeta } from '../types';
import { getPdfBlob } from '../db/indexedDb';
import { sanitizePdfFileName } from '../utils/bengali';
import {
  isRunningInAndroidApk,
  openPdfInAppReaderNatively,
  openPdfInGoogleDriveNatively,
  openPdfNativelyInAndroid,
  openUrlNativelyInAndroid,
  savePdfToAndroidDownloads
} from './nativeBridge';

export type ExternalOpenMode = 'drive-direct' | 'other-app' | 'drive-link';

export type AttachedLinkKind = 'youtube' | 'drive' | 'web' | null;

export interface ExternalOpenOutcome {
  ok: boolean;
  method: 'android-drive' | 'android-native' | 'drive-url' | 'web-share-file' | 'blob-tab' | 'download';
  messageBn: string;
}

export function normalizeGoogleDriveUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (!/^https?:\/\//i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

/**
 * Automatically detects whether an attached URL points to YouTube, Google Drive, or another web link.
 * Works seamlessly on both newly saved links and legacy driveUrl entries / JSON backups.
 */
export function detectAttachedLinkKind(rawUrl?: string | null): AttachedLinkKind {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return null;
  try {
    const normalized = normalizeGoogleDriveUrl(trimmed);
    const host = new URL(normalized).hostname.toLowerCase().replace(/^www\./, '');
    if (
      host === 'youtu.be' ||
      host === 'youtube.com' ||
      host.endsWith('.youtube.com') ||
      host === 'youtube-nocookie.com' ||
      host.endsWith('.youtube-nocookie.com')
    ) {
      return 'youtube';
    }
    if (
      host === 'drive.google.com' ||
      host === 'docs.google.com' ||
      host.endsWith('.drive.google.com')
    ) {
      return 'drive';
    }
    return 'web';
  } catch {
    const lower = trimmed.toLowerCase();
    if (lower.includes('youtube.com') || lower.includes('youtu.be')) return 'youtube';
    if (lower.includes('drive.google.com') || lower.includes('docs.google.com')) return 'drive';
    return 'web';
  }
}

export async function openPdfInNativeAppReader(doc: PdfDocumentMeta): Promise<boolean> {
  if (!isRunningInAndroidApk()) return false;
  return openPdfInAppReaderNatively(doc.id, doc.title || doc.fileName, () => getPdfBlob(doc.id));
}

export async function openPdfInGoogleDriveOrExternalApp(
  doc: PdfDocumentMeta,
  mode: ExternalOpenMode = 'drive-direct'
): Promise<ExternalOpenOutcome> {
  if (mode === 'drive-link' && doc.driveUrl.trim()) {
    const url = normalizeGoogleDriveUrl(doc.driveUrl);
    const linkKind = detectAttachedLinkKind(doc.driveUrl);
    const openMsg =
      linkKind === 'youtube'
        ? 'YouTube-এ ওপেন করা হয়েছে।'
        : linkKind === 'drive'
          ? 'Google Drive-এ ওপেন করা হয়েছে।'
          : 'সংযুক্ত লিংক ওপেন করা হয়েছে।';

    if (isRunningInAndroidApk() && openUrlNativelyInAndroid(url)) {
      return {
        ok: true,
        method: 'drive-url',
        messageBn: openMsg
      };
    }
    window.open(url, '_blank', 'noopener,noreferrer');
    return {
      ok: true,
      method: 'drive-url',
      messageBn: openMsg
    };
  }

  const safeName = sanitizePdfFileName(doc.title || doc.fileName);

  // Priority 1: Native Android APK FileProvider -> Direct Google Drive or App Chooser
  if (isRunningInAndroidApk()) {
    if (mode === 'drive-direct') {
      const openedDrive = await openPdfInGoogleDriveNatively(doc.id, safeName, () =>
        getPdfBlob(doc.id)
      );
      if (openedDrive) {
        return {
          ok: true,
          method: 'android-drive',
          messageBn: 'Google Drive PDF Viewer-এ ওপেন হচ্ছে...'
        };
      }
    }
    const openedOther = await openPdfNativelyInAndroid(doc.id, safeName, () => getPdfBlob(doc.id));
    if (openedOther) {
      return {
        ok: true,
        method: 'android-native',
        messageBn: 'অন্য পিডিএফ অ্যাপ নির্বাচন করুন।'
      };
    }
  }

  const blob = await getPdfBlob(doc.id);
  if (!blob) {
    if (doc.driveUrl.trim()) {
      window.open(normalizeGoogleDriveUrl(doc.driveUrl), '_blank', 'noopener,noreferrer');
      return {
        ok: true,
        method: 'drive-url',
        messageBn: 'সংযুক্ত লিংক ওপেন করা হয়েছে।'
      };
    }
    return {
      ok: false,
      method: 'download',
      messageBn: 'পিডিএফ ফাইলটি লোকাল স্টোরেজে পাওয়া যায়নি।'
    };
  }

  const pdfFile = new File([blob], safeName, { type: 'application/pdf' });

  // Priority 2: Web Share API Level 2 (PWA / Mobile Chrome)
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [pdfFile] })) {
        await navigator.share({
          title: doc.title,
          text: `${doc.title} — অধ্যায় HSC PDF লাইব্রেরি`,
          files: [pdfFile]
        });
        return {
          ok: true,
          method: 'web-share-file',
          messageBn: 'গুগল ড্রাইভ বা অন্য অ্যাপে পাঠানোর মেনু খোলা হয়েছে।'
        };
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return {
          ok: true,
          method: 'web-share-file',
          messageBn: 'শেয়ার বাতিল করা হয়েছে।'
        };
      }
    }
  }

  // Fallback 1: Direct Blob URL tab
  const blobUrl = URL.createObjectURL(blob);
  const opened = window.open(blobUrl, '_blank', 'noopener,noreferrer');
  if (opened) {
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    return {
      ok: true,
      method: 'blob-tab',
      messageBn: 'নতুন ট্যাবে পিডিএফ ওপেন করা হয়েছে।'
    };
  }

  // Fallback 2: Download
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = safeName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 10_000);

  return {
    ok: true,
    method: 'download',
    messageBn: 'পিডিএফ ডাউনলোড শুরু হয়েছে—নোটিফিকেশনে ট্যাপ করে Google Drive-এ খুলুন।'
  };
}

export async function openPdfInNewTab(doc: PdfDocumentMeta): Promise<boolean> {
  if (isRunningInAndroidApk()) {
    const safeName = sanitizePdfFileName(doc.title || doc.fileName);
    return openPdfNativelyInAndroid(doc.id, safeName, () => getPdfBlob(doc.id));
  }
  const blob = await getPdfBlob(doc.id);
  if (!blob) return false;
  const blobUrl = URL.createObjectURL(blob);
  const win = window.open(blobUrl, '_blank', 'noopener,noreferrer');
  if (!win) {
    const a = document.createElement('a');
    a.href = blobUrl;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
  setTimeout(() => URL.revokeObjectURL(blobUrl), 90_000);
  return true;
}

export async function downloadPdfToDevice(doc: PdfDocumentMeta): Promise<{ ok: boolean; savedFileName?: string }> {
  const safeName = sanitizePdfFileName(doc.title || doc.fileName);

  // Inside Android APK: save directly into public Downloads folder via MediaStore
  if (isRunningInAndroidApk()) {
    const savedName = await savePdfToAndroidDownloads(doc.id, safeName, () => getPdfBlob(doc.id));
    if (savedName) {
      return { ok: true, savedFileName: savedName };
    }
    return { ok: false };
  }

  const blob = await getPdfBlob(doc.id);
  if (!blob) return { ok: false };
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = safeName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 8000);
  return { ok: true, savedFileName: safeName };
}
