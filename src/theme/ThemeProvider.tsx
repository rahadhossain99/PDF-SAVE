import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState
} from 'react';
import { BengaliFontId, ColorMode, PaletteId, UserPreferences } from '../types';
import { getPaletteById } from '../data/palettes';
import { setHapticsEnabled } from '../physics/haptics';
import { setAcousticsEnabled } from '../physics/microAcoustics';

const PREFS_KEY = 'oddhay_hsc_prefs_v1';

const DEFAULT_PREFS: UserPreferences = {
  paletteId: 'turquoise',
  colorMode: 'light', // Light-first default per M3 Expressive spec
  fontId: 'noto',
  hapticsEnabled: true,
  acousticsEnabled: false,
  showEmptyChapters: true,
  showChapterChevron: false,
  showFloatingAddButton: false,
  showAddCustomChapterButton: true,
  enableCustomChapterDelete: false,
  defaultOpenMode: 'sheet'
};

interface ThemeContextValue {
  prefs: UserPreferences;
  updatePrefs: (patch: Partial<UserPreferences>) => void;
  setPalette: (id: PaletteId) => void;
  setColorMode: (mode: ColorMode) => void;
  setFont: (font: BengaliFontId) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const FONT_STACKS: Record<BengaliFontId, { body: string; display: string }> = {
  noto: {
    body: "'Noto Sans Bengali', 'Plus Jakarta Sans', system-ui, sans-serif",
    display: "'Anek Bangla', 'Noto Sans Bengali', 'Plus Jakarta Sans', system-ui, sans-serif"
  },
  anek: {
    body: "'Anek Bangla', 'Noto Sans Bengali', 'Plus Jakarta Sans', system-ui, sans-serif",
    display: "'Anek Bangla', 'Noto Sans Bengali', system-ui, sans-serif"
  },
  mina: {
    body: "'Mina', 'Noto Sans Bengali', 'Plus Jakarta Sans', system-ui, sans-serif",
    display: "'Mina', 'Anek Bangla', 'Noto Sans Bengali', system-ui, sans-serif"
  }
};

function loadInitialPrefs(): UserPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<UserPreferences>) };
  } catch {
    return DEFAULT_PREFS;
  }
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [prefs, setPrefs] = useState<UserPreferences>(loadInitialPrefs);

  const updatePrefs = useCallback((patch: Partial<UserPreferences>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      } catch {
        // Ignore private browsing quota errors
      }
      return next;
    });
  }, []);

  const setPalette = useCallback((paletteId: PaletteId) => updatePrefs({ paletteId }), [updatePrefs]);
  const setColorMode = useCallback((colorMode: ColorMode) => updatePrefs({ colorMode }), [updatePrefs]);
  const setFont = useCallback((fontId: BengaliFontId) => updatePrefs({ fontId }), [updatePrefs]);

  // Apply color tokens synchronously before first paint (prevents dark/palette FOUC)
  useLayoutEffect(() => {
    const palette = getPaletteById(prefs.paletteId);
    const tokens = prefs.colorMode === 'dark' ? palette.dark : palette.light;
    const root = document.documentElement;

    root.style.setProperty('--md-primary', tokens.primary);
    root.style.setProperty('--md-on-primary', tokens.onPrimary);
    root.style.setProperty('--md-primary-container', tokens.primaryContainer);
    root.style.setProperty('--md-on-primary-container', tokens.onPrimaryContainer);
    root.style.setProperty('--md-secondary', tokens.secondary);
    root.style.setProperty('--md-on-secondary', tokens.onSecondary);
    root.style.setProperty('--md-secondary-container', tokens.secondaryContainer);
    root.style.setProperty('--md-on-secondary-container', tokens.onSecondaryContainer);
    root.style.setProperty('--md-tertiary', tokens.tertiary);
    root.style.setProperty('--md-on-tertiary', tokens.onTertiary);
    root.style.setProperty('--md-tertiary-container', tokens.tertiaryContainer);
    root.style.setProperty('--md-on-tertiary-container', tokens.onTertiaryContainer);

    root.style.setProperty('--md-surface', tokens.surface);
    root.style.setProperty('--md-surface-dim', tokens.surfaceDim);
    root.style.setProperty('--md-surface-bright', tokens.surfaceBright);
    root.style.setProperty('--md-surface-container-lowest', tokens.surfaceContainerLowest);
    root.style.setProperty('--md-surface-container-low', tokens.surfaceContainerLow);
    root.style.setProperty('--md-surface-container', tokens.surfaceContainer);
    root.style.setProperty('--md-surface-container-high', tokens.surfaceContainerHigh);
    root.style.setProperty('--md-surface-container-highest', tokens.surfaceContainerHighest);

    root.style.setProperty('--md-on-surface', tokens.onSurface);
    root.style.setProperty('--md-on-surface-variant', tokens.onSurfaceVariant);
    root.style.setProperty('--md-outline', tokens.outline);
    root.style.setProperty('--md-outline-variant', tokens.outlineVariant);

    root.style.setProperty('--md-nav-surface', tokens.navSurface);
    root.style.setProperty('--md-highlight-surface', tokens.highlightSurface);
    root.style.setProperty('--md-gradient-start', palette.gradientStart);
    root.style.setProperty('--md-gradient-end', palette.gradientEnd);

    root.style.setProperty('--md-error', tokens.error);
    root.style.setProperty('--md-on-error', tokens.onError);
    root.style.setProperty('--md-error-container', tokens.errorContainer);
    root.style.setProperty('--md-on-error-container', tokens.onErrorContainer);

    root.dataset.themeMode = prefs.colorMode;

    const metaTheme = document.getElementById('theme-color-meta');
    if (metaTheme) {
      metaTheme.setAttribute('content', tokens.surface);
    }

    if (window.AndroidPdfBridge?.setStatusBarThemeWithSurface) {
      try {
        window.AndroidPdfBridge.setStatusBarThemeWithSurface(
          prefs.colorMode === 'dark',
          tokens.surface
        );
      } catch {
        // Ignore bridge errors
      }
    }
  }, [prefs.paletteId, prefs.colorMode]);

  useLayoutEffect(() => {
    const fontStack = FONT_STACKS[prefs.fontId] || FONT_STACKS.noto;
    const root = document.documentElement;
    root.style.setProperty('--md-font-bengali', fontStack.body);
    root.style.setProperty('--md-font-display', fontStack.display);
  }, [prefs.fontId]);

  useEffect(() => {
    setHapticsEnabled(prefs.hapticsEnabled);
  }, [prefs.hapticsEnabled]);

  useEffect(() => {
    setAcousticsEnabled(prefs.acousticsEnabled);
  }, [prefs.acousticsEnabled]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      prefs,
      updatePrefs,
      setPalette,
      setColorMode,
      setFont
    }),
    [prefs, updatePrefs, setPalette, setColorMode, setFont]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
