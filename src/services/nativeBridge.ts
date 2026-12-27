/**
 * Bridge between the React PWA and the Android Kotlin WebView host (`window.AndroidPdfBridge`).
 * When running inside the Oddhay Android APK, PDFs are mirrored to native `filesDir/pdfs/`
 * and opened directly via Android FileProvider + Intent.ACTION_VIEW (Google Drive PDF Viewer / any PDF app).
 */

export interface AndroidPdfBridgeApi {
  isNativeAndroid(): boolean;
  savePdfChunk(id: string, base64Chunk: string, append: boolean): boolean;
  hasNativePdf(id: string): boolean;
  openPdfInAppReader?(id: string, title: string): boolean;
  openPdfInGoogleDrive?(id: string, displayFileName: string): boolean;
  openPdfNative(id: string, displayFileName: string): boolean;
  sharePdfNative(id: string, displayFileName: string): boolean;
  deletePdfNative(id: string): boolean;
  openExternalUrl(url: string): boolean;
  setStatusBarTheme?(isDark: boolean): void;
  setStatusBarThemeWithSurface?(isDark: boolean, surfaceHex: string): void;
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
  const parts: string[] = [];
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    const slice = bytes.subarray(i, Math.min(i + step, bytes.length));
    parts.push(String.fromCharCode(...slice));
  }
  return btoa(parts.join(''));
}

/**
 * Streams a PDF ArrayBuffer to Kotlin `filesDir/pdfs/<id>.pdf` in 512KB chunks,
 * yielding to the event loop between chunks so large 20–50MB PDFs never freeze the WebView UI.
 */
export async function syncPdfBufferToAndroidNative(id: string, buffer: ArrayBuffer): Promise<boolean> {
  if (!isRunningInAndroidApk() || !window.AndroidPdfBridge) return false;
  try {
    const bytes = new Uint8Array(buffer);
    const chunkSize = 512 * 1024;
    if (bytes.length === 0) return false;

    let chunkIndex = 0;
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      const end = Math.min(offset + chunkSize, bytes.length);
      const b64 = uint8ToBase64(bytes.subarray(offset, end));
      const ok = window.AndroidPdfBridge.savePdfChunk(id, b64, offset > 0);
      if (!ok) return false;
      chunkIndex += 1;
      if (end < bytes.length && chunkIndex % 2 === 0) {
        await new Promise<void>((r) => setTimeout(r, 0));
      }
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
      const synced = await syncPdfBufferToAndroidNative(id, buf);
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
