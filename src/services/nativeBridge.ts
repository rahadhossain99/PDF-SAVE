/**
 * Bridge between the React PWA and the Android Kotlin WebView host (`window.AndroidPdfBridge`).
 * When running inside the Oddhay Android APK, PDFs are mirrored to native `filesDir/pdfs/`
 * and opened directly via Android FileProvider + Intent.ACTION_VIEW (Google Drive PDF Viewer / any PDF app).
 */

export interface AndroidPdfBridgeApi {
  isNativeAndroid(): boolean;
  savePdfChunk(id: string, base64Chunk: string, append: boolean): boolean;
  hasNativePdf(id: string): boolean;
  openPdfNative(id: string, displayFileName: string): boolean;
  sharePdfNative(id: string, displayFileName: string): boolean;
  deletePdfNative(id: string): boolean;
  openExternalUrl(url: string): boolean;
}

declare global {
  interface Window {
    AndroidPdfBridge?: AndroidPdfBridgeApi;
  }
}

export function isRunningInAndroidApk(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.AndroidPdfBridge !== 'undefined' &&
    typeof window.AndroidPdfBridge.openPdfNative === 'function'
  );
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    const slice = bytes.subarray(i, Math.min(i + step, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

/**
 * Streams a PDF ArrayBuffer to Kotlin `filesDir/pdfs/<id>.pdf` in 384KB chunks
 * to avoid WebView IPC memory spikes even on large 50MB+ PDFs.
 */
export function syncPdfBufferToAndroidNative(id: string, buffer: ArrayBuffer): boolean {
  if (!isRunningInAndroidApk() || !window.AndroidPdfBridge) return false;
  try {
    const bytes = new Uint8Array(buffer);
    const chunkSize = 384 * 1024;
    if (bytes.length === 0) return false;

    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      const end = Math.min(offset + chunkSize, bytes.length);
      const b64 = uint8ToBase64(bytes.subarray(offset, end));
      const ok = window.AndroidPdfBridge.savePdfChunk(id, b64, offset > 0);
      if (!ok) return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function openPdfNativelyInAndroid(
  id: string,
  fileName: string,
  fallbackBlobLoader: () => Promise<Blob | null>
): Promise<boolean> {
  if (!isRunningInAndroidApk() || !window.AndroidPdfBridge) return false;
  try {
    if (!window.AndroidPdfBridge.hasNativePdf(id)) {
      const blob = await fallbackBlobLoader();
      if (!blob) return false;
      const buf = await blob.arrayBuffer();
      const synced = syncPdfBufferToAndroidNative(id, buf);
      if (!synced) return false;
    }
    return window.AndroidPdfBridge.openPdfNative(id, fileName);
  } catch {
    return false;
  }
}

export function deletePdfNativelyInAndroid(id: string): void {
  if (!isRunningInAndroidApk() || !window.AndroidPdfBridge) return;
  try {
    window.AndroidPdfBridge.deletePdfNative(id);
  } catch {
    // Ignore cleanup errors
  }
}

export function openUrlNativelyInAndroid(url: string): boolean {
  if (!isRunningInAndroidApk() || !window.AndroidPdfBridge) return false;
  try {
    return window.AndroidPdfBridge.openExternalUrl(url);
  } catch {
    return false;
  }
}
