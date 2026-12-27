import React, { useEffect, useState } from 'react';
import { ChapterDefinition, PdfDocumentMeta, PdfTag, SubjectId } from '../../types';
import { getSubjectById, HSC_SUBJECTS, PDF_TAG_META } from '../../data/subjects';
import { ExpressiveSheet } from '../m3e/ExpressiveSheet';
import { SpringButton } from '../m3e/SpringButton';
import {
  IconCheck,
  IconDownload,
  IconEdit,
  IconEye,
  IconGoogleDrive,
  IconOpenExternal,
  IconStar,
  IconTrash
} from '../icons/Icons';
import { formatFileSizeBn, formatRelativeDateBn, toBengaliDigits } from '../../utils/bengali';
import { triggerHaptic } from '../../physics/haptics';

interface PdfActionModalProps {
  doc: PdfDocumentMeta | null;
  chaptersBySubject: Record<SubjectId, ChapterDefinition[]>;
  onClose: () => void;
  onOpenInDriveOrExternal: (doc: PdfDocumentMeta, preferDriveLink?: boolean) => void;
  onOpenInApp: (doc: PdfDocumentMeta) => void;
  onOpenNewTab: (doc: PdfDocumentMeta) => void;
  onDownload: (doc: PdfDocumentMeta) => void;
  onToggleStar: (doc: PdfDocumentMeta) => void;
  onToggleRead: (doc: PdfDocumentMeta) => void;
  onUpdateDoc: (updated: PdfDocumentMeta) => Promise<void>;
  onDeleteDoc: (id: string) => Promise<void>;
}

export const PdfActionModal: React.FC<PdfActionModalProps> = ({
  doc,
  chaptersBySubject,
  onClose,
  onOpenInDriveOrExternal,
  onOpenInApp,
  onOpenNewTab,
  onDownload,
  onToggleStar,
  onToggleRead,
  onUpdateDoc,
  onDeleteDoc
}) => {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState<SubjectId>('bio-1');
  const [chapterId, setChapterId] = useState('');
  const [tag, setTag] = useState<PdfTag>('handnote');
  const [note, setNote] = useState('');
  const [driveUrl, setDriveUrl] = useState('');

  const docId = doc?.id ?? null;

  // Key reset strictly on docId so background refreshes don't discard unsaved edits
  useEffect(() => {
    if (doc) {
      setEditing(false);
      setConfirmDelete(false);
      setBusy(false);
      setTitle(doc.title);
      setSubjectId(doc.subjectId);
      setChapterId(doc.chapterId);
      setTag(doc.tag);
      setNote(doc.note);
      setDriveUrl(doc.driveUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docId]);

  if (!doc) return null;

  const subject = getSubjectById(doc.subjectId);
  const chapterList = chaptersBySubject[doc.subjectId] || subject.chapters;
  const chapter = chapterList.find((c) => c.id === doc.chapterId);
  const editChapters = chaptersBySubject[subjectId] || [];

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await onUpdateDoc({
        ...doc,
        title: title.trim() || doc.title,
        subjectId,
        chapterId,
        tag,
        note: note.trim(),
        driveUrl: driveUrl.trim(),
        updatedAt: Date.now()
      });
      setEditing(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ExpressiveSheet
      open={Boolean(doc)}
      title={editing ? 'পিডিএফ তথ্য সম্পাদনা' : doc.title}
      subtitle={`${subject.fullNameBn} · ${
        chapter ? `${chapter.ordinalBn} (${chapter.titleBn})` : 'অধ্যায়'
      }`}
      dismissible={!busy}
      onClose={onClose}
    >
      {editing ? (
        <form onSubmit={handleSaveEdit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="field-group">
            <label className="field-label" htmlFor="edit-pdf-title">
              শিরোনাম
            </label>
            <input
              id="edit-pdf-title"
              className="m3e-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="edit-pdf-sub">
              বিষয়
            </label>
            <select
              id="edit-pdf-sub"
              className="m3e-select"
              value={subjectId}
              onChange={(e) => {
                const nextSub = e.target.value as SubjectId;
                setSubjectId(nextSub);
                setChapterId(chaptersBySubject[nextSub]?.[0]?.id || '');
              }}
            >
              {HSC_SUBJECTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullNameBn}
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="edit-pdf-chap">
              অধ্যায়
            </label>
            <select
              id="edit-pdf-chap"
              className="m3e-select"
              value={chapterId}
              onChange={(e) => setChapterId(e.target.value)}
            >
              {editChapters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.ordinalBn} — {c.titleBn}
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <span className="field-label">ট্যাগ</span>
            <div className="chip-wrap">
              {(Object.keys(PDF_TAG_META) as PdfTag[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  className={`filter-chip ${tag === k ? 'active' : ''}`}
                  onClick={() => setTag(k)}
                >
                  {PDF_TAG_META[k].labelBn}
                </button>
              ))}
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="edit-pdf-drive">
              গুগল ড্রাইভ লিংক (ঐচ্ছিক)
            </label>
            <input
              id="edit-pdf-drive"
              type="url"
              className="m3e-input"
              placeholder="https://drive.google.com/file/d/..."
              value={driveUrl}
              onChange={(e) => setDriveUrl(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="edit-pdf-note">
              নোট
            </label>
            <textarea
              id="edit-pdf-note"
              className="m3e-textarea"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <SpringButton type="submit" variant="filled" fullWidth disabled={busy}>
              {busy ? 'সেভ হচ্ছে...' : 'পরিবর্তন সেভ করুন'}
            </SpringButton>
            <SpringButton
              type="button"
              variant="outlined"
              disabled={busy}
              onClick={() => setEditing(false)}
            >
              বাতিল
            </SpringButton>
          </div>
        </form>
      ) : (
        <>
          {/* Metadata Chips */}
          <div className="chip-wrap">
            <span className="tonal-pill primary">{PDF_TAG_META[doc.tag]?.labelBn}</span>
            <span className="tonal-pill tnum">{formatFileSizeBn(doc.fileSize)}</span>
            {doc.pageCountEstimate ? (
              <span className="tonal-pill tnum">{toBengaliDigits(doc.pageCountEstimate)} পৃষ্ঠা</span>
            ) : null}
            <span className="tonal-pill">আপলোড: {formatRelativeDateBn(doc.createdAt)}</span>
            {doc.readCount > 0 ? (
              <span className="tonal-pill tertiary tnum">
                পড়া হয়েছে: {toBengaliDigits(doc.readCount)} বার
              </span>
            ) : null}
          </div>

          {doc.note ? (
            <div
              style={{
                padding: '12px 14px',
                borderRadius: 'var(--md-shape-lg)',
                background: 'var(--md-surface-container-low)',
                fontSize: '0.88rem'
              }}
            >
              {doc.note}
            </div>
          ) : null}

          {/* Primary Open Actions: Google Drive / Other PDF App & In-App Reader */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <SpringButton
              variant="filled"
              fullWidth
              haptic="confirm"
              onClick={() => onOpenInDriveOrExternal(doc, false)}
            >
              <IconGoogleDrive size={20} />
              <span>Google Drive / অন্য অ্যাপে খুলুন</span>
            </SpringButton>

            {doc.driveUrl.trim() ? (
              <SpringButton
                variant="secondary-tonal"
                fullWidth
                onClick={() => onOpenInDriveOrExternal(doc, true)}
              >
                <IconOpenExternal size={18} />
                <span>সংযুক্ত Google Drive লিংক খুলুন</span>
              </SpringButton>
            ) : null}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <SpringButton variant="tonal" fullWidth onClick={() => onOpenInApp(doc)}>
                <IconEye size={18} />
                <span>অ্যাপেই পড়ুন</span>
              </SpringButton>

              <SpringButton variant="outlined" fullWidth onClick={() => onOpenNewTab(doc)}>
                <IconOpenExternal size={18} />
                <span>নতুন ট্যাবে</span>
              </SpringButton>
            </div>
          </div>

          {/* Connected Utility Actions */}
          <div className="connected-group">
            <button
              type="button"
              className="connected-item"
              onClick={() => {
                triggerHaptic('toggle');
                onToggleRead(doc);
              }}
            >
              <IconCheck size={20} />
              <div style={{ flex: 1 }}>
                <div className="type-title-md">
                  {doc.isRead ? 'পড়া শেষ হিসেবে চিহ্নিত আছে' : 'পড়া শেষ হিসেবে চিহ্নিত করুন'}
                </div>
                <div className="type-caption">
                  {doc.isRead ? 'আবার অপঠিত করতে ট্যাপ করুন' : 'প্রোগ্রেস ট্র্যাক করতে ট্যাপ করুন'}
                </div>
              </div>
            </button>

            <button
              type="button"
              className="connected-item"
              onClick={() => {
                triggerHaptic('toggle');
                onToggleStar(doc);
              }}
            >
              <IconStar size={20} filled={doc.isStarred} />
              <div style={{ flex: 1 }}>
                <div className="type-title-md">
                  {doc.isStarred ? 'স্টার তালিকা থেকে সরান' : 'গুরুত্বপূর্ণ হিসেবে স্টার করুন'}
                </div>
              </div>
            </button>

            <button
              type="button"
              className="connected-item"
              onClick={() => onDownload(doc)}
            >
              <IconDownload size={20} />
              <div style={{ flex: 1 }}>
                <div className="type-title-md">ডিভাইসে ডাউনলোড করুন</div>
                <div className="type-caption">{doc.fileName}</div>
              </div>
            </button>

            <button
              type="button"
              className="connected-item"
              onClick={() => {
                triggerHaptic('tick');
                setEditing(true);
              }}
            >
              <IconEdit size={20} />
              <div style={{ flex: 1 }}>
                <div className="type-title-md">শিরোনাম বা অধ্যায় পরিবর্তন করুন</div>
              </div>
            </button>
          </div>

          {/* Delete Confirmation */}
          {confirmDelete ? (
            <div
              style={{
                padding: '14px',
                borderRadius: 'var(--md-shape-lg)',
                background: 'var(--md-error-container)',
                color: 'var(--md-on-error-container)',
                display: 'flex',
                flexDirection: 'column',
                gap: 10
              }}
            >
              <div className="type-title-md">নিশ্চিতভাবে এই পিডিএফটি মুছে ফেলতে চান?</div>
              <div style={{ display: 'flex', gap: 10 }}>
                <SpringButton
                  variant="danger-tonal"
                  compact
                  disabled={busy}
                  onClick={async () => {
                    if (busy) return;
                    setBusy(true);
                    try {
                      await onDeleteDoc(doc.id);
                      onClose();
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  {busy ? 'মুছে ফেলা হচ্ছে...' : 'হ্যাঁ, মুছে ফেলুন'}
                </SpringButton>
                <SpringButton
                  variant="outlined"
                  compact
                  disabled={busy}
                  onClick={() => setConfirmDelete(false)}
                >
                  বাতিল
                </SpringButton>
              </div>
            </div>
          ) : (
            <SpringButton
              variant="danger-tonal"
              fullWidth
              onClick={() => setConfirmDelete(true)}
            >
              <IconTrash size={18} />
              <span>পিডিএফ মুছে ফেলুন</span>
            </SpringButton>
          )}
        </>
      )}
    </ExpressiveSheet>
  );
};
