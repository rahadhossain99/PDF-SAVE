import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChapterDefinition, PdfDocumentMeta, PdfTag, SubjectDefinition } from '../../types';
import { PDF_TAG_META } from '../../data/subjects';
import {
  IconChevronDown,
  IconPlus,
  IconUploadPdf,
  SubjectIcon
} from '../icons/Icons';
import { PdfListItem } from './PdfListItem';
import { SpringButton } from '../m3e/SpringButton';
import { WavyProgress } from '../m3e/WavyProgress';
import { formatBengaliOrdinalChapter, toBengaliDigits } from '../../utils/bengali';
import { triggerHaptic } from '../../physics/haptics';
import { useTheme } from '../../theme/ThemeProvider';

interface ChapterAccordionListProps {
  subject: SubjectDefinition;
  chapters: ChapterDefinition[];
  docs: PdfDocumentMeta[];
  onUploadToChapter: (subjectId: SubjectDefinition['id'], chapterId: string) => void;
  onSelectPdf: (doc: PdfDocumentMeta) => void;
  onQuickOpenDrive: (doc: PdfDocumentMeta) => void;
  onToggleStar: (doc: PdfDocumentMeta) => void;
  onRequestDelete: (doc: PdfDocumentMeta) => void;
  onReorderChapterPdfs: (chapterId: string, orderedIds: string[]) => Promise<void>;
  onAddCustomChapter: (subjectId: SubjectDefinition['id'], titleBn: string) => Promise<void>;
}

export const ChapterAccordionList: React.FC<ChapterAccordionListProps> = React.memo(({
  subject,
  chapters,
  docs,
  onUploadToChapter,
  onSelectPdf,
  onQuickOpenDrive,
  onToggleStar,
  onRequestDelete,
  onReorderChapterPdfs,
  onAddCustomChapter
}) => {
  const { prefs, updatePrefs } = useTheme();
  const isDark = prefs.colorMode === 'dark';

  const [activeTag, setActiveTag] = useState<PdfTag | 'all'>('all');
  const [collapsedIds, setCollapsedIds] = useState<Record<string, boolean>>({});
  const [addingChapter, setAddingChapter] = useState(false);
  const [newChapterTitle, setNewChapterTitle] = useState('');

  // Touch long-press + desktop drag reorder state
  const [dragState, setDragState] = useState<{
    chapterId: string;
    draggingId: string;
    overId: string | null;
  } | null>(null);
  const dragStateRef = useRef(dragState);
  dragStateRef.current = dragState;

  const longPressTimerRef = useRef<number | null>(null);
  const touchMoveRafRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number>(0);

  // Clean up timers & rAF on unmount
  useEffect(() => {
    return () => {
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
      }
      if (touchMoveRafRef.current !== null) {
        cancelAnimationFrame(touchMoveRafRef.current);
      }
    };
  }, []);

  // Single-pass tag counts and chapter coverage set
  const { tagCounts, coveredChapterIds } = useMemo(() => {
    const counts: Partial<Record<PdfTag, number>> = {};
    const covered = new Set<string>();
    for (const d of docs) {
      counts[d.tag] = (counts[d.tag] || 0) + 1;
      covered.add(d.chapterId);
    }
    return { tagCounts: counts, coveredChapterIds: covered };
  }, [docs]);

  const docsByChapter = useMemo(() => {
    const map: Record<string, PdfDocumentMeta[]> = {};
    for (const d of docs) {
      if (activeTag !== 'all' && d.tag !== activeTag) continue;
      if (!map[d.chapterId]) map[d.chapterId] = [];
      map[d.chapterId].push(d);
    }
    for (const key of Object.keys(map)) {
      map[key].sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt - b.createdAt);
    }
    return map;
  }, [docs, activeTag]);

  const docsByChapterRef = useRef(docsByChapter);
  docsByChapterRef.current = docsByChapter;

  const sortedChapters = useMemo(
    () => [...chapters].sort((a, b) => a.order - b.order),
    [chapters]
  );

  const visibleChapters = useMemo(() => {
    if (prefs.showEmptyChapters) return sortedChapters;
    return sortedChapters.filter((ch) => (docsByChapter[ch.id]?.length || 0) > 0);
  }, [sortedChapters, docsByChapter, prefs.showEmptyChapters]);

  const coveredCount = useMemo(() => {
    let count = 0;
    for (const ch of sortedChapters) {
      if (coveredChapterIds.has(ch.id)) count += 1;
    }
    return count;
  }, [sortedChapters, coveredChapterIds]);

  const toggleCollapse = useCallback((chapterId: string) => {
    triggerHaptic('tick');
    setCollapsedIds((prev) => ({ ...prev, [chapterId]: !prev[chapterId] }));
  }, []);

  const commitReorder = useCallback(
    async (chapterId: string, sourceId: string, targetId: string) => {
      if (sourceId === targetId) return;
      const list = docsByChapterRef.current[chapterId] || [];
      const ids = list.map((d) => d.id);
      const fromIdx = ids.indexOf(sourceId);
      const toIdx = ids.indexOf(targetId);
      if (fromIdx === -1 || toIdx === -1) return;

      const nextIds = [...ids];
      const [moved] = nextIds.splice(fromIdx, 1);
      nextIds.splice(toIdx, 0, moved);
      triggerHaptic('confirm');
      await onReorderChapterPdfs(chapterId, nextIds);
    },
    [onReorderChapterPdfs]
  );

  const clearLongPress = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }, []);

  const handleDragStartId = useCallback((chapterId: string, docId: string) => {
    setDragState({ chapterId, draggingId: docId, overId: docId });
  }, []);

  // Bail out when overId hasn't changed to prevent 60Hz full-list re-renders during drag
  const handleDragOverId = useCallback((chapterId: string, docId: string) => {
    setDragState((prev) => {
      if (!prev || prev.chapterId !== chapterId || prev.overId === docId) return prev;
      return { ...prev, overId: docId };
    });
  }, []);

  const handleDragEndId = useCallback(
    async (chapterId: string) => {
      const current = dragStateRef.current;
      setDragState(null);
      if (
        current &&
        current.chapterId === chapterId &&
        current.overId &&
        current.overId !== current.draggingId
      ) {
        await commitReorder(chapterId, current.draggingId, current.overId);
      }
    },
    [commitReorder]
  );

  const handleTouchStartId = useCallback(
    (chapterId: string, docId: string, e: React.TouchEvent<HTMLDivElement>) => {
      if (activeTag !== 'all') return;
      const list = docsByChapterRef.current[chapterId] || [];
      if (list.length < 2) return;

      touchStartYRef.current = e.touches[0]?.clientY || 0;
      clearLongPress();
      longPressTimerRef.current = window.setTimeout(() => {
        triggerHaptic('long-press');
        setDragState({ chapterId, draggingId: docId, overId: docId });
      }, 260);
    },
    [activeTag, clearLongPress]
  );

  const handleTouchMoveRow = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      const touch = e.touches[0];
      if (!touch) return;

      const currentDrag = dragStateRef.current;
      if (!currentDrag) {
        if (Math.abs(touch.clientY - touchStartYRef.current) > 12) {
          clearLongPress();
        }
        return;
      }

      const clientX = touch.clientX;
      const clientY = touch.clientY;
      if (touchMoveRafRef.current !== null) return;

      touchMoveRafRef.current = requestAnimationFrame(() => {
        touchMoveRafRef.current = null;
        const active = dragStateRef.current;
        if (!active) return;
        const el = document.elementFromPoint(clientX, clientY);
        const rowEl = el?.closest('[data-pdf-id]') as HTMLElement | null;
        const targetId = rowEl?.getAttribute('data-pdf-id');
        if (targetId && targetId !== active.overId) {
          const list = docsByChapterRef.current[active.chapterId] || [];
          if (list.some((d) => d.id === targetId)) {
            triggerHaptic('tick');
            setDragState((prev) =>
              !prev || prev.overId === targetId ? prev : { ...prev, overId: targetId }
            );
          }
        }
      });
    },
    [clearLongPress]
  );

  const handleTouchEndRow = useCallback(async () => {
    clearLongPress();
    const current = dragStateRef.current;
    if (!current) return;
    const { chapterId, draggingId, overId } = current;
    setDragState(null);
    if (overId && overId !== draggingId) {
      await commitReorder(chapterId, draggingId, overId);
    }
  }, [clearLongPress, commitReorder]);

  const handleCreateChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newChapterTitle.trim();
    if (!cleaned) return;
    await onAddCustomChapter(subject.id, cleaned);
    setNewChapterTitle('');
    setAddingChapter(false);
  };

  return (
    <div>
      {/* Subject Header Banner */}
      <section className="hero-surface">
        <div className="hero-surface-accent" />
        <div className="hero-top">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <span
              className="hero-subject-badge"
              style={{
                background: isDark ? subject.darkContainerHex : subject.containerHex,
                color: isDark ? subject.darkOnContainerHex : subject.onContainerHex
              }}
            >
              <SubjectIcon iconKey={subject.iconKey} size={24} />
            </span>
            <div>
              <h1 className="type-headline">{subject.fullNameBn}</h1>
              <div className="type-caption">{subject.paperLabelBn}</div>
            </div>
          </div>

          <SpringButton
            variant="filled"
            compact
            onClick={() => onUploadToChapter(subject.id, sortedChapters[0]?.id || '')}
          >
            <IconUploadPdf size={16} />
            <span>আপলোড</span>
          </SpringButton>
        </div>

        <div style={{ marginTop: 14 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 6
            }}
          >
            <span className="type-label tnum">
              মোট {toBengaliDigits(docs.length)}টি পিডিএফ · {toBengaliDigits(coveredCount)}/
              {toBengaliDigits(sortedChapters.length)} অধ্যায়
            </span>
            <button
              type="button"
              className="type-label"
              style={{ color: 'var(--md-primary)' }}
              onClick={() => {
                triggerHaptic('toggle');
                updatePrefs({ showEmptyChapters: !prefs.showEmptyChapters });
              }}
            >
              {prefs.showEmptyChapters ? 'শুধু পিডিএফ আছে' : 'সব অধ্যায় দেখুন'}
            </button>
          </div>
          <WavyProgress
            value={sortedChapters.length > 0 ? coveredCount / sortedChapters.length : 0}
            height={9}
            accentColor={subject.accentHex}
          />
        </div>

        {/* Tag Filter Chips */}
        <div className="chip-wrap" style={{ marginTop: 14 }}>
          <button
            type="button"
            className={`filter-chip ${activeTag === 'all' ? 'active' : ''}`}
            onClick={() => {
              triggerHaptic('tick');
              setActiveTag('all');
            }}
          >
            সব ({toBengaliDigits(docs.length)})
          </button>
          {(Object.keys(PDF_TAG_META) as PdfTag[]).map((tagKey) => {
            const count = tagCounts[tagKey] || 0;
            if (count === 0) return null;
            return (
              <button
                key={tagKey}
                type="button"
                className={`filter-chip ${activeTag === tagKey ? 'active' : ''}`}
                onClick={() => {
                  triggerHaptic('tick');
                  setActiveTag(tagKey);
                }}
              >
                {PDF_TAG_META[tagKey].labelBn} ({toBengaliDigits(count)})
              </button>
            );
          })}
        </div>
      </section>

      {/* Serial Chapter Accordion List */}
      {visibleChapters.length === 0 ? (
        <div
          className="hero-surface"
          style={{ textAlign: 'center', padding: '32px 20px' }}
        >
          <h3 className="type-title-md">এই ফিল্টারে এখনো কোনো পিডিএফ নেই</h3>
          <p className="type-caption" style={{ marginTop: 6 }}>
            নিচের বাটনে ট্যাপ করে প্রথম পিডিএফটি অধ্যায় অনুযায়ী সেভ করুন।
          </p>
          <div style={{ marginTop: 14, display: 'flex', justifyContent: 'center', gap: 10 }}>
            <SpringButton
              variant="filled"
              compact
              onClick={() => onUploadToChapter(subject.id, sortedChapters[0]?.id || '')}
            >
              <IconUploadPdf size={16} />
              <span>পিডিএফ আপলোড</span>
            </SpringButton>
            {!prefs.showEmptyChapters ? (
              <SpringButton
                variant="outlined"
                compact
                onClick={() => updatePrefs({ showEmptyChapters: true })}
              >
                সব অধ্যায় দেখুন
              </SpringButton>
            ) : null}
          </div>
        </div>
      ) : (
        visibleChapters.map((chapter) => {
          const items = docsByChapter[chapter.id] || [];
          const isExpanded =
            collapsedIds[chapter.id] === undefined ? items.length > 0 : !collapsedIds[chapter.id];
          const canReorder = activeTag === 'all' && items.length > 1;

          return (
            <section key={chapter.id} className="chapter-section">
              <div
                className={`chapter-header-btn ${isExpanded ? 'expanded' : ''} ${
                  items.length > 0 ? 'has-pdfs' : ''
                }`}
                role="button"
                tabIndex={0}
                onClick={() => toggleCollapse(chapter.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    toggleCollapse(chapter.id);
                  }
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                  <span className="chapter-order-chip tnum">{toBengaliDigits(chapter.order)}</span>
                  <div style={{ minWidth: 0 }}>
                    <div className="type-caption" style={{ color: 'var(--md-primary)', fontWeight: 700 }}>
                      {chapter.ordinalBn}
                    </div>
                    <div className="type-title-md">{chapter.titleBn}</div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                  <span className="tonal-pill tnum" style={{ padding: '4px 10px' }}>
                    {toBengaliDigits(items.length)}টি
                  </span>
                  <button
                    type="button"
                    className="icon-btn tonal"
                    style={{ width: 34, height: 34 }}
                    title={`${chapter.ordinalBn}-এ পিডিএফ যোগ করুন`}
                    aria-label={`${chapter.ordinalBn}-এ পিডিএফ যোগ করুন`}
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerHaptic('confirm');
                      onUploadToChapter(subject.id, chapter.id);
                    }}
                  >
                    <IconPlus size={17} />
                  </button>
                  <span
                    style={{
                      display: 'inline-flex',
                      transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                      transition: 'transform 240ms var(--md-ease-spatial)'
                    }}
                  >
                    <IconChevronDown size={19} />
                  </span>
                </div>
              </div>

              {isExpanded ? (
                <div className="chapter-body">
                  {items.length > 0 ? (
                    <>
                      <div className="connected-group">
                        {items.map((doc, idx) => (
                          <PdfListItem
                            key={doc.id}
                            doc={doc}
                            chapterId={chapter.id}
                            serialNumber={idx + 1}
                            draggableRow={canReorder}
                            isDragging={dragState?.draggingId === doc.id}
                            isDragTarget={
                              dragState?.chapterId === chapter.id &&
                              dragState?.overId === doc.id &&
                              dragState?.draggingId !== doc.id
                            }
                            onDragStartId={handleDragStartId}
                            onDragOverId={handleDragOverId}
                            onDragEndId={handleDragEndId}
                            onTouchStartId={handleTouchStartId}
                            onTouchMoveRow={handleTouchMoveRow}
                            onTouchEndRow={handleTouchEndRow}
                            onSelect={onSelectPdf}
                            onQuickOpenDrive={onQuickOpenDrive}
                            onToggleStar={onToggleStar}
                            onRequestDelete={onRequestDelete}
                          />
                        ))}
                      </div>
                      {canReorder ? (
                        <div className="type-caption" style={{ padding: '6px 10px 2px', fontSize: '0.72rem' }}>
                          টিপস: যেকোনো পিডিএফ-এ আঙ্গুল দিয়ে চেপে ধরে উপরে-নিচে সরিয়ে সিরিয়াল বদলাতে পারবেন
                        </div>
                      ) : null}
                    </>
                  ) : (
                    <div className="chapter-empty-row">
                      <span>এই অধ্যায়ে এখনো কোনো পিডিএফ যোগ করা হয়নি</span>
                      <SpringButton
                        variant="tonal"
                        compact
                        onClick={() => onUploadToChapter(subject.id, chapter.id)}
                      >
                        <IconPlus size={15} />
                        <span>যোগ করুন</span>
                      </SpringButton>
                    </div>
                  )}
                </div>
              ) : null}
            </section>
          );
        })
      )}

      {/* Add Custom Chapter Section — cleanly spaced well above the FAB */}
      <div style={{ marginTop: 22, paddingBottom: 16 }}>
        {addingChapter ? (
          <form onSubmit={handleCreateChapter} className="hero-surface" style={{ marginBottom: 0 }}>
            <div className="field-group">
              <label className="field-label" htmlFor="custom-chapter-input">
                নতুন অধ্যায়ের নাম ({formatBengaliOrdinalChapter(sortedChapters.length + 1)})
              </label>
              <input
                id="custom-chapter-input"
                type="text"
                className="m3e-input"
                placeholder="যেমন: মডেল টেস্ট ও বোর্ড প্রশ্ন"
                value={newChapterTitle}
                onChange={(e) => setNewChapterTitle(e.target.value)}
                autoFocus
              />
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
              <SpringButton type="submit" variant="filled" compact>
                অধ্যায় সেভ করুন
              </SpringButton>
              <SpringButton
                type="button"
                variant="outlined"
                compact
                onClick={() => setAddingChapter(false)}
              >
                বাতিল
              </SpringButton>
            </div>
          </form>
        ) : (
          <SpringButton
            variant="outlined"
            fullWidth
            onClick={() => setAddingChapter(true)}
          >
            <IconPlus size={18} />
            <span>নতুন কাস্টম অধ্যায় যোগ করুন</span>
          </SpringButton>
        )}
      </div>
    </div>
  );
});
