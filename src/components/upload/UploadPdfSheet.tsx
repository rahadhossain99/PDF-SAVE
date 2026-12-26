import React, { useEffect, useRef, useState } from 'react';
import { ChapterDefinition, PdfDocumentMeta, PdfTag, SubjectId } from '../../types';
import { HSC_SUBJECTS, PDF_TAG_META } from '../../data/subjects';
import { ExpressiveSheet } from '../m3e/ExpressiveSheet';
import { SpringButton } from '../m3e/SpringButton';
import { WavyProgress } from '../m3e/WavyProgress';
import { IconCheck, IconPdfFile, IconUploadPdf } from '../icons/Icons';
import { cleanDefaultTitleFromFilename, validateStrictPdf } from '../../services/pdfUtils';
import { formatFileSizeBn, toBengaliDigits } from '../../utils/bengali';
import { triggerHaptic } from '../../physics/haptics';
import { playMicroSound } from '../../physics/microAcoustics';

interface UploadPdfSheetProps {
  open: boolean;
  initialSubjectId: SubjectId;
  initialChapterId?: string;
  chaptersBySubject: Record<SubjectId, ChapterDefinition[]>;
  existingDocs: PdfDocumentMeta[];
  onClose: () => void;
  onSavePdf: (
    meta: Omit<PdfDocumentMeta, 'id' | 'createdAt' | 'updatedAt' | 'sortOrder'>,
    file: File
  ) => Promise<void>;
}

export const UploadPdfSheet: React.FC<UploadPdfSheetProps> = ({
  open,
  initialSubjectId,
  initialChapterId,
  chaptersBySubject,
  existingDocs,
  onClose,
  onSavePdf
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [subjectId, setSubjectId] = useState<SubjectId>(initialSubjectId);
  const [chapterId, setChapterId] = useState<string>(initialChapterId || '');
  const [title, setTitle] = useState('');
  const [tag, setTag] = useState<PdfTag>('handnote');
  const [note, setNote] = useState('');
  const [driveUrl, setDriveUrl] = useState('');

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [pageCountEstimate, setPageCountEstimate] = useState<number | null>(null);
  const [sha256, setSha256] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [validating, setValidating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);

  const chapters = chaptersBySubject[subjectId] || [];

  useEffect(() => {
    if (open) {
      setSubjectId(initialSubjectId);
      const list = chaptersBySubject[initialSubjectId] || [];
      setChapterId(
        initialChapterId && list.some((c) => c.id === initialChapterId)
          ? initialChapterId
          : list[0]?.id || ''
      );
      setTitle('');
      setTag('handnote');
      setNote('');
      setDriveUrl('');
      setSelectedFile(null);
      setPageCountEstimate(null);
      setSha256('');
      setErrorMsg(null);
      setDuplicateWarning(null);
      setUploadProgress(0);
    }
  }, [open, initialSubjectId, initialChapterId, chaptersBySubject]);

  const handleSubjectChange = (nextSub: SubjectId) => {
    setSubjectId(nextSub);
    const list = chaptersBySubject[nextSub] || [];
    setChapterId(list[0]?.id || '');
  };

  const processFile = async (file: File | undefined | null) => {
    if (!file) return;
    setErrorMsg(null);
    setDuplicateWarning(null);
    setValidating(true);

    const check = await validateStrictPdf(file);
    setValidating(false);

    if (!check.valid) {
      triggerHaptic('reject');
      playMicroSound('error');
      setSelectedFile(null);
      setErrorMsg(check.reasonBn || 'শুধুমাত্র বৈধ PDF ফাইল আপলোড করা যাবে।');
      return;
    }

    triggerHaptic('confirm');
    playMicroSound('pop');
    setSelectedFile(file);
    setPageCountEstimate(check.pageCountEstimate);
    setSha256(check.sha256);

    if (!title.trim()) {
      setTitle(cleanDefaultTitleFromFilename(file.name));
    }

    const dup = existingDocs.find((d) => d.sha256 && d.sha256 === check.sha256);
    if (dup) {
      setDuplicateWarning(`সতর্কতা: "${dup.title}" নামে একই পিডিএফ আগে থেকে সেভ করা আছে।`);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!selectedFile) {
      triggerHaptic('reject');
      setErrorMsg('অনুগ্রহ করে প্রথমে একটি PDF (.pdf) ফাইল নির্বাচন করুন।');
      return;
    }

    const cleanTitle = title.trim() || cleanDefaultTitleFromFilename(selectedFile.name);
    if (!chapterId) {
      triggerHaptic('reject');
      setErrorMsg('অনুগ্রহ করে একটি অধ্যায় নির্বাচন করুন।');
      return;
    }

    setSaving(true);
    setUploadProgress(0.35);

    try {
      setUploadProgress(0.75);
      await onSavePdf(
        {
          title: cleanTitle,
          fileName: selectedFile.name,
          subjectId,
          chapterId,
          tag,
          fileSize: selectedFile.size,
          pageCountEstimate,
          sha256,
          note: note.trim(),
          driveUrl: driveUrl.trim(),
          isStarred: false,
          isRead: false,
          readCount: 0,
          lastOpenedAt: null
        },
        selectedFile
      );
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
      title="নতুন পিডিএফ আপলোড"
      subtitle="সম্পূর্ণ কপি অ্যাপে সেভ হবে · ফোন থেকে মূল ফাইল ডিলিট করলেও থাকবে"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf,.pdf"
          style={{ display: 'none' }}
          onChange={(e) => processFile(e.target.files?.[0])}
        />

        <div
          className={`pdf-dropzone ${isDragging ? 'dragging' : ''} ${
            selectedFile ? 'has-file' : ''
          }`}
          role="button"
          tabIndex={0}
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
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
            processFile(e.dataTransfer.files?.[0]);
          }}
        >
          <div
            className="pdf-icon-box"
            style={{ width: 52, height: 52, borderRadius: 'var(--md-shape-lg)' }}
          >
            {selectedFile ? <IconCheck size={24} /> : <IconUploadPdf size={24} />}
          </div>

          {validating ? (
            <div className="type-title-md">PDF ফাইল যাচাই করা হচ্ছে...</div>
          ) : selectedFile ? (
            <>
              <div className="type-title-md" style={{ wordBreak: 'break-word' }}>
                {selectedFile.name}
              </div>
              <div className="type-caption tnum">
                {formatFileSizeBn(selectedFile.size)}
                {pageCountEstimate ? ` · আনুমানিক ${toBengaliDigits(pageCountEstimate)} পৃষ্ঠা` : ''} · পরিবর্তন করতে ট্যাপ করুন
              </div>
            </>
          ) : (
            <>
              <div className="type-title-md">ডাউনলোড করা PDF নির্বাচন করুন</div>
              <div className="type-caption">
                আপলোডের পর মূল ফাইল ফোন থেকে ডিলিট করলেও অ্যাপে সুরক্ষিত থাকবে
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

        {duplicateWarning ? (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: 'var(--md-shape-md)',
              background: 'var(--md-tertiary-container)',
              color: 'var(--md-on-tertiary-container)',
              fontSize: '0.82rem',
              fontWeight: 600
            }}
          >
            {duplicateWarning}
          </div>
        ) : null}

        <div className="field-group">
          <label className="field-label" htmlFor="pdf-title-input">
            পিডিএফ-এর শিরোনাম (Title)
          </label>
          <input
            id="pdf-title-input"
            type="text"
            className="m3e-input"
            placeholder="যেমন: কোষ ও এর গঠন — সম্পূর্ণ হ্যান্ডনোট"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="pdf-subject-select">
            বিষয় নির্বাচন করুন
          </label>
          <select
            id="pdf-subject-select"
            className="m3e-select"
            value={subjectId}
            onChange={(e) => handleSubjectChange(e.target.value as SubjectId)}
          >
            {HSC_SUBJECTS.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.fullNameBn} ({sub.paperLabelBn})
              </option>
            ))}
          </select>
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="pdf-chapter-select">
            অধ্যায় নির্বাচন করুন (সিরিয়াল অনুযায়ী)
          </label>
          <select
            id="pdf-chapter-select"
            className="m3e-select"
            value={chapterId}
            onChange={(e) => setChapterId(e.target.value)}
          >
            {chapters.map((ch) => (
              <option key={ch.id} value={ch.id}>
                {ch.ordinalBn} — {ch.titleBn}
              </option>
            ))}
          </select>
        </div>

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

        <div className="field-group">
          <label className="field-label" htmlFor="pdf-drive-url">
            গুগল ড্রাইভ লিংক (ঐচ্ছিক — সরাসরি Drive অ্যাপে খুলতে চাইলে)
          </label>
          <input
            id="pdf-drive-url"
            type="url"
            className="m3e-input"
            placeholder="https://drive.google.com/file/d/..."
            value={driveUrl}
            onChange={(e) => setDriveUrl(e.target.value)}
          />
        </div>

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
            <WavyProgress value={uploadProgress} height={10} />
          </div>
        ) : null}

        <div style={{ display: 'flex', gap: 10, paddingTop: 4 }}>
          <SpringButton type="submit" variant="filled" fullWidth disabled={saving || !selectedFile}>
            <IconPdfFile size={18} />
            <span>{saving ? 'সেভ হচ্ছে...' : 'অধ্যায়ে সেভ করুন'}</span>
          </SpringButton>
        </div>
      </form>
    </ExpressiveSheet>
  );
};
