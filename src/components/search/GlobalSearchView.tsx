import React, { useMemo, useState } from 'react';
import { ChapterDefinition, PdfDocumentMeta, PdfTag, SubjectId } from '../../types';
import { HSC_SUBJECTS, PDF_TAG_META } from '../../data/subjects';
import { searchDocuments } from '../../utils/searchEngine';
import { PdfListItem } from '../chapters/PdfListItem';
import { IconClose, IconSearch } from '../icons/Icons';
import { toBengaliDigits } from '../../utils/bengali';
import { triggerHaptic } from '../../physics/haptics';

interface GlobalSearchViewProps {
  docs: PdfDocumentMeta[];
  chaptersBySubject: Record<SubjectId, ChapterDefinition[]>;
  onSelectPdf: (doc: PdfDocumentMeta) => void;
  onQuickOpenDrive: (doc: PdfDocumentMeta) => void;
  onToggleStar: (doc: PdfDocumentMeta) => void;
  onRequestDelete: (doc: PdfDocumentMeta) => void;
}

export const GlobalSearchView: React.FC<GlobalSearchViewProps> = ({
  docs,
  chaptersBySubject,
  onSelectPdf,
  onQuickOpenDrive,
  onToggleStar,
  onRequestDelete
}) => {
  const [query, setQuery] = useState('');
  const [subjectId, setSubjectId] = useState<SubjectId | 'all'>('all');
  const [tag, setTag] = useState<PdfTag | 'all'>('all');

  const results = useMemo(
    () =>
      searchDocuments(docs, chaptersBySubject, {
        query,
        subjectId,
        tag
      }),
    [docs, chaptersBySubject, query, subjectId, tag]
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <h1 className="type-headline">সব পিডিএফ খুঁজুন</h1>
        <p className="type-caption" style={{ marginTop: 2 }}>
          শিরোনাম, অধ্যায়, বিষয় বা নোটের যেকোনো শব্দ লিখুন
        </p>
      </div>

      {/* Expressive Search Pill */}
      <div className="search-pill-box">
        <IconSearch size={20} />
        <input
          type="search"
          className="search-pill-input"
          placeholder="যেমন: ভেক্টর, জৈব রসায়ন, কোষ বিভাজন, MCQ..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {query ? (
          <button
            type="button"
            className="icon-btn ghost"
            style={{ width: 34, height: 34 }}
            aria-label="মুছুন"
            onClick={() => setQuery('')}
          >
            <IconClose size={17} />
          </button>
        ) : null}
      </div>

      {/* Subject & Tag Filters */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <select
          className="m3e-select"
          aria-label="বিষয় ফিল্টার"
          value={subjectId}
          onChange={(e) => {
            triggerHaptic('tick');
            setSubjectId(e.target.value as SubjectId | 'all');
          }}
        >
          <option value="all">সব বিষয় (৯টি)</option>
          {HSC_SUBJECTS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.fullNameBn}
            </option>
          ))}
        </select>

        <select
          className="m3e-select"
          aria-label="ট্যাগ ফিল্টার"
          value={tag}
          onChange={(e) => {
            triggerHaptic('tick');
            setTag(e.target.value as PdfTag | 'all');
          }}
        >
          <option value="all">সব ট্যাগ</option>
          {(Object.keys(PDF_TAG_META) as PdfTag[]).map((t) => (
            <option key={t} value={t}>
              {PDF_TAG_META[t].labelBn}
            </option>
          ))}
        </select>
      </div>

      <div className="type-label tnum" style={{ color: 'var(--md-on-surface-variant)' }}>
        ফলাফল: {toBengaliDigits(results.length)}টি পিডিএফ
      </div>

      {results.length === 0 ? (
        <div className="hero-surface" style={{ textAlign: 'center', padding: '32px 18px' }}>
          <div className="type-title-md">কোনো মিল পাওয়া যায়নি</div>
          <p className="type-caption" style={{ marginTop: 4 }}>
            অন্য কোনো কীওয়ার্ড দিয়ে চেষ্টা করুন অথবা ফিল্টার রিসেট করুন।
          </p>
        </div>
      ) : (
        <div className="connected-group">
          {results.map((item) => (
            <PdfListItem
              key={item.doc.id}
              doc={item.doc}
              subtitlePrefix={`${item.subjectNameBn} · ${item.chapterLabelBn}`}
              onSelect={onSelectPdf}
              onQuickOpenDrive={onQuickOpenDrive}
              onToggleStar={onToggleStar}
              onRequestDelete={onRequestDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
};
