import React, { useEffect, useRef, useState } from 'react';
import { ChapterDefinition, PdfDocumentMeta, PdfTag, SubjectId } from '../../types';
import { HSC_SUBJECTS, PDF_TAG_META } from '../../data/subjects';
import { ExpressiveSheet } from '../m3e/ExpressiveSheet';
import { SpringButton } from '../m3e/SpringButton';
import { WavyProgress } from '../m3e/WavyProgress';
import { IconCheck, IconClose, IconPdfFile, IconUploadPdf } from '../icons/Icons';
import { cleanDefaultTitleFromFilename, validateStrictPdf } from '../../services/pdfUtils';
import { formatFileSizeBn, toBengaliDigits } from '../../utils/bengali';
import { triggerHaptic } from '../../physics/haptics';
import { playMicroSound } from '../../physics/microAcoustics';

export interface QueuedPdfUploadItem {
  localKey: string;
  file: File;
  title: string;
  pageCountEstimate: number | null;
  sha256: string;
  isDuplicate: boolean;
}

interface UploadPdfSheetProps {
  open: boolean;
  initialSubjectId: SubjectId;
  initialChapterId?: string;
  chaptersBySubject: Record<SubjectId, ChapterDefinition[]>;
  existingDocs: PdfDocumentMeta[];
  onClose: () => void;
  onSavePdfsBatch: (
    items: Array<{
      meta: Omit<PdfDocumentMeta, 'id' | 'createdAt' | 'updatedAt' | 'sortOrder'>;
      file: File;
    }>,
    onProgress: (ratio: number) => void
  ) => Promise<void>;
}

export const UploadPdfSheet: React.FC<UploadPdfSheetProps> = ({
  open,
  initialSubjectId,
  initialChapterId,
  chaptersBySubject,
  existingDocs,
  onClose,
  onSavePdfsBatch
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const prevOpenRef = useRef(false);

  const [subjectId, setSubjectId] = useState<SubjectId>(initialSubjectId);
  const [chapterId, setChapterId] = useState<string>(initialChapterId || '');
  const [tag, setTag] = useState<PdfTag>('handnote');
  const [note, setNote] = useState('');
  const [driveUrl, setDriveUrl] = useState('');

  const [queuedItems, setQueuedItems] = useState<QueuedPdfUploadItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [validating, setValidating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const chapters = chaptersBySubject[subjectId] || [];

  // Only reset form when sheet transitions from closed -> open (prevents wiping queued items on background updates)
  useEffect(() => {
    const wasOpen = prevOpenRef.current;
    prevOpenRef.current = open;
    if (open && !wasOpen) {
      setSubjectId(initialSubjectId);
      const list = chaptersBySubject[initialSubjectId] || [];
      setChapterId(
        initialChapterId && list.some((c) => c.id === initialChapterId)
          ? initialChapterId
          : list[0]?.id || ''
      );
      setTag('handnote');
      setNote('');
      setDriveUrl('');
      setQueuedItems([]);
      setErrorMsg(null);
      setUploadProgress(0);
    }
  }, [open, initialSubjectId, initialChapterId, chaptersBySubject]);

  const handleSubjectChange = (nextSub: SubjectId) => {
    setSubjectId(nextSub);
    const list = chaptersBySubject[nextSub] || [];
    setChapterId(list[0]?.id || '');
  };

  const processFiles = async (fileList: FileList | File[] | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    setErrorMsg(null);
    setValidating(true);

    const seenHashes = new Set<string>();
    for (const d of existingDocs) {
      if (d.sha256) seenHashes.add(d.sha256);
    }
    for (const q of queuedItems) {
      if (q.sha256) seenHashes.add(q.sha256);
    }

    const accepted: QueuedPdfUploadItem[] = [];
    let rejectedCount = 0;

    for (const file of files) {
      const check = await validateStrictPdf(file);
      if (!check.valid) {
        rejectedCount += 1;
        continue;
      }
      const dup = Boolean(check.sha256 && seenHashes.has(check.sha256));
      if (check.sha256) seenHashes.add(check.sha256);
      accepted.push({
        localKey: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        title: cleanDefaultTitleFromFilename(file.name),
        pageCountEstimate: check.pageCountEstimate,
        sha256: check.sha256,
        isDuplicate: dup
      });
    }

    setValidating(false);

    if (accepted.length > 0) {
      triggerHaptic('confirm');
      playMicroSound('pop');
      setQueuedItems((prev) => [...prev, ...accepted]);
    }

    if (rejectedCount > 0) {
      triggerHaptic('reject');
      playMicroSound('error');
      setErrorMsg(
        `${toBengaliDigits(rejectedCount)}টি ফাইল বৈধ PDF (.pdf) না হওয়ায় বাদ দেওয়া হয়েছে।`
      );
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const updateItemTitle = (localKey: string, nextTitle: string) => {
    setQueuedItems((prev) =>
      prev.map((item) => (item.localKey === localKey ? { ...item, title: nextTitle } : item))
    );
  };

  const removeQueuedItem = (localKey: string) => {
    triggerHaptic('tick');
    setQueuedItems((prev) => prev.filter((item) => item.localKey !== localKey));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || validating) return;
    setErrorMsg(null);

    if (queuedItems.length === 0) {
      triggerHaptic('reject');
      setErrorMsg('অনুগ্রহ করে কমপক্ষে একটি PDF (.pdf) ফাইল নির্বাচন করুন।');
      return;
    }

    if (!chapterId) {
      triggerHaptic('reject');
      setErrorMsg('অনুগ্রহ করে একটি অধ্যায় নির্বাচন করুন।');
      return;
    }

    setSaving(true);
    setUploadProgress(0.1);

    try {
      const batch = queuedItems.map((item) => ({
        file: item.file,
        meta: {
          title: item.title.trim() || cleanDefaultTitleFromFilename(item.file.name),
          fileName: item.file.name,
          subjectId,
          chapterId,
          tag,
          fileSize: item.file.size,
          pageCountEstimate: item.pageCountEstimate,
          sha256: item.sha256,
          note: note.trim(),
          driveUrl: queuedItems.length === 1 ? driveUrl.trim() : '',
          isStarred: false,
          isRead: false,
          readCount: 0,
          lastOpenedAt: null
        }
      }));

      await onSavePdfsBatch(batch, (ratio) => setUploadProgress(ratio));
      setUploadProgress(1);
      triggerHaptic('confirm');
      playMicroSound('confirm');
      onClose();
    } catch {
      triggerHaptic('reject');
      playMicroSound('error');
      setErrorMsg('পিডিএফ সেভ করতে সমস্যা হয়েছে। ডিভাইসে পর্যাপ্ত স্টোরেজ আছে কিনা দেখুন।');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ExpressiveSheet
      open={open}
      title="পিডিএফ আপলোড (এক বা একাধিক)"
      subtitle="একসাথে অনেকগুলো PDF নির্বাচন করতে পারবেন · ফোন থেকে ডিলিট করলেও অ্যাপে থাকবে"
      dismissible={!saving && !validating}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf,.pdf"
          multiple
          style={{ display: 'none' }}
          onChange={(e) => processFiles(e.target.files)}
        />

        <div
          className={`pdf-dropzone ${isDragging ? 'dragging' : ''} ${
            queuedItems.length > 0 ? 'has-file' : ''
          }`}
          role="button"
          tabIndex={0}
          onClick={() => {
            if (!saving && !validating) {
              triggerHaptic('tap');
              fileInputRef.current?.click();
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              if (!saving && !validating) {
                triggerHaptic('tap');
                fileInputRef.current?.click();
              }
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (!saving && !validating) processFiles(e.dataTransfer.files);
          }}
        >
          <div
            className="pdf-icon-box"
            style={{ width: 50, height: 50, borderRadius: 'var(--md-shape-lg)' }}
          >
            {queuedItems.length > 0 ? <IconCheck size={23} /> : <IconUploadPdf size={23} />}
          </div>

          {validating ? (
            <div className="type-title-md">PDF ফাইলগুলো যাচাই করা হচ্ছে...</div>
          ) : queuedItems.length > 0 ? (
            <>
              <div className="type-title-md tnum">
                {toBengaliDigits(queuedItems.length)}টি PDF নির্বাচিত হয়েছে
              </div>
              <div className="type-caption">আরও PDF যোগ করতে এখানে ট্যাপ করুন</div>
            </>
          ) : (
            <>
              <div className="type-title-md">এক বা একাধিক PDF নির্বাচন করুন</div>
              <div className="type-caption">
                যে সিরিয়ালে নির্বাচন করবেন, সেই সিরিয়ালেই অধ্যায়ে সেভ হবে
              </div>
            </>
          )}
        </div>

        {errorMsg ? (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: 'var(--md-shape-md)',
              background: 'var(--md-error-container)',
              color: 'var(--md-on-error-container)',
              fontSize: '0.84rem',
              fontWeight: 600
            }}
          >
            {errorMsg}
          </div>
        ) : null}

        {/* Queued Files Editable Title List */}
        {queuedItems.length > 0 ? (
          <div className="field-group">
            <span className="field-label tnum">
              নির্বাচিত পিডিএফ ও শিরোনাম ({toBengaliDigits(queuedItems.length)}টি)
            </span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {queuedItems.map((item, idx) => (
                <div
                  key={item.localKey}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                    padding: '10px 12px',
                    borderRadius: 'var(--md-shape-lg)',
                    background: 'var(--md-surface-container-low)'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="pdf-serial-badge tnum">{toBengaliDigits(idx + 1)}</span>
                    <input
                      type="text"
                      className="m3e-input"
                      style={{ minHeight: 40, padding: '8px 12px', fontSize: '0.88rem' }}
                      value={item.title}
                      onChange={(e) => updateItemTitle(item.localKey, e.target.value)}
                      placeholder="পিডিএফ শিরোনাম"
                      required
                    />
                    <button
                      type="button"
                      className="icon-btn ghost"
                      style={{ width: 38, height: 38 }}
                      aria-label="তালিকা থেকে সরান"
                      disabled={saving}
                      onClick={() => removeQueuedItem(item.localKey)}
                    >
                      <IconClose size={17} />
                    </button>
                  </div>
                  <div className="type-caption tnum" style={{ paddingLeft: 32 }}>
                    {formatFileSizeBn(item.file.size)}
                    {item.pageCountEstimate
                      ? ` · ${toBengaliDigits(item.pageCountEstimate)} পৃষ্ঠা`
                      : ''}
                    {item.isDuplicate ? ' · (আগে থেকে সেভ করা আছে)' : ''}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {/* Subject Selector */}
        <div className="field-group">
          <label className="field-label" htmlFor="pdf-subject-select">
            বিষয় নির্বাচন করুন
          </label>
          <select
            id="pdf-subject-select"
            className="m3e-select"
            value={subjectId}
            onChange={(e) => {
              triggerHaptic('tick');
              handleSubjectChange(e.target.value as SubjectId);
            }}
          >
            {HSC_SUBJECTS.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.fullNameBn} ({sub.paperLabelBn})
              </option>
            ))}
          </select>
        </div>

        {/* Serial Chapter Selector */}
        <div className="field-group">
          <label className="field-label" htmlFor="pdf-chapter-select">
            অধ্যায় নির্বাচন করুন (সিরিয়াল অনুযায়ী)
          </label>
          <select
            id="pdf-chapter-select"
            className="m3e-select"
            value={chapterId}
            onChange={(e) => {
              triggerHaptic('tick');
              setChapterId(e.target.value);
            }}
          >
            {chapters.map((ch) => (
              <option key={ch.id} value={ch.id}>
                {ch.ordinalBn} — {ch.titleBn}
              </option>
            ))}
          </select>
        </div>

        {/* Tag Selector */}
        <div className="field-group">
          <span className="field-label">ক্যাটাগরি / ট্যাগ</span>
          <div className="chip-wrap">
            {(Object.keys(PDF_TAG_META) as PdfTag[]).map((t) => (
              <button
                key={t}
                type="button"
                className={`filter-chip ${tag === t ? 'active' : ''}`}
                onClick={() => {
                  triggerHaptic('tick');
                  setTag(t);
                }}
              >
                {PDF_TAG_META[t].labelBn}
              </button>
            ))}
          </div>
        </div>

        {queuedItems.length <= 1 ? (
          <div className="field-group">
            <label className="field-label" htmlFor="pdf-drive-url">
              সংযুক্ত লিংক (ঐচ্ছিক — YouTube, Google Drive বা যেকোনো লিংক)
            </label>
            <input
              id="pdf-drive-url"
              type="url"
              className="m3e-input"
              placeholder="https://youtube.com/... বা https://drive.google.com/..."
              value={driveUrl}
              onChange={(e) => setDriveUrl(e.target.value)}
            />
          </div>
        ) : null}

        <div className="field-group">
          <label className="field-label" htmlFor="pdf-note-input">
            সংক্ষিপ্ত নোট (ঐচ্ছিক)
          </label>
          <textarea
            id="pdf-note-input"
            className="m3e-textarea"
            placeholder="যেমন: বোর্ড ২০২৪ ও মেডিকেল ভর্তি পরীক্ষার গুরুত্বপূর্ণ টপিক"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        {saving ? (
          <div>
            <div className="type-caption" style={{ marginBottom: 6 }}>
              স্বতন্ত্র অফলাইন কপি সেভ হচ্ছে...
            </div>
            <WavyProgress value={uploadProgress} height={10} animated />
          </div>
        ) : null}

        <div style={{ display: 'flex', gap: 10, paddingTop: 4 }}>
          <SpringButton
            type="submit"
            variant="filled"
            fullWidth
            disabled={saving || validating || queuedItems.length === 0}
          >
            <IconPdfFile size={18} />
            <span>
              {saving
                ? 'সেভ হচ্ছে...'
                : queuedItems.length > 1
                  ? `${toBengaliDigits(queuedItems.length)}টি পিডিএফ সেভ করুন`
                  : 'অধ্যায়ে সেভ করুন'}
            </span>
          </SpringButton>
        </div>
      </form>
    </ExpressiveSheet>
  );
};
