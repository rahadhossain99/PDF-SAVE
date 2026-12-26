import { PdfDocumentMeta } from '../types';
import { getPdfBlob } from '../db/indexedDb';
import { sanitizePdfFileName } from '../utils/bengali';

export interface ExternalOpenOutcome {
  ok: boolean;
  method: 'drive-url' | 'web-share-file' | 'blob-tab' | 'download';
  messageBn: string;
}

/**
 * Normalizes a Google Drive link so it opens directly in Drive viewer/app.
 */
export function normalizeGoogleDriveUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (!/^https?:\/\//i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

/**
 * Checks if the current browser supports sharing a real PDF File directly to
 * Google Drive PDF Viewer or any other installed Android/iOS PDF app via Web Share API Level 2.
 */
export function canSharePdfFilesNatively(): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.canShare !== 'function') {
    return false;
  }
  try {
    const probe = new File(['%PDF-1.4'], 'test.pdf', { type: 'application/pdf' });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

/**
 * Opens a saved PDF in Google Drive or any external PDF reader app on the device.
 * Priority:
 * 1. If the user attached a Google Drive URL and prefers Drive URL, open it directly (triggers Google Drive app on Android).
 * 2. Otherwise use Web Share API Level 2 (`navigator.share({ files })`) which opens the native OS chooser
 *    where the user picks Google Drive PDF Viewer, Adobe Acrobat, or any PDF app!
 * 3. Fallback on desktop/unsupported browsers: open direct Blob URL in a new tab or download.
 */
export async function openPdfInGoogleDriveOrExternalApp(
  doc: PdfDocumentMeta,
  preferDriveLink = false
): Promise<ExternalOpenOutcome> {
  if (preferDriveLink && doc.driveUrl.trim()) {
    const url = normalizeGoogleDriveUrl(doc.driveUrl);
    window.open(url, '_blank', 'noopener,noreferrer');
    return {
      ok: true,
      method: 'drive-url',
      messageBn: 'গুগল ড্রাইভ লিংক ওপেন করা হয়েছে।'
    };
  }

  const blob = await getPdfBlob(doc.id);
  if (!blob) {
    if (doc.driveUrl.trim()) {
      window.open(normalizeGoogleDriveUrl(doc.driveUrl), '_blank', 'noopener,noreferrer');
      return {
        ok: true,
        method: 'drive-url',
        messageBn: 'গুগল ড্রাইভ লিংকে পিডিএফ ওপেন করা হয়েছে।'
      };
    }
    return {
      ok: false,
      method: 'download',
      messageBn: 'পিডিএফ ফাইলটি লোকাল স্টোরেজে পাওয়া যায়নি।'
    };
  }

  const safeName = sanitizePdfFileName(doc.title || doc.fileName);
  const pdfFile = new File([blob], safeName, { type: 'application/pdf' });

  // Best mobile Android/PWA path: Native OS App Chooser -> Google Drive PDF Viewer / Other PDF Apps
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

  // Fallback 1: Open native browser PDF tab (on Android Chrome, browser opens PDF directly in Drive PDF Viewer)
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

  // Fallback 2: Trigger download so Android opens it with Drive PDF Viewer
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

export async function downloadPdfToDevice(doc: PdfDocumentMeta): Promise<boolean> {
  const blob = await getPdfBlob(doc.id);
  if (!blob) return false;
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = sanitizePdfFileName(doc.title || doc.fileName);
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 8000);
  return true;
}
