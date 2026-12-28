import React, { useEffect, useRef, useState } from 'react';
import { PdfDocumentMeta } from '../../types';
import { PDF_TAG_META } from '../../data/subjects';
import {
  IconCheck,
  IconGoogleDrive,
  IconLink,
  IconPdfFile,
  IconStar,
  IconTrash,
  IconYouTube
} from '../icons/Icons';
import { formatFileSizeBn, formatRelativeDateBn, toBengaliDigits } from '../../utils/bengali';
import { detectAttachedLinkKind } from '../../services/externalOpenService';
import { triggerHaptic } from '../../physics/haptics';
import { notifySwipeOpened, subscribeSwipeClose } from '../../utils/swipeCoordinator';

const SWIPE_REVEAL_WIDTH = 96;
const SWIPE_DEADZONE_PX = 20;
const SWIPE_AXIS_RATIO = 1.6;
const VERTICAL_LOCK_PX = 10;
const DELETE_TAP_SLOP_PX = 22;

interface PdfListItemProps {
  doc: PdfDocumentMeta;
  serialNumber?: number;
  subtitlePrefix?: string;
  canReorder?: boolean;
  isDragging?: boolean;
  isSettled?: boolean;
  dragOffsetY?: number;
  onGripPointerDown?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onSelect: (doc: PdfDocumentMeta) => void;
  onQuickOpenDrive: (doc: PdfDocumentMeta) => void;
  onOpenAttachedLink?: (doc: PdfDocumentMeta) => void;
  onToggleStar: (doc: PdfDocumentMeta) => void;
  onRequestDelete: (doc: PdfDocumentMeta) => void;
}

export const PdfListItem: React.FC<PdfListItemProps> = React.memo(({
  doc,
  serialNumber,
  subtitlePrefix,
  canReorder = false,
  isDragging = false,
  isSettled = false,
  dragOffsetY = 0,
  onGripPointerDown,
  onSelect,
  onQuickOpenDrive,
  onOpenAttachedLink,
  onToggleStar,
  onRequestDelete
}) => {
  const tagInfo = PDF_TAG_META[doc.tag] || PDF_TAG_META.other;
  const linkKind = detectAttachedLinkKind(doc.driveUrl);
  const showSeparateLinkBtn = linkKind === 'youtube' || linkKind === 'web';

  const swipeKey = `pdf:${doc.id}`;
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

  const fireDeleteAction = (fromPointerUp: boolean) => {
    const now = performance.now();
    if (now - deleteTapRef.current.lastHandledAt < 350) return;
    deleteTapRef.current.lastHandledAt = now;
    suppressClickRef.current = true;
    triggerHaptic('tick');

    if (fromPointerUp) {
      window.setTimeout(() => {
        closeSwipe();
        onRequestDelete(doc);
      }, 45);
    } else {
      closeSwipe();
      onRequestDelete(doc);
    }

    window.setTimeout(() => {
      suppressClickRef.current = false;
    }, 280);
  };

  // Close this card when another card/chapter opens or when vertical reorder starts
  useEffect(() => {
    return subscribeSwipeClose((openedKey) => {
      if (openedKey !== swipeKey && swipeOpenRef.current) {
        closeSwipe();
      }
    });
  }, [swipeKey]);

  useEffect(() => {
    if (isDragging && swipeOpenRef.current) {
      closeSwipe();
    }
  }, [isDragging]);

  // Close open card when tapping anywhere outside of it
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
    if (isDragging) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target && target.closest('.pdf-drag-handle')) return;

    const base = swipeOpenRef.current ? -SWIPE_REVEAL_WIDTH : 0;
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
    const g = gestureRef.current;
    if (!g.active || g.pointerId !== e.pointerId || isDragging) return;

    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (g.axis === 'vertical') return;

    if (g.axis === 'idle') {
      // Lock to vertical scroll immediately if vertical intent is detected
      if (absY >= VERTICAL_LOCK_PX && absY * 1.1 >= absX) {
        g.axis = 'vertical';
        return;
      }

      // Require strict horizontal deadzone (20px) + 1.6x horizontal dominance
      if (absX >= SWIPE_DEADZONE_PX && absX > absY * SWIPE_AXIS_RATIO) {
        // Only activate horizontal swipe when pulling left from closed OR pulling right from open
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

    // Horizontal swipe locked
    const now = performance.now();
    const dt = Math.max(1, now - g.lastTime);
    g.velocityX = ((e.clientX - g.lastX) / dt) * 1000;
    g.lastX = e.clientX;
    g.lastTime = now;

    // Subtract deadzone smoothly so card doesn't jump when threshold is crossed
    const effectiveDx = g.baseOffset === 0 ? dx + SWIPE_DEADZONE_PX : dx;
    let next = g.baseOffset + effectiveDx;
    if (next > 0) next = 0;
    if (next < -SWIPE_REVEAL_WIDTH) {
      const extra = -SWIPE_REVEAL_WIDTH - next;
      next = -SWIPE_REVEAL_WIDTH - Math.min(20, Math.pow(extra, 0.72));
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
      // Ignore pointer capture release errors
    }

    if (g.axis !== 'horizontal') {
      g.axis = 'idle';
      return;
    }

    g.axis = 'idle';
    const shouldOpen =
      g.currentOffset <= -SWIPE_REVEAL_WIDTH * 0.46 ||
      (g.velocityX < -420 && g.currentOffset < -18);

    if (shouldOpen) {
      if (!swipeOpenRef.current) triggerHaptic('tick');
      setSwipeOpen(true);
      applyTransform(-SWIPE_REVEAL_WIDTH, false);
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

  return (
    <div
      ref={shellRef}
      data-pdf-id={doc.id}
      className={`pdf-swipe-shell ${swipeOpen ? 'swipe-open' : ''} ${
        isDragging ? 'drag-row-active' : ''
      } ${isSettled ? 'drag-row-settled' : ''}`}
      style={
        isDragging
          ? {
              transform: `translate3d(0, ${dragOffsetY}px, 0) scale(1.02)`,
              transition: 'none',
              position: 'relative',
              zIndex: 20
            }
          : undefined
      }
    >
      {/* Revealed Red Delete Action Underneath (elevated to top layer when open for instant 1st-tap hit) */}
      <div className="pdf-swipe-action-bg" aria-hidden={!swipeOpen}>
        <button
          type="button"
          className="pdf-swipe-delete-btn"
          tabIndex={swipeOpen ? 0 : -1}
          aria-label="পিডিএফ মুছুন"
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
            if (moved <= DELETE_TAP_SLOP_PX) {
              fireDeleteAction(true);
            }
          }}
          onPointerCancel={() => {
            deleteTapRef.current.active = false;
          }}
          onClick={(e) => {
            e.stopPropagation();
            fireDeleteAction(false);
          }}
        >
          <IconTrash size={19} />
          <span>মুছুন</span>
        </button>
      </div>

      {/* Swipeable Foreground Card */}
      <div
        ref={fgRef}
        className="connected-item pdf-swipe-foreground"
        role="button"
        tabIndex={0}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishSwipe}
        onPointerCancel={finishSwipe}
        onClick={() => {
          if (isDragging || suppressClickRef.current) return;
          if (swipeOpenRef.current) {
            triggerHaptic('tick');
            closeSwipe();
            return;
          }
          triggerHaptic('tap');
          onSelect(doc);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            triggerHaptic('tap');
            onSelect(doc);
          }
        }}
      >
        {typeof serialNumber === 'number' ? (
          <div
            className={`pdf-drag-handle ${canReorder ? 'reorderable' : ''}`}
            title={canReorder ? 'ধরে উপরে-নিচে টেনে সিরিয়াল বদলান' : undefined}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={canReorder ? onGripPointerDown : undefined}
          >
            {canReorder ? (
              <svg
                width="14"
                height="16"
                viewBox="0 0 14 16"
                fill="currentColor"
                aria-hidden="true"
              >
                <circle cx="4.5" cy="3.5" r="1.3" />
                <circle cx="9.5" cy="3.5" r="1.3" />
                <circle cx="4.5" cy="8" r="1.3" />
                <circle cx="9.5" cy="8" r="1.3" />
                <circle cx="4.5" cy="12.5" r="1.3" />
                <circle cx="9.5" cy="12.5" r="1.3" />
              </svg>
            ) : null}
            <span className="pdf-serial-badge tnum">{toBengaliDigits(serialNumber)}</span>
          </div>
        ) : null}

        <div className="pdf-icon-box">
          <IconPdfFile size={20} />
          {doc.isRead ? (
            <span className="pdf-read-dot" title="পড়া হয়েছে">
              <IconCheck size={9} />
            </span>
          ) : null}
        </div>

        <div className="pdf-meta-col">
          <div className="pdf-title-text">{doc.title}</div>
          <div className="pdf-submeta">
            <span className={`tag-chip ${tagInfo.tone}`}>{tagInfo.labelBn}</span>
            {subtitlePrefix ? <span>{subtitlePrefix}</span> : null}
            <span className="tnum">{formatFileSizeBn(doc.fileSize)}</span>
            {doc.pageCountEstimate ? (
              <span className="tnum">· {toBengaliDigits(doc.pageCountEstimate)} পৃষ্ঠা</span>
            ) : null}
            <span className="tnum">· {formatRelativeDateBn(doc.createdAt)}</span>
          </div>
        </div>

        {/* Right Actions: [YouTube/Link if present] + [Permanent Google Drive] + [Star] */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0 }}>
          {showSeparateLinkBtn ? (
            <button
              type="button"
              className="icon-btn ghost"
              style={{ width: 38, height: 38 }}
              title={linkKind === 'youtube' ? 'YouTube-এ ভিডিওটি দেখুন' : 'সংযুক্ত লিংক খুলুন'}
              aria-label={linkKind === 'youtube' ? 'YouTube-এ ভিডিওটি দেখুন' : 'সংযুক্ত লিংক খুলুন'}
              onClick={(e) => {
                e.stopPropagation();
                triggerHaptic('confirm');
                if (onOpenAttachedLink) {
                  onOpenAttachedLink(doc);
                } else {
                  onQuickOpenDrive(doc);
                }
              }}
            >
              {linkKind === 'youtube' ? <IconYouTube size={19} /> : <IconLink size={17} />}
            </button>
          ) : null}

          <button
            type="button"
            className="icon-btn ghost"
            style={{ width: 38, height: 38 }}
            title="Google Drive-এ খুলুন"
            aria-label="Google Drive-এ খুলুন"
            onClick={(e) => {
              e.stopPropagation();
              triggerHaptic('confirm');
              onQuickOpenDrive(doc);
            }}
          >
            <IconGoogleDrive size={18} />
          </button>

          <button
            type="button"
            className={`icon-btn ${doc.isStarred ? 'starred' : 'ghost'}`}
            style={{ width: 38, height: 38 }}
            title={doc.isStarred ? 'স্টার সরান' : 'স্টার করুন'}
            aria-label={doc.isStarred ? 'স্টার সরান' : 'স্টার করুন'}
            onClick={(e) => {
              e.stopPropagation();
              triggerHaptic('toggle');
              onToggleStar(doc);
            }}
          >
            <IconStar size={17} filled={doc.isStarred} />
          </button>
        </div>
      </div>
    </div>
  );
});
