import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActiveTab,
  ChapterDefinition,
  CustomChapterRecord,
  PdfDocumentMeta,
  StorageStats,
  SubjectId,
  ToastMessage
} from './types';
import { getSubjectById, HSC_SUBJECTS } from './data/subjects';
import {
  clearAllVaultData,
  countBySubject,
  deleteCustomChapter,
  deletePdfDocument,
  getAllCustomChapters,
  getAllPdfMetadata,
  getStorageQuota,
  requestPersistentStorage,
  saveCustomChapter,
  savePdfDocument,
  updatePdfMetadata,
  updatePdfSortOrders
} from './db/indexedDb';
import {
  downloadPdfToDevice,
  openPdfInGoogleDriveOrExternalApp,
  openPdfInNativeAppReader,
  openPdfInNewTab
} from './services/externalOpenService';
import { isRunningInAndroidApk, setAndroidBackInterceptEnabled } from './services/nativeBridge';
import {
  isRunningStandalonePwa,
  promptPwaInstall,
  subscribeInstallAvailability
} from './services/pwaService';
import { formatBengaliOrdinalChapter, toBengaliDigits } from './utils/bengali';
import {
  getSavedScrollPosition,
  loadSessionSubject,
  loadSessionTab,
  saveScrollPosition,
  saveSessionSubject,
  saveSessionTab
} from './utils/scrollPersistence';
import { useTheme } from './theme/ThemeProvider';
import { FloatingNavBar } from './components/m3e/FloatingNavBar';
import { LoadingIndicator } from './components/m3e/LoadingIndicator';
import { SpringButton } from './components/m3e/SpringButton';
import { ExpressiveSheet } from './components/m3e/ExpressiveSheet';
import { SubjectRail } from './components/subjects/SubjectRail';
import { SubjectOverviewGrid } from './components/subjects/SubjectOverviewGrid';
import { ChapterAccordionList } from './components/chapters/ChapterAccordionList';
import {
  IconDownload,
  IconInstallApp,
  IconMoon,
  IconPdfFile,
  IconSun,
  IconTrash,
  IconUploadPdf
} from './components/icons/Icons';
import { triggerHaptic } from './physics/haptics';
import { playMicroSound } from './physics/microAcoustics';

const LATEST_APK_DIRECT_URL =
  'https://github.com/rahadhossain99/PDF-SAVE/releases/latest/download/Oddhay-HSC-PDF-latest.apk';

// Code-split non-initial tabs & modals to shrink startup JS parse/eval time
const UploadPdfSheet = lazy(() =>
  import('./components/upload/UploadPdfSheet').then((m) => ({ default: m.UploadPdfSheet }))
);
const PdfActionModal = lazy(() =>
  import('./components/reader/PdfActionModal').then((m) => ({ default: m.PdfActionModal }))
);
const InAppPdfViewer = lazy(() =>
  import('./components/reader/InAppPdfViewer').then((m) => ({ default: m.InAppPdfViewer }))
);
const GlobalSearchView = lazy(() =>
  import('./components/search/GlobalSearchView').then((m) => ({ default: m.GlobalSearchView }))
);
const SavedAndRecentView = lazy(() =>
  import('./components/bookmarks/SavedAndRecentView').then((m) => ({ default: m.SavedAndRecentView }))
);
const SettingsView = lazy(() =>
  import('./components/settings/SettingsView').then((m) => ({ default: m.SettingsView }))
);

export const App: React.FC = () => {
  const { prefs, setColorMode } = useTheme();

  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => loadSessionTab('library'));
  const [selectedSubject, setSelectedSubject] = useState<SubjectId | 'overview'>(() =>
    loadSessionSubject<SubjectId | 'overview'>('bio-1')
  );

  const [docs, setDocs] = useState<PdfDocumentMeta[]>([]);
  const [customChapters, setCustomChapters] = useState<CustomChapterRecord[]>([]);
  const [quota, setQuota] = useState<{ quotaBytes: number | null; usageBytes: number | null }>({
    quotaBytes: null,
    usageBytes: null
  });

  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadTargetSubject, setUploadTargetSubject] = useState<SubjectId>('bio-1');
  const [uploadTargetChapter, setUploadTargetChapter] = useState<string>('');

  const [activePdfModal, setActivePdfModal] = useState<PdfDocumentMeta | null>(null);
  const [inAppViewerDoc, setInAppViewerDoc] = useState<PdfDocumentMeta | null>(null);
  const [pendingDeleteDoc, setPendingDeleteDoc] = useState<PdfDocumentMeta | null>(null);
  const [deletingDoc, setDeletingDoc] = useState(false);
  const [pendingDeleteChapter, setPendingDeleteChapter] = useState<{
    subjectId: SubjectId;
    chapter: ChapterDefinition;
    pdfCount: number;
  } | null>(null);
  const [deletingChapter, setDeletingChapter] = useState(false);

  const [canInstallPwa, setCanInstallPwa] = useState(false);
  const [installBannerDismissed, setInstallBannerDismissed] = useState(false);
  const [apkBannerDismissed, setApkBannerDismissed] = useState(() => {
    try {
      return sessionStorage.getItem('oddhay_apk_banner_dismissed') === '1';
    } catch {
      return false;
    }
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const docsRef = useRef(docs);
  docsRef.current = docs;

  const notify = useCallback((text: string, tone: 'neutral' | 'success' | 'error' = 'neutral') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  // Fast initial load: only fetch metadata + custom chapters (never block boot on storage.estimate)
  const refreshData = useCallback(async () => {
    const [allDocs, allCustom] = await Promise.all([
      getAllPdfMetadata(),
      getAllCustomChapters()
    ]);
    setDocs(allDocs);
    setCustomChapters(allCustom);
  }, []);

  useEffect(() => {
    let mounted = true;
    // Request persistent storage in the background without blocking first render
    void requestPersistentStorage();

    (async () => {
      try {
        await refreshData();
      } catch {
        notify('লোকাল ডেটাবেজ লোড করতে সমস্যা হয়েছে।', 'error');
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    const unsubInstall = subscribeInstallAvailability(setCanInstallPwa);

    const params = new URLSearchParams(window.location.search);
    if (params.get('action') === 'upload') {
      setUploadOpen(true);
    } else if (params.get('tab') === 'saved') {
      setActiveTab('saved');
    }

    return () => {
      mounted = false;
      unsubInstall();
    };
  }, [refreshData, notify]);

  // Lazily fetch storage quota only when the user visits Settings
  useEffect(() => {
    if (activeTab !== 'settings') return;
    let cancelled = false;
    getStorageQuota()
      .then((est) => {
        if (!cancelled) setQuota(est);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeTab, docs.length]);

  const chaptersBySubject = useMemo(() => {
    const map = {} as Record<SubjectId, ChapterDefinition[]>;
    for (const sub of HSC_SUBJECTS) {
      const extras: ChapterDefinition[] = customChapters
        .filter((c) => c.subjectId === sub.id)
        .map((c) => ({
          id: c.id,
          order: c.order,
          ordinalBn: c.ordinalBn,
          titleBn: c.titleBn,
          titleEn: c.titleEn,
          isCustom: true
        }));
      map[sub.id] = [...sub.chapters, ...extras].sort((a, b) => a.order - b.order);
    }
    return map;
  }, [customChapters]);

  const chaptersBySubjectRef = useRef(chaptersBySubject);
  chaptersBySubjectRef.current = chaptersBySubject;

  const selectedSubjectRef = useRef(selectedSubject);
  selectedSubjectRef.current = selectedSubject;

  const countsBySubject = useMemo(() => countBySubject(docs), [docs]);

  const storageStats = useMemo<StorageStats>(() => {
    let totalBytes = 0;
    let starredCount = 0;
    let readCount = 0;
    for (const d of docs) {
      totalBytes += d.fileSize;
      if (d.isStarred) starredCount += 1;
      if (d.isRead) readCount += 1;
    }
    return {
      totalPdfs: docs.length,
      totalBytes,
      quotaBytes: quota.quotaBytes,
      usageBytes: quota.usageBytes,
      starredCount,
      readCount,
      bySubject: countsBySubject
    };
  }, [docs, quota, countsBySubject]);

  const openUploadFor = useCallback((subjectId?: SubjectId, chapterId?: string) => {
    const currentSub = selectedSubjectRef.current;
    const targetSub = subjectId || (currentSub !== 'overview' ? currentSub : 'bio-1');
    setUploadTargetSubject(targetSub);
    setUploadTargetChapter(chapterId || chaptersBySubjectRef.current[targetSub]?.[0]?.id || '');
    setUploadOpen(true);
  }, []);

  const handleOpenUploadDefault = useCallback(() => {
    openUploadFor();
  }, [openUploadFor]);

  const handleSavePdfsBatch = useCallback(
    async (
      items: Array<{
        meta: Omit<PdfDocumentMeta, 'id' | 'createdAt' | 'updatedAt' | 'sortOrder'>;
        file: File;
      }>,
      onProgress: (ratio: number) => void
    ) => {
      if (items.length === 0) return;
      const first = items[0].meta;
      const existingChapterDocs = docsRef.current.filter(
        (d) => d.subjectId === first.subjectId && d.chapterId === first.chapterId
      );
      const maxSort = existingChapterDocs.reduce((m, d) => Math.max(m, d.sortOrder || 0), 0);

      const savedMetas: PdfDocumentMeta[] = [];
      for (let i = 0; i < items.length; i++) {
        const now = Date.now() + i;
        const entry = items[i];
        const meta: PdfDocumentMeta = {
          ...entry.meta,
          id: `pdf_${now}_${Math.random().toString(36).slice(2, 8)}`,
          createdAt: now,
          updatedAt: now,
          sortOrder: maxSort + i + 1
        };
        await savePdfDocument(meta, entry.file);
        savedMetas.push(meta);
        onProgress((i + 1) / items.length);
      }

      setDocs((prev) =>
        [...prev, ...savedMetas].sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt - b.createdAt)
      );
      setActiveTab('library');
      setSelectedSubject(first.subjectId);
      notify(
        items.length === 1
          ? `"${items[0].meta.title}" সফলভাবে সেভ হয়েছে।`
          : `${toBengaliDigits(items.length)}টি পিডিএফ সিরিয়াল অনুযায়ী সেভ হয়েছে।`,
        'success'
      );
    },
    [notify]
  );

  const handleReorderChapterPdfs = useCallback(
    async (chapterId: string, orderedIds: string[]) => {
      const byId = new Map(docsRef.current.map((d) => [d.id, d]));
      const updatedMap = new Map<string, PdfDocumentMeta>();
      const updatedList: PdfDocumentMeta[] = [];

      orderedIds.forEach((id, index) => {
        const existing = byId.get(id);
        if (existing && existing.chapterId === chapterId) {
          const next = {
            ...existing,
            sortOrder: index + 1,
            updatedAt: Date.now()
          };
          updatedList.push(next);
          updatedMap.set(id, next);
        }
      });

      if (updatedList.length === 0) return;
      await updatePdfSortOrders(updatedList);
      setDocs((prev) =>
        prev
          .map((d) => updatedMap.get(d.id) || d)
          .sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt - b.createdAt)
      );
      notify('পিডিএফ-এর সিরিয়াল আপডেট করা হয়েছে।', 'success');
    },
    [notify]
  );

  const recordOpen = useCallback(async (doc: PdfDocumentMeta) => {
    const updated: PdfDocumentMeta = {
      ...doc,
      lastOpenedAt: Date.now(),
      readCount: doc.readCount + 1,
      updatedAt: Date.now()
    };
    await updatePdfMetadata(updated);
    setDocs((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
    setActivePdfModal((curr) => (curr?.id === updated.id ? updated : curr));
  }, []);

  const currentViewKeyRef = useRef<string>(`${activeTab}:${activeTab === 'library' ? selectedSubject : ''}`);
  currentViewKeyRef.current = `${activeTab}:${activeTab === 'library' ? selectedSubject : ''}`;

  const handleOpenInDriveOrExternal = useCallback(
    async (doc: PdfDocumentMeta, mode: 'drive-direct' | 'other-app' | 'drive-link' = 'drive-direct') => {
      saveScrollPosition(currentViewKeyRef.current, window.scrollY || 0);
      await recordOpen(doc);
      const outcome = await openPdfInGoogleDriveOrExternalApp(doc, mode);
      notify(outcome.messageBn, outcome.ok ? 'success' : 'error');
    },
    [recordOpen, notify]
  );

  const handleOpenInGoogleDriveDirect = useCallback(
    (doc: PdfDocumentMeta) => {
      void handleOpenInDriveOrExternal(doc, 'drive-direct');
    },
    [handleOpenInDriveOrExternal]
  );

  const handleOpenInOtherApp = useCallback(
    (doc: PdfDocumentMeta) => {
      void handleOpenInDriveOrExternal(doc, 'other-app');
    },
    [handleOpenInDriveOrExternal]
  );

  const handleOpenDriveLink = useCallback(
    (doc: PdfDocumentMeta) => {
      void handleOpenInDriveOrExternal(doc, 'drive-link');
    },
    [handleOpenInDriveOrExternal]
  );

  const handleOpenInApp = useCallback(
    async (doc: PdfDocumentMeta) => {
      saveScrollPosition(currentViewKeyRef.current, window.scrollY || 0);
      if (isRunningInAndroidApk()) {
        setActivePdfModal(null);
        await recordOpen(doc);
        const opened = await openPdfInNativeAppReader(doc);
        if (opened) return;
        const outcome = await openPdfInGoogleDriveOrExternalApp(doc, 'drive-direct');
        notify(outcome.messageBn, outcome.ok ? 'success' : 'error');
        return;
      }

      await recordOpen(doc);
      setActivePdfModal(null);
      setInAppViewerDoc(doc);
    },
    [recordOpen, notify]
  );

  const handleOpenNewTab = useCallback(
    async (doc: PdfDocumentMeta) => {
      saveScrollPosition(currentViewKeyRef.current, window.scrollY || 0);
      await recordOpen(doc);
      const ok = await openPdfInNewTab(doc);
      if (!ok) notify('পিডিএফ ফাইলটি ওপেন করা যায়নি।', 'error');
    },
    [recordOpen, notify]
  );

  const handleDownload = useCallback(
    async (doc: PdfDocumentMeta) => {
      const res = await downloadPdfToDevice(doc);
      if (res.ok) {
        notify(
          isRunningInAndroidApk() && res.savedFileName
            ? `Downloads ফোল্ডারে (${res.savedFileName}) সেভ হয়েছে।`
            : 'পিডিএফ ডাউনলোড শুরু হয়েছে।',
          'success'
        );
      } else {
        triggerHaptic('reject');
        notify('ডাউনলোড করা যায়নি।', 'error');
      }
    },
    [notify]
  );

  const handleToggleStar = useCallback(async (doc: PdfDocumentMeta) => {
    const updated: PdfDocumentMeta = {
      ...doc,
      isStarred: !doc.isStarred,
      updatedAt: Date.now()
    };
    await updatePdfMetadata(updated);
    setDocs((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
    setActivePdfModal((curr) => (curr?.id === updated.id ? updated : curr));
  }, []);

  const handleToggleRead = useCallback(async (doc: PdfDocumentMeta) => {
    const updated: PdfDocumentMeta = {
      ...doc,
      isRead: !doc.isRead,
      updatedAt: Date.now()
    };
    await updatePdfMetadata(updated);
    setDocs((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
    setActivePdfModal((curr) => (curr?.id === updated.id ? updated : curr));
  }, []);

  const handleUpdateDoc = useCallback(
    async (updated: PdfDocumentMeta) => {
      const prevDoc = docsRef.current.find((d) => d.id === updated.id);
      let finalDoc = updated;
      if (
        prevDoc &&
        (prevDoc.subjectId !== updated.subjectId || prevDoc.chapterId !== updated.chapterId)
      ) {
        const targetDocs = docsRef.current.filter(
          (d) =>
            d.id !== updated.id &&
            d.subjectId === updated.subjectId &&
            d.chapterId === updated.chapterId
        );
        const maxSort = targetDocs.reduce((m, d) => Math.max(m, d.sortOrder || 0), 0);
        finalDoc = { ...updated, sortOrder: maxSort + 1 };
      }

      await updatePdfMetadata(finalDoc);
      setDocs((prev) =>
        prev
          .map((d) => (d.id === finalDoc.id ? finalDoc : d))
          .sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt - b.createdAt)
      );
      setActivePdfModal(finalDoc);
      notify('পিডিএফ তথ্য আপডেট করা হয়েছে।', 'success');
    },
    [notify]
  );

  const handleDeleteDoc = useCallback(
    async (id: string) => {
      await deletePdfDocument(id);
      setDocs((prev) => prev.filter((d) => d.id !== id));
      setActivePdfModal((curr) => (curr?.id === id ? null : curr));
      setInAppViewerDoc((curr) => (curr?.id === id ? null : curr));
      triggerHaptic('confirm');
      playMicroSound('pop');
      notify('পিডিএফ রিমুভ করা হয়েছে।', 'neutral');
    },
    [notify]
  );

  const customChaptersRef = useRef(customChapters);
  customChaptersRef.current = customChapters;

  const handleAddCustomChapter = useCallback(
    async (subjectId: SubjectId, titleBn: string) => {
      const currentList = chaptersBySubjectRef.current[subjectId] || [];
      const nextOrder = currentList.length + 1;
      const record: CustomChapterRecord = {
        id: `${subjectId}-custom-${Date.now()}`,
        subjectId,
        order: nextOrder,
        ordinalBn: formatBengaliOrdinalChapter(nextOrder),
        titleBn,
        titleEn: titleBn,
        createdAt: Date.now()
      };
      await saveCustomChapter(record);
      setCustomChapters((prev) => [...prev, record]);
      notify(`"${record.ordinalBn} · ${record.titleBn}" যোগ করা হয়েছে।`, 'success');
    },
    [notify]
  );

  const handleDeleteCustomChapter = useCallback(
    async (subjectId: SubjectId, chapterId: string) => {
      // Strict guard: only user-created custom chapters may ever be deleted
      const target = customChaptersRef.current.find(
        (c) => c.id === chapterId && c.subjectId === subjectId
      );
      if (!target) return;

      const chapterDocs = docsRef.current.filter(
        (d) => d.subjectId === subjectId && d.chapterId === chapterId
      );
      const deletedDocIds = new Set(chapterDocs.map((d) => d.id));

      for (const doc of chapterDocs) {
        await deletePdfDocument(doc.id);
      }
      await deleteCustomChapter(chapterId);

      // Re-index remaining custom chapters for this subject so serial numbers stay gapless
      const builtInCount = getSubjectById(subjectId).chapters.length;
      const remainingForSubject = customChaptersRef.current
        .filter((c) => c.subjectId === subjectId && c.id !== chapterId)
        .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);

      const reindexedMap = new Map<string, CustomChapterRecord>();
      for (let i = 0; i < remainingForSubject.length; i++) {
        const nextOrder = builtInCount + i + 1;
        const curr = remainingForSubject[i];
        const nextOrdinal = formatBengaliOrdinalChapter(nextOrder);
        if (curr.order !== nextOrder || curr.ordinalBn !== nextOrdinal) {
          const updated: CustomChapterRecord = {
            ...curr,
            order: nextOrder,
            ordinalBn: nextOrdinal
          };
          await saveCustomChapter(updated);
          reindexedMap.set(updated.id, updated);
        }
      }

      if (deletedDocIds.size > 0) {
        setDocs((prev) => prev.filter((d) => !deletedDocIds.has(d.id)));
        setActivePdfModal((curr) => (curr && deletedDocIds.has(curr.id) ? null : curr));
        setInAppViewerDoc((curr) => (curr && deletedDocIds.has(curr.id) ? null : curr));
      }

      setCustomChapters((prev) =>
        prev
          .filter((c) => c.id !== chapterId)
          .map((c) => reindexedMap.get(c.id) || c)
      );

      triggerHaptic('confirm');
      playMicroSound('pop');
      notify(
        deletedDocIds.size > 0
          ? `"${target.titleBn}" অধ্যায় ও এর ${toBengaliDigits(deletedDocIds.size)}টি পিডিএফ মুছে ফেলা হয়েছে।`
          : `"${target.titleBn}" কাস্টম অধ্যায় মুছে ফেলা হয়েছে।`,
        'neutral'
      );
    },
    [notify]
  );

  const handleRequestDeleteChapter = useCallback(
    (subjectId: SubjectId, chapter: ChapterDefinition, pdfCount: number) => {
      if (!chapter.isCustom) return;
      setPendingDeleteChapter({ subjectId, chapter, pdfCount });
    },
    []
  );

  const handleInstallPwa = useCallback(async () => {
    const res = await promptPwaInstall();
    if (res === 'accepted') {
      notify('অধ্যায় অ্যাপ ইনস্টল শুরু হয়েছে!', 'success');
    } else if (res === 'unavailable') {
      notify('ব্রাউজারের উপরের ডানদিকে ⋮ মেনু থেকে "Install app" বা "Add to Home screen" ট্যাপ করুন।');
    }
  }, [notify]);

  const handleClearAllData = useCallback(async () => {
    await clearAllVaultData();
    setDocs([]);
    setCustomChapters([]);
    notify('সব সংরক্ষিত পিডিএফ ও কাস্টম অধ্যায় মুছে ফেলা হয়েছে।', 'neutral');
  }, [notify]);

  const handleCloseUpload = useCallback(() => setUploadOpen(false), []);
  const handleCloseActionModal = useCallback(() => setActivePdfModal(null), []);
  const handleCloseDeleteSheet = useCallback(() => {
    if (!deletingDoc) setPendingDeleteDoc(null);
  }, [deletingDoc]);
  const handleCloseDeleteChapterSheet = useCallback(() => {
    if (!deletingChapter) setPendingDeleteChapter(null);
  }, [deletingChapter]);
  const handleCloseInAppViewer = useCallback(() => setInAppViewerDoc(null), []);

  // Persist tab & subject in sessionStorage
  useEffect(() => {
    saveSessionTab(activeTab);
  }, [activeTab]);

  useEffect(() => {
    saveSessionSubject(selectedSubject);
  }, [selectedSubject]);

  // Bulletproof scroll position persistence & restoration across tabs and external app resumes
  const prevViewKeyRef = useRef<string>(`${activeTab}:${activeTab === 'library' ? selectedSubject : ''}`);
  const currentViewKey = `${activeTab}:${activeTab === 'library' ? selectedSubject : ''}`;
  const hasRestoredInitialScrollRef = useRef(false);

  const restoreScrollIfDropped = useCallback(() => {
    const savedY = getSavedScrollPosition(currentViewKeyRef.current);
    if (savedY <= 12) return;
    const attemptRestore = () => {
      const curr = window.scrollY || 0;
      if (Math.abs(curr - savedY) > 24) {
        window.scrollTo({ top: savedY, left: 0, behavior: 'auto' });
      }
    };
    requestAnimationFrame(() => {
      attemptRestore();
      window.setTimeout(attemptRestore, 65);
    });
  }, []);

  // Continuously track scroll Y into sessionStorage (rAF-throttled)
  useEffect(() => {
    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        const y = window.scrollY || 0;
        // Avoid overwriting a deep scroll with 0 during a brief hidden/transition frame
        if (document.visibilityState === 'visible') {
          saveScrollPosition(currentViewKeyRef.current, y);
        }
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  // Restore scroll when returning from Google Drive, YouTube, In-App PDF Reader, or another app
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        restoreScrollIfDropped();
      }
    };
    const onFocusOrPageShow = () => {
      restoreScrollIfDropped();
    };
    const w = window as unknown as { __oddhayOnNativeResume?: () => void };
    w.__oddhayOnNativeResume = () => {
      restoreScrollIfDropped();
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocusOrPageShow);
    window.addEventListener('pageshow', onFocusOrPageShow);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocusOrPageShow);
      window.removeEventListener('pageshow', onFocusOrPageShow);
      delete w.__oddhayOnNativeResume;
    };
  }, [restoreScrollIfDropped]);

  // Restore scroll once initial IndexedDB load finishes (if returning after WebView reload)
  useEffect(() => {
    if (!loading && !hasRestoredInitialScrollRef.current) {
      hasRestoredInitialScrollRef.current = true;
      restoreScrollIfDropped();
    }
  }, [loading, restoreScrollIfDropped]);

  // Save/restore scroll when switching tabs or subjects
  useEffect(() => {
    const prevKey = prevViewKeyRef.current;
    if (prevKey !== currentViewKey) {
      saveScrollPosition(prevKey, window.scrollY || 0);
      prevViewKeyRef.current = currentViewKey;
      const savedY = getSavedScrollPosition(currentViewKey);
      requestAnimationFrame(() => {
        window.scrollTo({ top: savedY, left: 0, behavior: 'auto' });
      });
    }
  }, [currentViewKey]);

  // Native Android predictive back-stack integration
  const canHandleBack =
    Boolean(pendingDeleteChapter) ||
    Boolean(pendingDeleteDoc) ||
    Boolean(inAppViewerDoc) ||
    Boolean(activePdfModal) ||
    uploadOpen ||
    activeTab !== 'library';

  useEffect(() => {
    setAndroidBackInterceptEnabled(canHandleBack);
  }, [canHandleBack]);

  useEffect(() => {
    const w = window as unknown as { __oddhayHandleBack?: () => boolean };
    w.__oddhayHandleBack = () => {
      if (pendingDeleteChapter) {
        if (!deletingChapter) {
          triggerHaptic('tick');
          setPendingDeleteChapter(null);
        }
        return true;
      }
      if (pendingDeleteDoc) {
        if (!deletingDoc) {
          triggerHaptic('tick');
          setPendingDeleteDoc(null);
        }
        return true;
      }
      if (inAppViewerDoc) {
        triggerHaptic('tick');
        setInAppViewerDoc(null);
        return true;
      }
      if (activePdfModal) {
        triggerHaptic('tick');
        setActivePdfModal(null);
        return true;
      }
      if (uploadOpen) {
        triggerHaptic('tick');
        setUploadOpen(false);
        return true;
      }
      if (activeTab !== 'library') {
        triggerHaptic('tick');
        setActiveTab('library');
        return true;
      }
      return false;
    };
    return () => {
      delete w.__oddhayHandleBack;
    };
  }, [
    pendingDeleteChapter,
    deletingChapter,
    pendingDeleteDoc,
    deletingDoc,
    inAppViewerDoc,
    activePdfModal,
    uploadOpen,
    activeTab
  ]);

  const currentSubjectObj =
    selectedSubject !== 'overview' ? getSubjectById(selectedSubject) : null;

  const currentSubjectDocs = useMemo(
    () =>
      selectedSubject !== 'overview'
        ? docs.filter((d) => d.subjectId === selectedSubject)
        : [],
    [docs, selectedSubject]
  );

  const inAndroidApk = isRunningInAndroidApk();
  const showInstallUi = canInstallPwa && !isRunningStandalonePwa() && !inAndroidApk;

  return (
    <div className="app-shell">
      <FloatingNavBar
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        onOpenUpload={handleOpenUploadDefault}
      />

      <main className="app-main">
        {/* Sticky M3 Expressive Top App Bar */}
        <header className="m3e-topbar">
          <div className="m3e-topbar-row">
            <div className="brand-lockup">
              <div className="brand-emblem">
                <IconPdfFile size={20} />
              </div>
              <div className="brand-title-group">
                <span className="type-title-lg">অধ্যায়</span>
                <span className="brand-subtitle">HSC বিজ্ঞান পিডিএফ লাইব্রেরি</span>
              </div>
            </div>

            <div className="topbar-actions">
              {!inAndroidApk ? (
                <a
                  href={LATEST_APK_DIRECT_URL}
                  className="m3e-btn tonal compact"
                  style={{ textDecoration: 'none' }}
                  title="সর্বশেষ অ্যান্ড্রয়েড APK ডাউনলোড করুন"
                  onClick={() => triggerHaptic('confirm')}
                >
                  <IconDownload size={16} />
                  <span>APK</span>
                </a>
              ) : null}

              {showInstallUi ? (
                <SpringButton variant="tonal" compact onClick={handleInstallPwa}>
                  <IconInstallApp size={16} />
                  <span>ইনস্টল</span>
                </SpringButton>
              ) : null}

              <button
                type="button"
                className="icon-btn"
                title={prefs.colorMode === 'light' ? 'ডার্ক মোড' : 'লাইট মোড'}
                aria-label={prefs.colorMode === 'light' ? 'ডার্ক মোড' : 'লাইট মোড'}
                onClick={() => {
                  triggerHaptic('toggle');
                  setColorMode(prefs.colorMode === 'light' ? 'dark' : 'light');
                }}
              >
                {prefs.colorMode === 'light' ? <IconMoon size={19} /> : <IconSun size={19} />}
              </button>
            </div>
          </div>

          {activeTab === 'library' ? (
            <SubjectRail
              selectedSubject={selectedSubject}
              onSelectSubject={setSelectedSubject}
              countsBySubject={countsBySubject}
              totalPdfs={docs.length}
            />
          ) : null}
        </header>

        {/* Web-Only Direct Android APK Download Banner (Hidden inside Android APK) */}
        {!inAndroidApk && !apkBannerDismissed && activeTab === 'library' ? (
          <div className="apk-web-banner">
            <div style={{ minWidth: 0 }}>
              <div className="type-title-md">অ্যান্ড্রয়েড অ্যাপ (APK) ডাউনলোড করুন</div>
              <div className="type-caption" style={{ color: 'inherit', opacity: 0.86 }}>
                নেটিভ অফলাইন PDF রিডার ও দ্রুত পারফরম্যান্সের জন্য সর্বশেষ ভার্সন ইনস্টল করুন
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexShrink: 0, alignItems: 'center' }}>
              <a
                href={LATEST_APK_DIRECT_URL}
                className="m3e-btn filled compact"
                style={{ textDecoration: 'none' }}
                onClick={() => triggerHaptic('confirm')}
              >
                <IconDownload size={16} />
                <span>ডাউনলোড</span>
              </a>
              <SpringButton
                variant="outlined"
                compact
                onClick={() => {
                  setApkBannerDismissed(true);
                  try {
                    sessionStorage.setItem('oddhay_apk_banner_dismissed', '1');
                  } catch {
                    // Ignore
                  }
                }}
              >
                পরে
              </SpringButton>
            </div>
          </div>
        ) : null}

        {showInstallUi && !installBannerDismissed ? (
          <div className="pwa-install-bar">
            <div style={{ minWidth: 0 }}>
              <div className="type-title-md">ফোনে অ্যাপ হিসেবে ইনস্টল করুন</div>
              <div className="type-caption" style={{ color: 'inherit', opacity: 0.85 }}>
                হোম স্ক্রিন থেকে সরাসরি অফলাইনে সব পিডিএফ পড়ুন
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
              <SpringButton variant="filled" compact onClick={handleInstallPwa}>
                ইনস্টল
              </SpringButton>
              <SpringButton
                variant="outlined"
                compact
                onClick={() => setInstallBannerDismissed(true)}
              >
                পরে
              </SpringButton>
            </div>
          </div>
        ) : null}

        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '72px 0' }}>
            <LoadingIndicator size={54} label="তোমার পিডিএফ লাইব্রেরি লোড হচ্ছে..." />
          </div>
        ) : (
          <div key={currentViewKey} className="view-stage">
            {activeTab === 'library' ? (
              selectedSubject === 'overview' ? (
                <SubjectOverviewGrid
                  docs={docs}
                  chaptersBySubject={chaptersBySubject}
                  onSelectSubject={setSelectedSubject}
                  onQuickUpload={openUploadFor}
                />
              ) : currentSubjectObj ? (
                <ChapterAccordionList
                  key={currentSubjectObj.id}
                  subject={currentSubjectObj}
                  chapters={chaptersBySubject[currentSubjectObj.id] || currentSubjectObj.chapters}
                  docs={currentSubjectDocs}
                  onUploadToChapter={openUploadFor}
                  onSelectPdf={setActivePdfModal}
                  onQuickOpenDrive={handleOpenInGoogleDriveDirect}
                  onOpenAttachedLink={handleOpenDriveLink}
                  onToggleStar={handleToggleStar}
                  onRequestDelete={setPendingDeleteDoc}
                  onRequestDeleteChapter={handleRequestDeleteChapter}
                  onReorderChapterPdfs={handleReorderChapterPdfs}
                  onAddCustomChapter={handleAddCustomChapter}
                />
              ) : null
            ) : (
              <Suspense
                fallback={
                  <div style={{ display: 'flex', justifyContent: 'center', padding: '64px 0' }}>
                    <LoadingIndicator size={44} />
                  </div>
                }
              >
                {activeTab === 'search' ? (
                  <GlobalSearchView
                    docs={docs}
                    chaptersBySubject={chaptersBySubject}
                    onSelectPdf={setActivePdfModal}
                    onQuickOpenDrive={handleOpenInGoogleDriveDirect}
                    onOpenAttachedLink={handleOpenDriveLink}
                    onToggleStar={handleToggleStar}
                    onRequestDelete={setPendingDeleteDoc}
                  />
                ) : activeTab === 'saved' ? (
                  <SavedAndRecentView
                    docs={docs}
                    chaptersBySubject={chaptersBySubject}
                    onSelectPdf={setActivePdfModal}
                    onQuickOpenDrive={handleOpenInGoogleDriveDirect}
                    onOpenAttachedLink={handleOpenDriveLink}
                    onToggleStar={handleToggleStar}
                    onRequestDelete={setPendingDeleteDoc}
                  />
                ) : (
                  <SettingsView
                    stats={storageStats}
                    canInstallPwa={showInstallUi}
                    onInstallPwa={handleInstallPwa}
                    onClearAllData={handleClearAllData}
                    onAfterRestore={refreshData}
                    onNotify={notify}
                  />
                )}
              </Suspense>
            )}
          </div>
        )}
      </main>

      {prefs.showFloatingAddButton && activeTab !== 'settings' ? (
        <button
          type="button"
          className="m3e-fab"
          aria-label="নতুন পিডিএফ আপলোড করুন"
          onClick={() => {
            triggerHaptic('confirm');
            openUploadFor();
          }}
        >
          <IconUploadPdf size={20} />
          <span>পিডিএফ যোগ করুন</span>
        </button>
      ) : null}

      <Suspense fallback={null}>
        {uploadOpen ? (
          <UploadPdfSheet
            open={uploadOpen}
            initialSubjectId={uploadTargetSubject}
            initialChapterId={uploadTargetChapter}
            chaptersBySubject={chaptersBySubject}
            existingDocs={docs}
            onClose={handleCloseUpload}
            onSavePdfsBatch={handleSavePdfsBatch}
          />
        ) : null}

        {activePdfModal ? (
          <PdfActionModal
            doc={activePdfModal}
            chaptersBySubject={chaptersBySubject}
            onClose={handleCloseActionModal}
            onOpenInGoogleDrive={handleOpenInGoogleDriveDirect}
            onOpenInOtherApp={handleOpenInOtherApp}
            onOpenDriveLink={handleOpenDriveLink}
            onOpenInApp={handleOpenInApp}
            onOpenNewTab={handleOpenNewTab}
            onDownload={handleDownload}
            onToggleStar={handleToggleStar}
            onToggleRead={handleToggleRead}
            onUpdateDoc={handleUpdateDoc}
            onDeleteDoc={handleDeleteDoc}
          />
        ) : null}

        {inAppViewerDoc ? (
          <InAppPdfViewer
            doc={inAppViewerDoc}
            onClose={handleCloseInAppViewer}
            onOpenExternal={handleOpenInGoogleDriveDirect}
            onDownload={handleDownload}
          />
        ) : null}
      </Suspense>

      {pendingDeleteDoc ? (
        <ExpressiveSheet
          open={Boolean(pendingDeleteDoc)}
          title="পিডিএফ রিমুভ করবেন?"
          subtitle={pendingDeleteDoc.title}
          dismissible={!deletingDoc}
          onClose={handleCloseDeleteSheet}
        >
          <p className="type-body" style={{ color: 'var(--md-on-surface-variant)' }}>
            কনফার্ম করলে এই পিডিএফটি অ্যাপের লোকাল স্টোরেজ থেকে স্থায়ীভাবে রিমুভ হয়ে যাবে।
          </p>
          <div style={{ display: 'flex', gap: 10 }}>
            <SpringButton
              variant="danger-tonal"
              fullWidth
              haptic="confirm"
              disabled={deletingDoc}
              onClick={async () => {
                if (deletingDoc) return;
                const id = pendingDeleteDoc.id;
                setDeletingDoc(true);
                try {
                  await handleDeleteDoc(id);
                  setPendingDeleteDoc(null);
                } catch {
                  triggerHaptic('reject');
                  notify('পিডিএফ রিমুভ করতে সমস্যা হয়েছে।', 'error');
                } finally {
                  setDeletingDoc(false);
                }
              }}
            >
              <IconTrash size={18} />
              <span>{deletingDoc ? 'রিমুভ হচ্ছে...' : 'হ্যাঁ, রিমুভ করুন'}</span>
            </SpringButton>
            <SpringButton
              variant="outlined"
              fullWidth
              disabled={deletingDoc}
              onClick={handleCloseDeleteSheet}
            >
              বাতিল
            </SpringButton>
          </div>
        </ExpressiveSheet>
      ) : null}

      {pendingDeleteChapter ? (
        <ExpressiveSheet
          open={Boolean(pendingDeleteChapter)}
          title="কাস্টম অধ্যায় মুছে ফেলবেন?"
          subtitle={`${pendingDeleteChapter.chapter.ordinalBn} · ${pendingDeleteChapter.chapter.titleBn}`}
          dismissible={!deletingChapter}
          onClose={handleCloseDeleteChapterSheet}
        >
          <p className="type-body" style={{ color: 'var(--md-on-surface-variant)' }}>
            {pendingDeleteChapter.pdfCount > 0
              ? `এই কাস্টম অধ্যায়টির ভেতরে ${toBengaliDigits(pendingDeleteChapter.pdfCount)}টি পিডিএফ সংরক্ষিত আছে। কনফার্ম করলে এই অধ্যায় এবং এর ভেতরের সব ${toBengaliDigits(pendingDeleteChapter.pdfCount)}টি পিডিএফ স্থায়ীভাবে মুছে যাবে।`
              : 'কনফার্ম করলে এই কাস্টম অধ্যায়টি স্থায়ীভাবে মুছে যাবে।'}
          </p>
          <div style={{ display: 'flex', gap: 10 }}>
            <SpringButton
              variant="danger-tonal"
              fullWidth
              haptic="confirm"
              disabled={deletingChapter}
              onClick={async () => {
                if (deletingChapter) return;
                const { subjectId, chapter } = pendingDeleteChapter;
                setDeletingChapter(true);
                try {
                  await handleDeleteCustomChapter(subjectId, chapter.id);
                  setPendingDeleteChapter(null);
                } catch {
                  triggerHaptic('reject');
                  notify('কাস্টম অধ্যায় মুছতে সমস্যা হয়েছে।', 'error');
                } finally {
                  setDeletingChapter(false);
                }
              }}
            >
              <IconTrash size={18} />
              <span>{deletingChapter ? 'মুছে ফেলা হচ্ছে...' : 'হ্যাঁ, অধ্যায় মুছুন'}</span>
            </SpringButton>
            <SpringButton
              variant="outlined"
              fullWidth
              disabled={deletingChapter}
              onClick={handleCloseDeleteChapterSheet}
            >
              বাতিল
            </SpringButton>
          </div>
        </ExpressiveSheet>
      ) : null}

      <div className="toast-stack" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast-pill ${t.tone}`}>
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default App;
