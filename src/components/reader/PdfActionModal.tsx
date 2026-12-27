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
import { isRunningInAndroidApk } from '../../services/nativeBridge';

interface PdfActionModalProps {
  doc: PdfDocumentMeta | null;
  chaptersBySubject: Record<SubjectId, ChapterDefinition[]>;
  onClose: () => void;
  onOpenInGoogleDrive: (doc: PdfDocumentMeta) => void;
  onOpenInOtherApp: (doc: PdfDocumentMeta) => void;
  onOpenDriveLink: (doc: PdfDocumentMeta) => void;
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
  onOpenInGoogleDrive,
  onOpenInOtherApp,
  onOpenDriveLink,
  onOpenInApp,
  onOpenNewTab,
  onDownload,
  onToggleStar,
  onToggleRead,
  onUpdateDoc,
  onDeleteDoc
}) => {
  const [editing, setEditing] = useState(false);
  const [inlineEditingTitle, setInlineEditingTitle] = useState(false);
  const [inlineTitle, setInlineTitle] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState<SubjectId>('bio-1');
  const [chapterId, setChapterId] = useState('');
  const [tag, setTag] = useState<PdfTag>('handnote');
  const [note, setNote] = useState('');
  const [driveUrl, setDriveUrl] = useState('');

  const inAndroidApk = isRunningInAndroidApk();
  const docId = doc?.id ?? null;

  useEffect(() => {
    if (doc) {
      setEditing(false);
      setInlineEditingTitle(false);
      setInlineTitle(doc.title);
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

  const handleInlineTitleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const cleaned = inlineTitle.trim();
    if (!cleaned) return;
    setBusy(true);
    try {
      triggerHaptic('confirm');
      await onUpdateDoc({
        ...doc,
        title: cleaned,
        updatedAt: Date.now()
      });
      setTitle(cleaned);
      setInlineEditingTitle(false);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const cleaned = title.trim() || doc.title;
      await onUpdateDoc({
        ...doc,
        title: cleaned,
        subjectId,
        chapterId,
        tag,
        note: note.trim(),
        driveUrl: driveUrl.trim(),
        updatedAt: Date.now()
      });
      setInlineTitle(cleaned);
      setEditing(false);
    } finally {
      setBusy(false);
    }
  };

  const headerTitleNode =
    !editing && inlineEditingTitle ? (
      <form
        onSubmit={handleInlineTitleSave}
        style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%' }}
      >
        <input
          className="m3e-input"
          value={inlineTitle}
          onChange={(e) => setInlineTitle(e.target.value)}
          placeholder="নতুন শিরোনাম লিখুন"
          autoFocus
          style={{
            flex: 1,
            minWidth: 0,
            height: 40,
            minHeight: 40,
            padding: '6px 12px',
            fontSize: '0.95rem',
            fontWeight: 600
          }}
        />
        <button
          type="submit"
          disabled={busy}
          style={{
            height: 40,
            padding: '0 14px',
            borderRadius: 'var(--md-shape-full)',
            background: 'var(--md-primary)',
            color: 'var(--md-on-primary)',
            fontSize: '0.84rem',
            fontWeight: 700,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            flexShrink: 0
          }}
        >
          <IconCheck size={16} />
          <span>সেভ</span>
        </button>
      </form>
    ) : undefined;

  const headerAction =
    !editing && !inlineEditingTitle ? (
      <button
        type="button"
        className="icon-btn tonal"
        style={{ width: 38, height: 38 }}
        aria-label="শিরোনাম এডিট করুন"
        title="শিরোনাম এডিট করুন"
        onClick={() => {
          triggerHaptic('tick');
          setInlineTitle(doc.title);
          setInlineEditingTitle(true);
        }}
      >
        <IconEdit size={17} />
      </button>
    ) : undefined;

  return (
    <ExpressiveSheet
      open={Boolean(doc)}
      title={editing ? 'পিডিএফ তথ্য সম্পাদনা' : doc.title}
      subtitle={
        inlineEditingTitle
          ? 'টাইটেল লিখে "সেভ" বাটনে ট্যাপ করুন'
          : `${subject.fullNameBn} · ${
              chapter ? `${chapter.ordinalBn} (${chapter.titleBn})` : 'অধ্যায়'
            }`
      }
      headerTitleNode={headerTitleNode}
      headerAction={headerAction}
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

          {/* Primary Open Actions: In-App Reader first, then Google Drive + Other App / New Tab */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <SpringButton
              variant="filled"
              fullWidth
              haptic="confirm"
              onClick={() => onOpenInApp(doc)}
            >
              <IconEye size={19} />
              <span>অ্যাপেই পড়ুন (স্ক্রোল ও জুম রিডার)</span>
            </SpringButton>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <SpringButton
                variant="tonal"
                fullWidth
                haptic="confirm"
                onClick={() => onOpenInGoogleDrive(doc)}
              >
                <IconGoogleDrive size={18} />
                <span>Google Drive</span>
              </SpringButton>

              <SpringButton
                variant="outlined"
                fullWidth
                onClick={() => (inAndroidApk ? onOpenInOtherApp(doc) : onOpenNewTab(doc))}
              >
                <IconOpenExternal size={17} />
                <span>{inAndroidApk ? 'অন্য অ্যাপে' : 'নতুন ট্যাবে'}</span>
              </SpringButton>
            </div>

            {doc.driveUrl.trim() ? (
              <SpringButton
                variant="secondary-tonal"
                fullWidth
                onClick={() => onOpenDriveLink(doc)}
              >
                <IconOpenExternal size={18} />
                <span>সংযুক্ত Google Drive লিংক খুলুন</span>
              </SpringButton>
            ) : null}
          </div>

          {/* Connected Utility Actions */}
          <div className="connected-group">
            <button
              type="button"
              className="connected-item"
              style={
                doc.isRead
                  ? {
                      background:
                        'color-mix(in srgb, var(--md-primary-container) 36%, var(--md-surface-container-lowest))'
                    }
                  : undefined
              }
              onClick={() => {
                triggerHaptic('toggle');
                onToggleRead(doc);
              }}
            >
              <div style={{ flex: 1, textAlign: 'left' }}>
                <div className="type-title-md">
                  {doc.isRead ? 'পড়া শেষ হিসেবে চিহ্নিত আছে' : 'পড়া শেষ হিসেবে চিহ্নিত করুন'}
                </div>
                <div className="type-caption">
                  {doc.isRead ? 'আবার অপঠিত করতে ট্যাপ করুন' : 'প্রোগ্রেস ট্র্যাক করতে ট্যাপ করুন'}
                </div>
              </div>
              <span
                aria-hidden="true"
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: '9999px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  background: doc.isRead ? 'var(--md-primary)' : 'transparent',
                  color: doc.isRead ? 'var(--md-on-primary)' : 'transparent',
                  border: doc.isRead
                    ? '2px solid var(--md-primary)'
                    : '2px solid var(--md-outline-variant)',
                  transition:
                    'background-color 180ms var(--md-ease-effects), border-color 180ms var(--md-ease-effects), transform 220ms var(--md-ease-spatial)',
                  transform: doc.isRead ? 'scale(1)' : 'scale(0.94)'
                }}
              >
                {doc.isRead ? <IconCheck size={16} /> : null}
              </span>
            </button>

            <button
              type="button"
              className="connected-item"
              onClick={() => {
                triggerHaptic('toggle');
                onToggleStar(doc);
              }}
            >
              <span style={{ color: '#F59E0B', display: 'inline-flex', flexShrink: 0 }}>
                <IconStar size={20} filled={doc.isStarred} />
              </span>
              <div style={{ flex: 1 }}>
                <div className="type-title-md">
                  {doc.isStarred ? 'স্টার তালিকা থেকে সরান' : 'গুরুত্বপূর্ণ হিসেবে স্টার করুন'}
                </div>
              </div>
            </button>

            {!inAndroidApk ? (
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
            ) : null}

            <button
              type="button"
              className="connected-item"
              onClick={() => {
                triggerHaptic('tick');
                setInlineEditingTitle(false);
                setEditing(true);
              }}
            >
              <IconEdit size={20} />
              <div style={{ flex: 1 }}>
                <div className="type-title-md">বিষয়, অধ্যায় বা বিস্তারিত পরিবর্তন</div>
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
              <div className="type-title-md">নিশ্চিতভাবে এই পিডিএফটি রিমুভ করতে চান?</div>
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
                  {busy ? 'রিমুভ হচ্ছে...' : 'হ্যাঁ, মুছে ফেলুন'}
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
