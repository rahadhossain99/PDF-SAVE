import React from 'react';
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
  onToggleStar,
  onRequestDelete
}) => {
  const tagInfo = PDF_TAG_META[doc.tag] || PDF_TAG_META.other;
  const linkKind = detectAttachedLinkKind(doc.driveUrl);
  const quickActionTitle =
    linkKind === 'youtube'
      ? 'YouTube-এ ভিডিওটি দেখুন'
      : linkKind === 'web'
        ? 'সংযুক্ত লিংক খুলুন'
        : 'Google Drive-এ খুলুন';

  return (
    <div
      data-pdf-id={doc.id}
      className={`connected-item ${isDragging ? 'drag-row-active' : ''} ${
        isSettled ? 'drag-row-settled' : ''
      }`}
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
      role="button"
      tabIndex={0}
      onClick={() => {
        if (isDragging) return;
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

      <div style={{ display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0 }}>
        <button
          type="button"
          className="icon-btn ghost"
          style={{ width: 38, height: 38 }}
          title={quickActionTitle}
          aria-label={quickActionTitle}
          onClick={(e) => {
            e.stopPropagation();
            triggerHaptic('confirm');
            onQuickOpenDrive(doc);
          }}
        >
          {linkKind === 'youtube' ? (
            <IconYouTube size={19} />
          ) : linkKind === 'web' ? (
            <IconLink size={17} />
          ) : (
            <IconGoogleDrive size={18} />
          )}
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

        <button
          type="button"
          className="icon-btn ghost"
          style={{ width: 38, height: 38, color: 'var(--md-error)' }}
          title="রিমুভ করুন"
          aria-label="পিডিএফ রিমুভ করুন"
          onClick={(e) => {
            e.stopPropagation();
            triggerHaptic('tick');
            onRequestDelete(doc);
          }}
        >
          <IconTrash size={17} />
        </button>
      </div>
    </div>
  );
});
