import React from 'react';
import { PdfDocumentMeta } from '../../types';
import { PDF_TAG_META } from '../../data/subjects';
import {
  IconCheck,
  IconGoogleDrive,
  IconPdfFile,
  IconStar,
  IconTrash
} from '../icons/Icons';
import { formatFileSizeBn, formatRelativeDateBn, toBengaliDigits } from '../../utils/bengali';
import { triggerHaptic } from '../../physics/haptics';

interface PdfListItemProps {
  doc: PdfDocumentMeta;
  serialNumber?: number;
  subtitlePrefix?: string;
  isDragging?: boolean;
  isDragTarget?: boolean;
  draggableRow?: boolean;
  onDragStartRow?: () => void;
  onDragOverRow?: () => void;
  onDragEndRow?: () => void;
  onTouchStartRow?: (e: React.TouchEvent<HTMLDivElement>) => void;
  onTouchMoveRow?: (e: React.TouchEvent<HTMLDivElement>) => void;
  onTouchEndRow?: () => void;
  onSelect: (doc: PdfDocumentMeta) => void;
  onQuickOpenDrive: (doc: PdfDocumentMeta) => void;
  onToggleStar: (doc: PdfDocumentMeta) => void;
  onRequestDelete: (doc: PdfDocumentMeta) => void;
}

export const PdfListItem: React.FC<PdfListItemProps> = ({
  doc,
  serialNumber,
  subtitlePrefix,
  isDragging = false,
  isDragTarget = false,
  draggableRow = false,
  onDragStartRow,
  onDragOverRow,
  onDragEndRow,
  onTouchStartRow,
  onTouchMoveRow,
  onTouchEndRow,
  onSelect,
  onQuickOpenDrive,
  onToggleStar,
  onRequestDelete
}) => {
  const tagInfo = PDF_TAG_META[doc.tag] || PDF_TAG_META.other;

  return (
    <div
      data-pdf-id={doc.id}
      className={`connected-item ${isDragging ? 'drag-row-active' : ''} ${
        isDragTarget ? 'drag-row-target' : ''
      }`}
      role="button"
      tabIndex={0}
      draggable={draggableRow}
      onDragStart={(e) => {
        if (!draggableRow) return;
        e.dataTransfer.effectAllowed = 'move';
        onDragStartRow?.();
      }}
      onDragOver={(e) => {
        if (!draggableRow) return;
        e.preventDefault();
        onDragOverRow?.();
      }}
      onDragEnd={() => onDragEndRow?.()}
      onTouchStart={onTouchStartRow}
      onTouchMove={onTouchMoveRow}
      onTouchEnd={onTouchEndRow}
      onTouchCancel={onTouchEndRow}
      onClick={() => {
        if (isDragging) return;
        triggerHaptic('tap');
        onSelect(doc);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(doc);
        }
      }}
    >
      {typeof serialNumber === 'number' ? (
        <span className="pdf-serial-badge tnum" title="ট্যাপ করে ধরে উপরে-নিচে সরান">
          {toBengaliDigits(serialNumber)}
        </span>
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
          <span>· {formatRelativeDateBn(doc.createdAt)}</span>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0 }}>
        <button
          type="button"
          className="icon-btn ghost"
          style={{ width: 36, height: 36 }}
          title="Google Drive বা অন্য অ্যাপে খুলুন"
          aria-label="Google Drive বা অন্য অ্যাপে খুলুন"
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
          style={{ width: 36, height: 36 }}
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
          style={{ width: 36, height: 36, color: 'var(--md-error)' }}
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
};
