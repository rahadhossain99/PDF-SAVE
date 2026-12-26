import React from 'react';
import { ChapterDefinition, PdfDocumentMeta, SubjectId } from '../../types';
import { HSC_SUBJECTS } from '../../data/subjects';
import { IconChevronRight, IconUploadPdf, SubjectIcon } from '../icons/Icons';
import { WavyProgress } from '../m3e/WavyProgress';
import { SpringButton } from '../m3e/SpringButton';
import { formatFileSizeBn, toBengaliDigits } from '../../utils/bengali';
import { triggerHaptic } from '../../physics/haptics';
import { useTheme } from '../../theme/ThemeProvider';

interface SubjectOverviewGridProps {
  docs: PdfDocumentMeta[];
  chaptersBySubject: Record<SubjectId, ChapterDefinition[]>;
  onSelectSubject: (id: SubjectId) => void;
  onQuickUpload: (subjectId?: SubjectId) => void;
}

export const SubjectOverviewGrid: React.FC<SubjectOverviewGridProps> = ({
  docs,
  chaptersBySubject,
  onSelectSubject,
  onQuickUpload
}) => {
  const { prefs } = useTheme();
  const isDark = prefs.colorMode === 'dark';

  const totalBytes = docs.reduce((sum, d) => sum + d.fileSize, 0);
  const readCount = docs.filter((d) => d.isRead).length;

  return (
    <div>
      {/* Hero Summary Surface */}
      <section className="hero-surface">
        <div className="hero-surface-accent" />
        <div className="hero-top">
          <div>
            <h1 className="type-display">তোমার HSC পিডিএফ লাইব্রেরি</h1>
            <p className="type-body" style={{ color: 'var(--md-on-surface-variant)', marginTop: 4 }}>
              ৯টি বিষয়ের সব হ্যান্ডনোট, সিকিউ, এমসিকিউ ও বই অধ্যায় অনুযায়ী সিরিয়ালে সাজিয়ে রাখো।
            </p>
          </div>
        </div>

        <div className="hero-metrics">
          <span className="tonal-pill primary tnum">
            মোট পিডিএফ: {toBengaliDigits(docs.length)}টি
          </span>
          <span className="tonal-pill tnum">
            পড়া হয়েছে: {toBengaliDigits(readCount)}টি
          </span>
          <span className="tonal-pill tertiary tnum">
            স্টোরেজ: {formatFileSizeBn(totalBytes)}
          </span>
        </div>

        <div style={{ marginTop: 14 }}>
          <SpringButton variant="filled" compact onClick={() => onQuickUpload()}>
            <IconUploadPdf size={17} />
            <span>নতুন পিডিএফ আপলোড করুন</span>
          </SpringButton>
        </div>
      </section>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          margin: '0 4px 12px'
        }}
      >
        <h2 className="type-title-lg">সকল বিষয় ({toBengaliDigits(HSC_SUBJECTS.length)})</h2>
        <span className="type-caption">যেকোনো বিষয়ে ট্যাপ করুন</span>
      </div>

      {/* 9-Subject Expressive Grid */}
      <div className="subjects-grid">
        {HSC_SUBJECTS.map((sub) => {
          const subjectDocs = docs.filter((d) => d.subjectId === sub.id);
          const chapters = chaptersBySubject[sub.id] || sub.chapters;
          const coveredChapters = new Set(subjectDocs.map((d) => d.chapterId)).size;
          const ratio = chapters.length > 0 ? coveredChapters / chapters.length : 0;

          return (
            <button
              key={sub.id}
              type="button"
              className="subject-tile"
              onClick={() => {
                triggerHaptic('tap');
                onSelectSubject(sub.id);
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                <span
                  className="hero-subject-badge"
                  style={{
                    width: 42,
                    height: 42,
                    background: isDark ? sub.darkContainerHex : sub.containerHex,
                    color: isDark ? sub.darkOnContainerHex : sub.onContainerHex
                  }}
                >
                  <SubjectIcon iconKey={sub.iconKey} size={20} />
                </span>
                <span style={{ color: 'var(--md-on-surface-variant)' }}>
                  <IconChevronRight size={18} />
                </span>
              </div>

              <div>
                <div className="type-title-md">{sub.fullNameBn}</div>
                <div className="type-caption" style={{ marginTop: 2 }}>
                  {sub.paperLabelBn}
                </div>
              </div>

              <div style={{ width: '100%' }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 6
                  }}
                >
                  <span className="type-label tnum" style={{ color: 'var(--md-primary)' }}>
                    {toBengaliDigits(subjectDocs.length)}টি পিডিএফ
                  </span>
                  <span className="type-caption tnum">
                    {toBengaliDigits(coveredChapters)}/{toBengaliDigits(chapters.length)} অধ্যায়
                  </span>
                </div>
                <WavyProgress value={ratio} height={8} accentColor={sub.accentHex} />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
