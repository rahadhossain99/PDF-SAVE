import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChapterDefinition, PdfDocumentMeta, PdfTag, SubjectDefinition } from '../../types';
import { PDF_TAG_META } from '../../data/subjects';
import {
  IconChevronDown,
  IconPlus,
  IconTrash,
  IconUploadPdf,
  SubjectIcon
} from '../icons/Icons';
import { PdfListItem } from './PdfListItem';
import { SpringButton } from '../m3e/SpringButton';
import { WavyProgress } from '../m3e/WavyProgress';
import { formatBengaliOrdinalChapter, toBengaliDigits } from '../../utils/bengali';
import { loadCollapsedChapters, saveCollapsedChapters } from '../../utils/scrollPersistence';
import { triggerHaptic } from '../../physics/haptics';
import { useTheme } from '../../theme/ThemeProvider';
import { notifySwipeOpened, subscribeSwipeClose } from '../../utils/swipeCoordinator';

const CHAPTER_SWIPE_WIDTH = 96;
const CHAPTER_SWIPE_DEADZONE_PX = 20;
const CHAPTER_SWIPE_AXIS_RATIO = 1.6;
const CHAPTER_VERTICAL_LOCK_PX = 10;
const CHAPTER_DELETE_TAP_SLOP_PX = 22;

interface ChapterAccordionListProps {
  subject: SubjectDefinition;
  chapters: ChapterDefinition[];
  docs: PdfDocumentMeta[];
  onUploadToChapter: (subjectId: SubjectDefinition['id'], chapterId: string) => void;
  onSelectPdf: (doc: PdfDocumentMeta) => void;
  onQuickOpenDrive: (doc: PdfDocumentMeta) => void;
  onOpenAttachedLink: (doc: PdfDocumentMeta) => void;
  onToggleStar: (doc: PdfDocumentMeta) => void;
  onRequestDelete: (doc: PdfDocumentMeta) => void;
  onRequestDeleteChapter: (
    subjectId: SubjectDefinition['id'],
    chapter: ChapterDefinition,
    totalPdfCount: number
  ) => void;
  onReorderChapterPdfs: (chapterId: string, orderedIds: string[]) => Promise<void>;
  onAddCustomChapter: (subjectId: SubjectDefinition['id'], titleBn: string) => Promise<void>;
}

interface ChapterHeaderRowProps {
  subjectId: SubjectDefinition['id'];
  chapter: ChapterDefinition;
  visibleItemCount: number;
  totalItemCount: number;
  isExpanded: boolean;
  showChevron: boolean;
  canSwipeDelete: boolean;
  onToggleCollapse: (chapterId: string) => void;
  onUploadToChapter: (subjectId: SubjectDefinition['id'], chapterId: string) => void;
  onRequestDeleteChapter: (
    subjectId: SubjectDefinition['id'],
    chapter: ChapterDefinition,
    totalPdfCount: number
  ) => void;
}

const ChapterHeaderRow: React.FC<ChapterHeaderRowProps> = React.memo(({
  subjectId,
  chapter,
  visibleItemCount,
  totalItemCount,
  isExpanded,
  showChevron,
  canSwipeDelete,
  onToggleCollapse,
  onUploadToChapter,
  onRequestDeleteChapter
}) => {
  const swipeKey = `chapter:${chapter.id}`;
  const shellRef = useRef<HTMLDivElement | null>(null);
  const fgRef = useRef<HTMLDivElement | null>(null);
  const [swipeOpen, setSwipeOpen] = useState(false);
  const swipeOpenRef = useRef(false);
  swipeOpenRef.current = swipeOpen;

  const suppressClickRef = useRef(false);
  const deleteTapRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    lastHandledAt: number;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    lastHandledAt: 0
  });
  const gestureRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    baseOffset: number;
    currentOffset: number;
    lastX: number;
    lastTime: number;
    velocityX: number;
    axis: 'idle' | 'vertical' | 'horizontal';
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    baseOffset: 0,
    currentOffset: 0,
    lastX: 0,
    lastTime: 0,
    velocityX: 0,
    axis: 'idle'
  });

  const applyTransform = (x: number, draggingNow: boolean) => {
    const el = fgRef.current;
    if (!el) return;
    if (draggingNow) {
      el.classList.add('swiping');
    } else {
      el.classList.remove('swiping');
    }
    el.style.transform = x === 0 ? '' : `translate3d(${x}px, 0, 0)`;
  };

  const closeSwipe = () => {
    gestureRef.current.active = false;
    gestureRef.current.axis = 'idle';
    setSwipeOpen(false);
    applyTransform(0, false);
  };

  const fireDeleteChapter = (fromPointerUp: boolean) => {
    if (!canSwipeDelete) return;
    const now = performance.now();
    if (now - deleteTapRef.current.lastHandledAt < 350) return;
    deleteTapRef.current.lastHandledAt = now;
    suppressClickRef.current = true;
    triggerHaptic('tick');

    if (fromPointerUp) {
      window.setTimeout(() => {
        closeSwipe();
        onRequestDeleteChapter(subjectId, chapter, totalItemCount);
      }, 45);
    } else {
      closeSwipe();
      onRequestDeleteChapter(subjectId, chapter, totalItemCount);
    }

    window.setTimeout(() => {
      suppressClickRef.current = false;
    }, 280);
  };

  useEffect(() => {
    if (!canSwipeDelete && swipeOpenRef.current) {
      closeSwipe();
    }
  }, [canSwipeDelete]);

  useEffect(() => {
    if (!canSwipeDelete) return;
    return subscribeSwipeClose((openedKey) => {
      if (openedKey !== swipeKey && swipeOpenRef.current) {
        closeSwipe();
      }
    });
  }, [canSwipeDelete, swipeKey]);

  useEffect(() => {
    if (!swipeOpen) return;
    const onDocPointerDown = (e: PointerEvent) => {
      const shell = shellRef.current;
      if (shell && !shell.contains(e.target as Node)) {
        closeSwipe();
      }
    };
    document.addEventListener('pointerdown', onDocPointerDown, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', onDocPointerDown);
    };
  }, [swipeOpen]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canSwipeDelete) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target && target.closest('button')) return;

    const base = swipeOpenRef.current ? -CHAPTER_SWIPE_WIDTH : 0;
    gestureRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      baseOffset: base,
      currentOffset: base,
      lastX: e.clientX,
      lastTime: performance.now(),
      velocityX: 0,
      axis: 'idle'
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canSwipeDelete) return;
    const g = gestureRef.current;
    if (!g.active || g.pointerId !== e.pointerId) return;

    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (g.axis === 'vertical') return;

    if (g.axis === 'idle') {
      if (absY >= CHAPTER_VERTICAL_LOCK_PX && absY * 1.1 >= absX) {
        g.axis = 'vertical';
        return;
      }

      if (absX >= CHAPTER_SWIPE_DEADZONE_PX && absX > absY * CHAPTER_SWIPE_AXIS_RATIO) {
        if ((g.baseOffset === 0 && dx < 0) || (g.baseOffset < 0 && dx !== 0)) {
          g.axis = 'horizontal';
          suppressClickRef.current = true;
          notifySwipeOpened(swipeKey);
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Ignore pointer capture errors
          }
        } else {
          g.axis = 'vertical';
          return;
        }
      } else {
        return;
      }
    }

    const now = performance.now();
    const dt = Math.max(1, now - g.lastTime);
    g.velocityX = ((e.clientX - g.lastX) / dt) * 1000;
    g.lastX = e.clientX;
    g.lastTime = now;

    const effectiveDx = g.baseOffset === 0 ? dx + CHAPTER_SWIPE_DEADZONE_PX : dx;
    let next = g.baseOffset + effectiveDx;
    if (next > 0) next = 0;
    if (next < -CHAPTER_SWIPE_WIDTH) {
      const extra = -CHAPTER_SWIPE_WIDTH - next;
      next = -CHAPTER_SWIPE_WIDTH - Math.min(20, Math.pow(extra, 0.72));
    }

    g.currentOffset = next;
    applyTransform(next, true);
  };

  const finishSwipe = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    if (!g.active || g.pointerId !== e.pointerId) return;
    g.active = false;

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    if (g.axis !== 'horizontal') {
      g.axis = 'idle';
      return;
    }

    g.axis = 'idle';
    const shouldOpen =
      g.currentOffset <= -CHAPTER_SWIPE_WIDTH * 0.46 ||
      (g.velocityX < -420 && g.currentOffset < -18);

    if (shouldOpen) {
      if (!swipeOpenRef.current) triggerHaptic('tick');
      setSwipeOpen(true);
      applyTransform(-CHAPTER_SWIPE_WIDTH, false);
      notifySwipeOpened(swipeKey);
    } else {
      if (swipeOpenRef.current) triggerHaptic('tick');
      setSwipeOpen(false);
      applyTransform(0, false);
    }

    window.setTimeout(() => {
      suppressClickRef.current = false;
    }, 120);
  };

  const headerInner = (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
        <span className="chapter-order-chip tnum">{toBengaliDigits(chapter.order)}</span>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span className="type-caption" style={{ color: 'var(--md-primary)', fontWeight: 700 }}>
              {chapter.ordinalBn}
            </span>
            {chapter.isCustom ? <span className="chapter-custom-badge">কাস্টম</span> : null}
          </div>
          <div className="type-title-md">{chapter.titleBn}</div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
        <span className="tonal-pill tnum" style={{ padding: '4px 10px' }}>
          {toBengaliDigits(visibleItemCount)}টি
        </span>
        <button
          type="button"
          className="icon-btn tonal"
          style={{ width: 38, height: 38 }}
          title={`${chapter.ordinalBn}-এ পিডিএফ যোগ করুন`}
          aria-label={`${chapter.ordinalBn}-এ পিডিএফ যোগ করুন`}
          onClick={(e) => {
            e.stopPropagation();
            triggerHaptic('confirm');
            onUploadToChapter(subjectId, chapter.id);
          }}
        >
          <IconPlus size={17} />
        </button>
        {showChevron ? (
          <span
            style={{
              display: 'inline-flex',
              transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
              transition: 'transform var(--md-dur-fast-spatial) var(--md-spring-fast-spatial)'
            }}
          >
            <IconChevronDown size={19} />
          </span>
        ) : null}
      </div>
    </>
  );

  // Built-in default chapters (or when Settings toggle is OFF) have zero swipe/delete capability
  if (!canSwipeDelete) {
    return (
      <div
        className={`chapter-header-btn ${isExpanded ? 'expanded' : ''} ${
          visibleItemCount > 0 ? 'has-pdfs' : ''
        }`}
        role="button"
        tabIndex={0}
        aria-expanded={isExpanded}
        onClick={() => onToggleCollapse(chapter.id)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggleCollapse(chapter.id);
          }
        }}
      >
        {headerInner}
      </div>
    );
  }

  return (
    <div
      ref={shellRef}
      className={`chapter-swipe-shell ${isExpanded ? 'expanded' : ''} ${
        swipeOpen ? 'swipe-open' : ''
      }`}
    >
      <div className="pdf-swipe-action-bg" aria-hidden={!swipeOpen}>
        <button
          type="button"
          className="pdf-swipe-delete-btn"
          tabIndex={swipeOpen ? 0 : -1}
          aria-label={`${chapter.titleBn} অধ্যায় মুছুন`}
          onPointerDown={(e) => {
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            e.stopPropagation();
            deleteTapRef.current.active = true;
            deleteTapRef.current.pointerId = e.pointerId;
            deleteTapRef.current.startX = e.clientX;
            deleteTapRef.current.startY = e.clientY;
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            const tap = deleteTapRef.current;
            if (!tap.active || tap.pointerId !== e.pointerId) return;
            tap.active = false;
            const moved = Math.hypot(e.clientX - tap.startX, e.clientY - tap.startY);
            if (moved <= CHAPTER_DELETE_TAP_SLOP_PX) {
              fireDeleteChapter(true);
            }
          }}
          onPointerCancel={() => {
            deleteTapRef.current.active = false;
          }}
          onClick={(e) => {
            e.stopPropagation();
            fireDeleteChapter(false);
          }}
        >
          <IconTrash size={19} />
          <span>মুছুন</span>
        </button>
      </div>

      <div
        ref={fgRef}
        className={`chapter-header-btn chapter-swipe-foreground ${isExpanded ? 'expanded' : ''} ${
          visibleItemCount > 0 ? 'has-pdfs' : ''
        }`}
        role="button"
        tabIndex={0}
        aria-expanded={isExpanded}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishSwipe}
        onPointerCancel={finishSwipe}
        onClick={() => {
          if (suppressClickRef.current) return;
          if (swipeOpenRef.current) {
            triggerHaptic('tick');
            closeSwipe();
            return;
          }
          onToggleCollapse(chapter.id);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggleCollapse(chapter.id);
          }
        }}
      >
        {headerInner}
      </div>
    </div>
  );
});

interface LiveDragState {
  chapterId: string;
  draggingId: string;
  liveOrder: string[];
  originalOrder: string[];
  lastClientY: number;
  offsetY: number;
  stepHeight: number;
}

export const ChapterAccordionList: React.FC<ChapterAccordionListProps> = React.memo(({
  subject,
  chapters,
  docs,
  onUploadToChapter,
  onSelectPdf,
  onQuickOpenDrive,
  onOpenAttachedLink,
  onToggleStar,
  onRequestDelete,
  onRequestDeleteChapter,
  onReorderChapterPdfs,
  onAddCustomChapter
}) => {
  const { prefs, updatePrefs } = useTheme();
  const isDark = prefs.colorMode === 'dark';

  const [activeTag, setActiveTag] = useState<PdfTag | 'all'>('all');
  const [collapsedIds, setCollapsedIds] = useState<Record<string, boolean>>(() =>
    loadCollapsedChapters(subject.id)
  );
  const [addingChapter, setAddingChapter] = useState(false);
  const [newChapterTitle, setNewChapterTitle] = useState('');

  // Exact v1.7.0 silky-smooth live-swap pointer grip drag state
  const [dragState, setDragState] = useState<LiveDragState | null>(null);
  const dragRef = useRef<LiveDragState | null>(null);
  const [optimisticOrders, setOptimisticOrders] = useState<Record<string, string[]>>({});
  const [settledId, setSettledId] = useState<string | null>(null);

  const isDraggingAny = Boolean(dragState);

  useEffect(() => {
    setOptimisticOrders({});
  }, [docs]);

  // Single-pass tag counts, total per-chapter PDF counts, and chapter coverage set
  const { tagCounts, coveredChapterIds, totalCountByChapter } = useMemo(() => {
    const counts: Partial<Record<PdfTag, number>> = {};
    const covered = new Set<string>();
    const perChap: Record<string, number> = {};
    for (const d of docs) {
      counts[d.tag] = (counts[d.tag] || 0) + 1;
      covered.add(d.chapterId);
      perChap[d.chapterId] = (perChap[d.chapterId] || 0) + 1;
    }
    return { tagCounts: counts, coveredChapterIds: covered, totalCountByChapter: perChap };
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

  const toggleCollapse = useCallback(
    (chapterId: string) => {
      triggerHaptic('tick');
      setCollapsedIds((prev) => {
        const next = { ...prev, [chapterId]: !prev[chapterId] };
        saveCollapsedChapters(subject.id, next);
        return next;
      });
    },
    [subject.id]
  );

  const finishDrag = useCallback(async () => {
    const current = dragRef.current;
    if (!current) return;
    dragRef.current = null;
    setDragState(null);

    const changed = current.liveOrder.some((id, idx) => id !== current.originalOrder[idx]);
    if (changed) {
      setOptimisticOrders((prev) => ({ ...prev, [current.chapterId]: current.liveOrder }));
      setSettledId(current.draggingId);
      window.setTimeout(() => {
        setSettledId((curr) => (curr === current.draggingId ? null : curr));
      }, 480);
      triggerHaptic('confirm');
      await onReorderChapterPdfs(current.chapterId, current.liveOrder);
    }
  }, [onReorderChapterPdfs]);

  const moveDragToY = useCallback((clientY: number) => {
    const current = dragRef.current;
    if (!current) return;
    const deltaY = clientY - current.lastClientY;
    let nextOffset = current.offsetY + deltaY;
    const nextOrder = [...current.liveOrder];
    const step = current.stepHeight;
    let idx = nextOrder.indexOf(current.draggingId);

    while (nextOffset > step * 0.52 && idx < nextOrder.length - 1) {
      const swapId = nextOrder[idx + 1];
      nextOrder[idx + 1] = current.draggingId;
      nextOrder[idx] = swapId;
      nextOffset -= step;
      idx += 1;
      triggerHaptic('tick');
    }
    while (nextOffset < -step * 0.52 && idx > 0) {
      const swapId = nextOrder[idx - 1];
      nextOrder[idx - 1] = current.draggingId;
      nextOrder[idx] = swapId;
      nextOffset += step;
      idx -= 1;
      triggerHaptic('tick');
    }

    if (idx === 0 && nextOffset < -24) nextOffset = -24;
    if (idx === nextOrder.length - 1 && nextOffset > 24) nextOffset = 24;

    const updated: LiveDragState = {
      ...current,
      liveOrder: nextOrder,
      lastClientY: clientY,
      offsetY: nextOffset
    };
    dragRef.current = updated;
    setDragState(updated);
  }, []);

  useEffect(() => {
    if (!isDraggingAny) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onPointerMove = (e: PointerEvent) => {
      if (!dragRef.current) return;
      e.preventDefault();
      moveDragToY(e.clientY);
    };
    const onEnd = () => {
      void finishDrag();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
    window.addEventListener('blur', onEnd);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
      window.removeEventListener('blur', onEnd);
    };
  }, [isDraggingAny, moveDragToY, finishDrag]);

  const handleGripPointerDown = (
    chapterId: string,
    docId: string,
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const baseList = docsByChapter[chapterId] || [];
    const optIds = optimisticOrders[chapterId];
    const byId = new Map(baseList.map((d) => [d.id, d]));
    const ordered = optIds
      ? optIds.map((id) => byId.get(id)).filter((d): d is PdfDocumentMeta => Boolean(d))
      : baseList;
    if (ordered.length < 2) return;

    const rowEl = document.querySelector(`[data-pdf-id="${docId}"]`);
    const stepHeight = rowEl ? Math.max(60, rowEl.getBoundingClientRect().height + 3) : 78;
    const ids = ordered.map((d) => d.id);

    setSettledId(null);
    triggerHaptic('long-press');

    const initial: LiveDragState = {
      chapterId,
      draggingId: docId,
      liveOrder: ids,
      originalOrder: ids,
      lastClientY: e.clientY,
      offsetY: 0,
      stepHeight
    };
    dragRef.current = initial;
    setDragState(initial);
  };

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
            accentColor={isDark ? subject.darkOnContainerHex : subject.accentHex}
          />
        </div>

        {/* Tag Filter Chips */}
        <div className="chip-wrap" style={{ marginTop: 14 }}>
          <button
            type="button"
            className={`filter-chip tnum ${activeTag === 'all' ? 'active' : ''}`}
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
                className={`filter-chip tnum ${activeTag === tagKey ? 'active' : ''}`}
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
          const baseItems = docsByChapter[chapter.id] || [];
          const byId = new Map(baseItems.map((d) => [d.id, d]));
          const activeOrderIds =
            dragState && dragState.chapterId === chapter.id
              ? dragState.liveOrder
              : optimisticOrders[chapter.id] || null;
          const items = activeOrderIds
            ? activeOrderIds
                .map((id) => byId.get(id))
                .filter((d): d is PdfDocumentMeta => Boolean(d))
            : baseItems;

          const isExpanded =
            collapsedIds[chapter.id] === undefined ? items.length > 0 : !collapsedIds[chapter.id];
          const canReorder = activeTag === 'all' && items.length > 1;

          return (
            <section key={chapter.id} className="chapter-section">
              <ChapterHeaderRow
                subjectId={subject.id}
                chapter={chapter}
                visibleItemCount={items.length}
                totalItemCount={totalCountByChapter[chapter.id] || 0}
                isExpanded={isExpanded}
                showChevron={prefs.showChapterChevron}
                canSwipeDelete={Boolean(chapter.isCustom && prefs.enableCustomChapterDelete)}
                onToggleCollapse={toggleCollapse}
                onUploadToChapter={onUploadToChapter}
                onRequestDeleteChapter={onRequestDeleteChapter}
              />

              <div
                className={`chapter-collapse-grid ${isExpanded ? 'expanded' : ''}`}
                aria-hidden={!isExpanded}
              >
                <div className="chapter-collapse-inner">
                  <div className="chapter-body">
                    {items.length > 0 ? (
                      <>
                        <div className="connected-group">
                          {items.map((doc, idx) => (
                            <PdfListItem
                              key={doc.id}
                              doc={doc}
                              serialNumber={idx + 1}
                              canReorder={canReorder}
                              isDragging={dragState?.draggingId === doc.id}
                              isSettled={settledId === doc.id}
                              dragOffsetY={dragState?.draggingId === doc.id ? dragState.offsetY : 0}
                              onGripPointerDown={(e) => handleGripPointerDown(chapter.id, doc.id, e)}
                              onSelect={onSelectPdf}
                              onQuickOpenDrive={onQuickOpenDrive}
                              onOpenAttachedLink={onOpenAttachedLink}
                              onToggleStar={onToggleStar}
                              onRequestDelete={onRequestDelete}
                            />
                          ))}
                        </div>
                        {canReorder ? (
                          <div className="type-caption" style={{ padding: '6px 10px 2px', fontSize: '0.74rem' }}>
                            বামদিকের ডট আইকন ধরে উপরে-নিচে টেনে সিরিয়াল বদলান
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
                </div>
              </div>
            </section>
          );
        })
      )}

      {/* Add Custom Chapter Section — controlled from Settings (default ON) */}
      {prefs.showAddCustomChapterButton ? (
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
      ) : null}
    </div>
  );
});
