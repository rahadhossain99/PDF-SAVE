import React, { useEffect, useRef } from 'react';
import { IconClose } from '../icons/Icons';
import { triggerHaptic } from '../../physics/haptics';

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

/**
 * Edge-Anchored Modal Bottom Sheet (NEVER fades — slides smoothly from edge).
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
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const dismissibleRef = useRef(dismissible);
  dismissibleRef.current = dismissible;

  useEffect(() => {
    if (!open) return;
    triggerHaptic('sheet-open');
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && dismissibleRef.current) {
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="sheet-scrim"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (dismissible && e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sheet-surface">
        <div className="sheet-handle-bar">
          <div className="sheet-handle" />
        </div>
        <div className="sheet-header">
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
};
