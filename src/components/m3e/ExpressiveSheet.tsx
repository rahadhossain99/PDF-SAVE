import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { IconClose } from '../icons/Icons';
import { triggerHaptic } from '../../physics/haptics';
import { animateSpring, M3E_SPRINGS } from '../../physics/springSolver';

interface ExpressiveSheetProps {
  open: boolean;
  title: string;
  subtitle?: string;
  headerTitleNode?: React.ReactNode;
  headerAction?: React.ReactNode;
  dismissible?: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

// Module-level stack so Escape only dismisses the topmost sheet
const activeSheetStack: string[] = [];

/**
 * Edge-Anchored Modal Bottom Sheet with Portal rendering, smooth exit slide,
 * and 120fps touch swipe-down-to-dismiss + analytical spring snap-back.
 */
export const ExpressiveSheet: React.FC<ExpressiveSheetProps> = ({
  open,
  title,
  subtitle,
  headerTitleNode,
  headerAction,
  dismissible = true,
  onClose,
  children
}) => {
  const sheetId = useId();
  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const dismissibleRef = useRef(dismissible);
  dismissibleRef.current = dismissible;

  const scrimRef = useRef<HTMLDivElement | null>(null);
  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const cancelSpringRef = useRef<(() => void) | null>(null);
  const openedAtRef = useRef<number>(0);
  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startY: number;
    lastY: number;
    lastTime: number;
    velocityY: number;
    offsetY: number;
  }>({
    active: false,
    pointerId: -1,
    startY: 0,
    lastY: 0,
    lastTime: 0,
    velocityY: 0,
    offsetY: 0
  });

  useEffect(() => {
    if (open) {
      openedAtRef.current = performance.now();
      setRendered(true);
      setClosing(false);
    } else if (rendered) {
      setClosing(true);
      const timer = window.setTimeout(() => {
        setRendered(false);
        setClosing(false);
      }, 210);
      return () => window.clearTimeout(timer);
    }
  }, [open, rendered]);

  useEffect(() => {
    if (!open) return;
    triggerHaptic('sheet-open');
    activeSheetStack.push(sheetId);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === 'Escape' &&
        dismissibleRef.current &&
        activeSheetStack[activeSheetStack.length - 1] === sheetId
      ) {
        triggerHaptic('tick');
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      const idx = activeSheetStack.lastIndexOf(sheetId);
      if (idx !== -1) activeSheetStack.splice(idx, 1);
      if (activeSheetStack.length === 0) {
        document.body.style.overflow = prevOverflow;
      }
      window.removeEventListener('keydown', onKeyDown);
      cancelSpringRef.current?.();
      cancelSpringRef.current = null;
    };
  }, [open, sheetId]);

  const handleDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dismissibleRef.current || closing) return;
    const target = e.target as HTMLElement | null;
    if (target && target.closest('button, input, textarea, select, a')) return;

    cancelSpringRef.current?.();
    cancelSpringRef.current = null;

    const now = performance.now();
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startY: e.clientY,
      lastY: e.clientY,
      lastTime: now,
      velocityY: 0,
      offsetY: 0
    };

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors
    }
    surfaceRef.current?.classList.add('dragging');
  };

  const handleDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;

    const now = performance.now();
    const dt = Math.max(1, now - d.lastTime);
    const dyRaw = e.clientY - d.startY;
    // Rubber-band resistance when pulling upward; 1:1 tracking downward
    const offset = dyRaw < 0 ? -Math.pow(Math.abs(dyRaw), 0.68) * 1.8 : dyRaw;

    d.velocityY = ((e.clientY - d.lastY) / dt) * 1000;
    d.lastY = e.clientY;
    d.lastTime = now;
    d.offsetY = offset;

    if (surfaceRef.current) {
      surfaceRef.current.style.transform = `translate3d(0, ${offset}px, 0)`;
    }
    if (scrimRef.current && offset > 0) {
      const height = Math.max(260, surfaceRef.current?.getBoundingClientRect().height || 420);
      const progress = Math.min(1, offset / height);
      scrimRef.current.style.opacity = String(1 - progress * 0.65);
    }
  };

  const handleDragEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;
    d.active = false;

    const surface = surfaceRef.current;
    const scrim = scrimRef.current;
    const height = Math.max(260, surface?.getBoundingClientRect().height || 420);
    const shouldDismiss = dismissibleRef.current && (d.offsetY > height * 0.28 || d.velocityY > 650);

    if (shouldDismiss) {
      triggerHaptic('tick');
      if (surface) {
        surface.style.transition = 'transform 190ms var(--md-ease-effects)';
        surface.style.transform = `translate3d(0, ${height + 24}px, 0)`;
      }
      if (scrim) {
        scrim.style.transition = 'opacity 180ms var(--md-ease-effects)';
        scrim.style.opacity = '0';
      }
      window.setTimeout(() => {
        onCloseRef.current();
      }, 160);
      return;
    }

    // Analytical 120fps spring snap-back to resting position
    if (scrim) {
      scrim.style.transition = 'opacity 180ms var(--md-ease-effects)';
      scrim.style.opacity = '1';
    }
    cancelSpringRef.current = animateSpring({
      from: d.offsetY,
      to: 0,
      velocity: d.velocityY,
      spec: M3E_SPRINGS.defaultSpatial,
      precision: 0.4,
      onUpdate: (val) => {
        if (surfaceRef.current) {
          surfaceRef.current.style.transform = `translate3d(0, ${val}px, 0)`;
        }
      },
      onComplete: () => {
        if (surfaceRef.current) {
          surfaceRef.current.style.transform = '';
          surfaceRef.current.classList.remove('dragging');
        }
        if (scrimRef.current) {
          scrimRef.current.style.transition = '';
          scrimRef.current.style.opacity = '';
        }
      }
    });
  };

  if (!rendered) return null;

  const content = (
    <div
      ref={scrimRef}
      className={`sheet-scrim ${closing ? 'closing' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (
          dismissible &&
          !closing &&
          e.target === e.currentTarget &&
          performance.now() - openedAtRef.current >= 240
        ) {
          triggerHaptic('tick');
          onClose();
        }
      }}
    >
      <div ref={surfaceRef} className={`sheet-surface ${closing ? 'closing' : ''}`}>
        <div
          className="sheet-handle-bar"
          onPointerDown={handleDragStart}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragEnd}
          onPointerCancel={handleDragEnd}
        >
          <div className="sheet-handle" />
        </div>
        <div
          className="sheet-header"
          onPointerDown={handleDragStart}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragEnd}
          onPointerCancel={handleDragEnd}
        >
          <div style={{ minWidth: 0, flex: 1 }}>
            {headerTitleNode ? headerTitleNode : <h2 className="type-title-lg">{title}</h2>}
            {subtitle ? <div className="type-caption">{subtitle}</div> : null}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            {headerAction}
            <button
              type="button"
              className="icon-btn ghost"
              aria-label="বন্ধ করুন"
              disabled={!dismissible}
              onClick={() => {
                if (!dismissible) return;
                triggerHaptic('tick');
                onClose();
              }}
            >
              <IconClose size={20} />
            </button>
          </div>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(content, document.body);
  }
  return content;
};
