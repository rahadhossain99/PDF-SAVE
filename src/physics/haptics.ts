/**
 * Tactile haptics mapped to Android Pixel HapticFeedbackConstants semantics.
 */
export type HapticPattern =
  | 'tap'
  | 'tick'
  | 'confirm'
  | 'reject'
  | 'toggle'
  | 'sheet-open'
  | 'long-press';

let hapticsActive = true;
let lastHapticAt = 0;

export function setHapticsEnabled(enabled: boolean): void {
  hapticsActive = enabled;
}

export function triggerHaptic(pattern: HapticPattern): void {
  if (!hapticsActive) return;

  // Global coalescing window prevents accidental double haptics when a button opens a sheet or confirms
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (pattern !== 'reject' && now - lastHapticAt < 34) return;
  lastHapticAt = now;

  // Prefer native Android LRA HapticFeedbackConstants inside APK WebView
  if (
    typeof window !== 'undefined' &&
    window.AndroidPdfBridge &&
    typeof window.AndroidPdfBridge.performHaptic === 'function'
  ) {
    try {
      window.AndroidPdfBridge.performHaptic(pattern);
      return;
    } catch {
      // Fallback to Web Vibration API
    }
  }

  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;

  try {
    switch (pattern) {
      case 'tap':
        navigator.vibrate(8);
        break;
      case 'tick':
        navigator.vibrate(5);
        break;
      case 'toggle':
        navigator.vibrate([10, 24, 8]);
        break;
      case 'confirm':
        navigator.vibrate([12, 32, 18]);
        break;
      case 'reject':
        navigator.vibrate([24, 36, 24, 36, 18]);
        break;
      case 'sheet-open':
        navigator.vibrate([6, 18, 10]);
        break;
      case 'long-press':
        navigator.vibrate(22);
        break;
    }
  } catch {
    // Gracefully ignore restricted browser environments
  }
}
