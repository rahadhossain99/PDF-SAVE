import React, { useEffect } from 'react';
import { IconClose } from '../icons/Icons';
import { triggerHaptic } from '../../physics/haptics';

interface ExpressiveSheetProps {
  open: boolean;
  title: string;
  subtitle?: string;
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
  onClose,
  children
}) => {
  useEffect(() => {
    if (!open) return;
    triggerHaptic('sheet-open');
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="sheet-scrim"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sheet-surface">
        <div className="sheet-handle-bar">
          <div className="sheet-handle" />
        </div>
        <div className="sheet-header">
          <div style={{ minWidth: 0 }}>
            <h2 className="type-title-lg">{title}</h2>
            {subtitle ? <div className="type-caption">{subtitle}</div> : null}
          </div>
          <button
            type="button"
            className="icon-btn ghost"
            aria-label="বন্ধ করুন"
            onClick={() => {
              triggerHaptic('tick');
              onClose();
            }}
          >
            <IconClose size={20} />
          </button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
};
