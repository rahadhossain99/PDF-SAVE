/**
 * Persists per-view scroll positions, active tab/subject, and expanded/collapsed chapters
 * in memory + sessionStorage so returning from Google Drive, YouTube, or other apps
 * never jumps back to the top of the page.
 */

const SCROLL_KEY = 'oddhay_scroll_map_v1';
const TAB_KEY = 'oddhay_active_tab_v1';
const SUBJECT_KEY = 'oddhay_selected_subject_v1';
const COLLAPSED_KEY = 'oddhay_collapsed_chapters_v1';

const scrollMap = new Map<string, number>();

function hydrateScrollMap(): void {
  if (scrollMap.size > 0 || typeof sessionStorage === 'undefined') return;
  try {
    const raw = sessionStorage.getItem(SCROLL_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, number>;
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        scrollMap.set(k, v);
      }
    }
  } catch {
    // Ignore storage errors
  }
}

function persistScrollMap(): void {
  if (typeof sessionStorage === 'undefined') return;
  try {
    const obj: Record<string, number> = {};
    scrollMap.forEach((v, k) => {
      obj[k] = v;
    });
    sessionStorage.setItem(SCROLL_KEY, JSON.stringify(obj));
  } catch {
    // Ignore storage quota errors
  }
}

export function saveScrollPosition(viewKey: string, y: number): void {
  hydrateScrollMap();
  const safeY = Math.max(0, Math.round(y));
  scrollMap.set(viewKey, safeY);
  persistScrollMap();
}

export function getSavedScrollPosition(viewKey: string): number {
  hydrateScrollMap();
  return scrollMap.get(viewKey) ?? 0;
}

export function loadSessionTab(fallback: 'library' | 'search' | 'saved' | 'settings'): 'library' | 'search' | 'saved' | 'settings' {
  if (typeof sessionStorage === 'undefined') return fallback;
  try {
    const val = sessionStorage.getItem(TAB_KEY);
    if (val === 'library' || val === 'search' || val === 'saved' || val === 'settings') {
      return val;
    }
  } catch {
    // Ignore
  }
  return fallback;
}

export function saveSessionTab(tab: string): void {
  if (typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.setItem(TAB_KEY, tab);
  } catch {
    // Ignore
  }
}

export function loadSessionSubject<T extends string>(fallback: T): T {
  if (typeof sessionStorage === 'undefined') return fallback;
  try {
    const val = sessionStorage.getItem(SUBJECT_KEY);
    if (val && val.length > 0) return val as T;
  } catch {
    // Ignore
  }
  return fallback;
}

export function saveSessionSubject(subject: string): void {
  if (typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.setItem(SUBJECT_KEY, subject);
  } catch {
    // Ignore
  }
}

export function loadCollapsedChapters(subjectId: string): Record<string, boolean> {
  if (typeof sessionStorage === 'undefined') return {};
  try {
    const raw = sessionStorage.getItem(`${COLLAPSED_KEY}_${subjectId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, boolean>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveCollapsedChapters(subjectId: string, map: Record<string, boolean>): void {
  if (typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.setItem(`${COLLAPSED_KEY}_${subjectId}`, JSON.stringify(map));
  } catch {
    // Ignore
  }
}
