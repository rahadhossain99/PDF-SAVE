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
let lastLightHapticAt = 0;

export function setHapticsEnabled(enabled: boolean): void {
  hapticsActive = enabled;
}

export function triggerHaptic(pattern: HapticPattern): void {
  if (!hapticsActive) return;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;

  // Coalesce rapid tick/tap Binder IPC calls on Android
  if (pattern === 'tick' || pattern === 'tap') {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - lastLightHapticAt < 25) return;
    lastLightHapticAt = now;
  }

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
