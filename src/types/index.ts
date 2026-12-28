export type SubjectId =
  | 'bio-1'
  | 'bio-2'
  | 'phy-1'
  | 'phy-2'
  | 'math-1'
  | 'math-2'
  | 'chem-1'
  | 'chem-2'
  | 'english';

export type PdfTag =
  | 'handnote'
  | 'cq'
  | 'mcq'
  | 'book'
  | 'testpaper'
  | 'suggestion'
  | 'formula'
  | 'other';

export type PaletteId =
  | 'turquoise'
  | 'matcha'
  | 'solar-amber'
  | 'rose'
  | 'coral'
  | 'royal-indigo'
  | 'lavender'
  | 'sunflower'
  | 'olive-sage'
  | 'crimson-peach'
  | 'deep-teal';

export type BengaliFontId = 'noto' | 'anek' | 'mina';

export type ColorMode = 'light' | 'dark';

export type ActiveTab = 'library' | 'search' | 'saved' | 'settings';

export type SubjectIconKey =
  | 'leaf-cell'
  | 'dna-helix'
  | 'atom-orbit'
  | 'wave-bolt'
  | 'sigma-matrix'
  | 'integral-curve'
  | 'flask-lab'
  | 'benzene-ring'
  | 'book-quill';

export interface ChapterDefinition {
  id: string;
  order: number;
  ordinalBn: string;
  titleBn: string;
  titleEn: string;
  isCustom?: boolean;
}

export interface SubjectDefinition {
  id: SubjectId;
  shortNameBn: string;
  fullNameBn: string;
  paperLabelBn: string;
  groupBn: string;
  nameEn: string;
  iconKey: SubjectIconKey;
  accentHex: string;
  containerHex: string;
  onContainerHex: string;
  darkContainerHex: string;
  darkOnContainerHex: string;
  chapters: ChapterDefinition[];
}

export interface PdfDocumentMeta {
  id: string;
  title: string;
  fileName: string;
  subjectId: SubjectId;
  chapterId: string;
  tag: PdfTag;
  fileSize: number;
  pageCountEstimate: number | null;
  sha256: string;
  note: string;
  driveUrl: string;
  isStarred: boolean;
  isRead: boolean;
  readCount: number;
  lastOpenedAt: number | null;
  createdAt: number;
  updatedAt: number;
  sortOrder: number;
}

export interface PdfStoredRecord {
  id: string;
  blob: Blob;
}

export interface CustomChapterRecord {
  id: string;
  subjectId: SubjectId;
  order: number;
  ordinalBn: string;
  titleBn: string;
  titleEn: string;
  createdAt: number;
}

export interface UserPreferences {
  paletteId: PaletteId;
  colorMode: ColorMode;
  fontId: BengaliFontId;
  hapticsEnabled: boolean;
  acousticsEnabled: boolean;
  showEmptyChapters: boolean;
  showChapterChevron: boolean;
  showFloatingAddButton: boolean;
  showAddCustomChapterButton: boolean;
  enableCustomChapterDelete: boolean;
  defaultOpenMode: 'sheet' | 'drive-share' | 'in-app';
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'neutral' | 'success' | 'error';
  actionLabel?: string;
  onAction?: () => void;
}

export interface StorageStats {
  totalPdfs: number;
  totalBytes: number;
  quotaBytes: number | null;
  usageBytes: number | null;
  starredCount: number;
  readCount: number;
  bySubject: Record<SubjectId, number>;
}

export interface PaletteTokens {
  id: PaletteId;
  nameBn: string;
  nameEn: string;
  gradientStart: string;
  gradientEnd: string;
  light: {
    primary: string;
    onPrimary: string;
    primaryContainer: string;
    onPrimaryContainer: string;
    secondary: string;
    onSecondary: string;
    secondaryContainer: string;
    onSecondaryContainer: string;
    tertiary: string;
    onTertiary: string;
    tertiaryContainer: string;
    onTertiaryContainer: string;
    surface: string;
    surfaceDim: string;
    surfaceBright: string;
    surfaceContainerLowest: string;
    surfaceContainerLow: string;
    surfaceContainer: string;
    surfaceContainerHigh: string;
    surfaceContainerHighest: string;
    onSurface: string;
    onSurfaceVariant: string;
    outline: string;
    outlineVariant: string;
    navSurface: string;
    highlightSurface: string;
    error: string;
    onError: string;
    errorContainer: string;
    onErrorContainer: string;
  };
  dark: {
    primary: string;
    onPrimary: string;
    primaryContainer: string;
    onPrimaryContainer: string;
    secondary: string;
    onSecondary: string;
    secondaryContainer: string;
    onSecondaryContainer: string;
    tertiary: string;
    onTertiary: string;
    tertiaryContainer: string;
    onTertiaryContainer: string;
    surface: string;
    surfaceDim: string;
    surfaceBright: string;
    surfaceContainerLowest: string;
    surfaceContainerLow: string;
    surfaceContainer: string;
    surfaceContainerHigh: string;
    surfaceContainerHighest: string;
    onSurface: string;
    onSurfaceVariant: string;
    outline: string;
    outlineVariant: string;
    navSurface: string;
    highlightSurface: string;
    error: string;
    onError: string;
    errorContainer: string;
    onErrorContainer: string;
  };
}
