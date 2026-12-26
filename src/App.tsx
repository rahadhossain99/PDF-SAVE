import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
  deletePdfDocument,
  getAllCustomChapters,
  getAllPdfMetadata,
  getStorageQuota,
  requestPersistentStorage,
  saveCustomChapter,
  savePdfDocument,
  updatePdfMetadata
} from './db/indexedDb';
import {
  downloadPdfToDevice,
  openPdfInGoogleDriveOrExternalApp,
  openPdfInNewTab
} from './services/externalOpenService';
import {
  isRunningStandalonePwa,
  promptPwaInstall,
  subscribeInstallAvailability
} from './services/pwaService';
import { formatBengaliOrdinalChapter } from './utils/bengali';
import { useTheme } from './theme/ThemeProvider';
import { FloatingNavBar } from './components/m3e/FloatingNavBar';
import { LoadingIndicator } from './components/m3e/LoadingIndicator';
import { SpringButton } from './components/m3e/SpringButton';
import { ExpressiveSheet } from './components/m3e/ExpressiveSheet';
import { SubjectRail } from './components/subjects/SubjectRail';
import { SubjectOverviewGrid } from './components/subjects/SubjectOverviewGrid';
import { ChapterAccordionList } from './components/chapters/ChapterAccordionList';
import { UploadPdfSheet } from './components/upload/UploadPdfSheet';
import { PdfActionModal } from './components/reader/PdfActionModal';
import { InAppPdfViewer } from './components/reader/InAppPdfViewer';
import { GlobalSearchView } from './components/search/GlobalSearchView';
import { SavedAndRecentView } from './components/bookmarks/SavedAndRecentView';
import { SettingsView } from './components/settings/SettingsView';
import {
  IconInstallApp,
  IconMoon,
  IconPdfFile,
  IconSun,
  IconTrash,
  IconUploadPdf
} from './components/icons/Icons';
import { triggerHaptic } from './physics/haptics';
import { playMicroSound } from './physics/microAcoustics';

export const App: React.FC = () => {
  const { prefs, setColorMode } = useTheme();

  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ActiveTab>('library');
  const [selectedSubject, setSelectedSubject] = useState<SubjectId | 'overview'>('bio-1');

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

  const [canInstallPwa, setCanInstallPwa] = useState(false);
  const [installBannerDismissed, setInstallBannerDismissed] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((text: string, tone: 'neutral' | 'success' | 'error' = 'neutral') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const refreshData = useCallback(async () => {
    const [allDocs, allCustom, storageEst] = await Promise.all([
      getAllPdfMetadata(),
      getAllCustomChapters(),
      getStorageQuota()
    ]);
    setDocs(allDocs);
    setCustomChapters(allCustom);
    setQuota(storageEst);
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await requestPersistentStorage();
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

  const countsBySubject = useMemo(() => countBySubject(docs), [docs]);

  const storageStats = useMemo<StorageStats>(
    () => ({
      totalPdfs: docs.length,
      totalBytes: docs.reduce((sum, d) => sum + d.fileSize, 0),
      quotaBytes: quota.quotaBytes,
      usageBytes: quota.usageBytes,
      starredCount: docs.filter((d) => d.isStarred).length,
      readCount: docs.filter((d) => d.isRead).length,
      bySubject: countsBySubject
    }),
    [docs, quota, countsBySubject]
  );

  const openUploadFor = (subjectId?: SubjectId, chapterId?: string) => {
    const targetSub =
      subjectId || (selectedSubject !== 'overview' ? selectedSubject : 'bio-1');
    setUploadTargetSubject(targetSub);
    setUploadTargetChapter(chapterId || chaptersBySubject[targetSub]?.[0]?.id || '');
    setUploadOpen(true);
  };

  const handleSavePdf = async (
    metaInput: Omit<PdfDocumentMeta, 'id' | 'createdAt' | 'updatedAt' | 'sortOrder'>,
    file: File
  ) => {
    const now = Date.now();
    const chapterDocs = docs.filter(
      (d) => d.subjectId === metaInput.subjectId && d.chapterId === metaInput.chapterId
    );
    const meta: PdfDocumentMeta = {
      ...metaInput,
      id: `pdf_${now}_${Math.random().toString(36).slice(2, 8)}`,
      createdAt: now,
      updatedAt: now,
      sortOrder: chapterDocs.length + 1
    };

    await savePdfDocument(meta, file);
    await refreshData();
    setActiveTab('library');
    setSelectedSubject(meta.subjectId);
    notify(`"${meta.title}" অ্যাপের লোকাল স্টোরেজে সুরক্ষিতভাবে সেভ হয়েছে।`, 'success');
  };

  const recordOpen = async (doc: PdfDocumentMeta) => {
    const updated: PdfDocumentMeta = {
      ...doc,
      lastOpenedAt: Date.now(),
      readCount: doc.readCount + 1,
      updatedAt: Date.now()
    };
    await updatePdfMetadata(updated);
    setDocs((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
    if (activePdfModal?.id === updated.id) {
      setActivePdfModal(updated);
    }
  };

  const handleOpenInDriveOrExternal = async (
    doc: PdfDocumentMeta,
    preferDriveLink = false
  ) => {
    await recordOpen(doc);
    const outcome = await openPdfInGoogleDriveOrExternalApp(doc, preferDriveLink);
    notify(outcome.messageBn, outcome.ok ? 'success' : 'error');
  };

  const handleOpenInApp = async (doc: PdfDocumentMeta) => {
    await recordOpen(doc);
    setActivePdfModal(null);
    setInAppViewerDoc(doc);
  };

  const handleOpenNewTab = async (doc: PdfDocumentMeta) => {
    await recordOpen(doc);
    const ok = await openPdfInNewTab(doc);
    if (!ok) notify('পিডিএফ ফাইলটি ওপেন করা যায়নি।', 'error');
  };

  const handleDownload = async (doc: PdfDocumentMeta) => {
    const ok = await downloadPdfToDevice(doc);
    notify(
      ok ? 'পিডিএফ ডাউনলোড শুরু হয়েছে।' : 'ডাউনলোড করা যায়নি।',
      ok ? 'success' : 'error'
    );
  };

  const handleToggleStar = async (doc: PdfDocumentMeta) => {
    const updated: PdfDocumentMeta = {
      ...doc,
      isStarred: !doc.isStarred,
      updatedAt: Date.now()
    };
    await updatePdfMetadata(updated);
    setDocs((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
    if (activePdfModal?.id === updated.id) setActivePdfModal(updated);
  };

  const handleToggleRead = async (doc: PdfDocumentMeta) => {
    const updated: PdfDocumentMeta = {
      ...doc,
      isRead: !doc.isRead,
      updatedAt: Date.now()
    };
    await updatePdfMetadata(updated);
    setDocs((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
    if (activePdfModal?.id === updated.id) setActivePdfModal(updated);
  };

  const handleUpdateDoc = async (updated: PdfDocumentMeta) => {
    await updatePdfMetadata(updated);
    await refreshData();
    setActivePdfModal(updated);
    notify('পিডিএফ তথ্য আপডেট করা হয়েছে।', 'success');
  };

  const handleDeleteDoc = async (id: string) => {
    await deletePdfDocument(id);
    await refreshData();
    if (activePdfModal?.id === id) setActivePdfModal(null);
    if (inAppViewerDoc?.id === id) setInAppViewerDoc(null);
    triggerHaptic('confirm');
    playMicroSound('pop');
    notify('পিডিএফ রিমুভ করা হয়েছে।', 'neutral');
  };

  const handleAddCustomChapter = async (subjectId: SubjectId, titleBn: string) => {
    const currentList = chaptersBySubject[subjectId] || [];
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
    await refreshData();
    notify(`"${record.ordinalBn} · ${record.titleBn}" যোগ করা হয়েছে।`, 'success');
  };

  const handleInstallPwa = async () => {
    const res = await promptPwaInstall();
    if (res === 'accepted') {
      notify('অধ্যায় অ্যাপ ইনস্টল শুরু হয়েছে!', 'success');
    } else if (res === 'unavailable') {
      notify('ব্রাউজারের উপরের ডানদিকে ⋮ মেনু থেকে "Install app" বা "Add to Home screen" ট্যাপ করুন।');
    }
  };

  const handleClearAllData = async () => {
    await clearAllVaultData();
    await refreshData();
    notify('সব সংরক্ষিত পিডিএফ ও কাস্টম অধ্যায় মুছে ফেলা হয়েছে।', 'neutral');
  };

  const currentSubjectObj =
    selectedSubject !== 'overview' ? getSubjectById(selectedSubject) : null;

  const currentSubjectDocs = useMemo(
    () =>
      selectedSubject !== 'overview'
        ? docs.filter((d) => d.subjectId === selectedSubject)
        : [],
    [docs, selectedSubject]
  );

  return (
    <div className="app-shell">
      <FloatingNavBar
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        onOpenUpload={() => openUploadFor()}
        totalPdfs={docs.length}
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
              {canInstallPwa && !isRunningStandalonePwa() ? (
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

        {canInstallPwa && !installBannerDismissed && !isRunningStandalonePwa() ? (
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
        ) : activeTab === 'library' ? (
          selectedSubject === 'overview' ? (
            <SubjectOverviewGrid
              docs={docs}
              chaptersBySubject={chaptersBySubject}
              onSelectSubject={(id) => setSelectedSubject(id)}
              onQuickUpload={(subId) => openUploadFor(subId)}
            />
          ) : currentSubjectObj ? (
            <ChapterAccordionList
              subject={currentSubjectObj}
              chapters={chaptersBySubject[currentSubjectObj.id] || currentSubjectObj.chapters}
              docs={currentSubjectDocs}
              onUploadToChapter={(subId, chapId) => openUploadFor(subId, chapId)}
              onSelectPdf={setActivePdfModal}
              onQuickOpenDrive={(doc) => handleOpenInDriveOrExternal(doc, false)}
              onToggleStar={handleToggleStar}
              onRequestDelete={setPendingDeleteDoc}
              onAddCustomChapter={handleAddCustomChapter}
            />
          ) : null
        ) : activeTab === 'search' ? (
          <GlobalSearchView
            docs={docs}
            chaptersBySubject={chaptersBySubject}
            onSelectPdf={setActivePdfModal}
            onQuickOpenDrive={(doc) => handleOpenInDriveOrExternal(doc, false)}
            onToggleStar={handleToggleStar}
            onRequestDelete={setPendingDeleteDoc}
          />
        ) : activeTab === 'saved' ? (
          <SavedAndRecentView
            docs={docs}
            chaptersBySubject={chaptersBySubject}
            onSelectPdf={setActivePdfModal}
            onQuickOpenDrive={(doc) => handleOpenInDriveOrExternal(doc, false)}
            onToggleStar={handleToggleStar}
            onRequestDelete={setPendingDeleteDoc}
          />
        ) : (
          <SettingsView
            stats={storageStats}
            canInstallPwa={canInstallPwa}
            onInstallPwa={handleInstallPwa}
            onClearAllData={handleClearAllData}
            onNotify={notify}
          />
        )}
      </main>

      {activeTab !== 'settings' ? (
        <button
          type="button"
          className="m3e-fab"
          aria-label="নতুন পিডিএফ আপলোড করুন"
          onClick={() => {
            triggerHaptic('confirm');
            openUploadFor();
          }}
        >
          <IconUploadPdf size={21} />
          <span>পিডিএফ যোগ করুন</span>
        </button>
      ) : null}

      {/* PDF-Only Upload Sheet */}
      <UploadPdfSheet
        open={uploadOpen}
        initialSubjectId={uploadTargetSubject}
        initialChapterId={uploadTargetChapter}
        chaptersBySubject={chaptersBySubject}
        existingDocs={docs}
        onClose={() => setUploadOpen(false)}
        onSavePdf={handleSavePdf}
      />

      {/* PDF Detail & Google Drive / External App Action Sheet */}
      <PdfActionModal
        doc={activePdfModal}
        chaptersBySubject={chaptersBySubject}
        onClose={() => setActivePdfModal(null)}
        onOpenInDriveOrExternal={handleOpenInDriveOrExternal}
        onOpenInApp={handleOpenInApp}
        onOpenNewTab={handleOpenNewTab}
        onDownload={handleDownload}
        onToggleStar={handleToggleStar}
        onToggleRead={handleToggleRead}
        onUpdateDoc={handleUpdateDoc}
        onDeleteDoc={handleDeleteDoc}
      />

      {/* Quick Remove Confirmation Sheet (1-tap Remove -> 1-tap Confirm) */}
      <ExpressiveSheet
        open={Boolean(pendingDeleteDoc)}
        title="পিডিএফ রিমুভ করবেন?"
        subtitle={pendingDeleteDoc?.title}
        onClose={() => setPendingDeleteDoc(null)}
      >
        <p className="type-body" style={{ color: 'var(--md-on-surface-variant)' }}>
          কনফার্ম করলে এই পিডিএফটি অ্যাপের লোকাল স্টোরেজ থেকে স্থায়ীভাবে রিমুভ হয়ে যাবে।
        </p>
        <div style={{ display: 'flex', gap: 10 }}>
          <SpringButton
            variant="danger-tonal"
            fullWidth
            haptic="confirm"
            onClick={async () => {
              if (!pendingDeleteDoc) return;
              const id = pendingDeleteDoc.id;
              setPendingDeleteDoc(null);
              await handleDeleteDoc(id);
            }}
          >
            <IconTrash size={18} />
            <span>হ্যাঁ, রিমুভ করুন</span>
          </SpringButton>
          <SpringButton
            variant="outlined"
            fullWidth
            onClick={() => setPendingDeleteDoc(null)}
          >
            বাতিল
          </SpringButton>
        </div>
      </ExpressiveSheet>

      {/* Fullscreen In-App PDF Viewer */}
      <InAppPdfViewer
        doc={inAppViewerDoc}
        onClose={() => setInAppViewerDoc(null)}
        onOpenExternal={(doc) => handleOpenInDriveOrExternal(doc, false)}
        onDownload={handleDownload}
      />

      {/* Toast Notifications */}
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
