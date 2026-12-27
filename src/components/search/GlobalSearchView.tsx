import React, { useDeferredValue, useMemo, useState } from 'react';
import { ChapterDefinition, PdfDocumentMeta, PdfTag, SubjectId } from '../../types';
import { getSubjectById, HSC_SUBJECTS, PDF_TAG_META } from '../../data/subjects';
import { buildSearchIndex, searchWithIndex } from '../../utils/searchEngine';
import { PdfListItem } from '../chapters/PdfListItem';
import { SpringButton } from '../m3e/SpringButton';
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

const PAGE_SIZE = 40;

export const GlobalSearchView: React.FC<GlobalSearchViewProps> = React.memo(({
  docs,
  chaptersBySubject,
  onSelectPdf,
  onQuickOpenDrive,
  onToggleStar,
  onRequestDelete
}) => {
  const [query, setQuery] = useState('');
  const [subjectId, setSubjectId] = useState<SubjectId | 'all'>('all');
  const [chapterId, setChapterId] = useState<string>('all');
  const [tag, setTag] = useState<PdfTag | 'all'>('all');
  const [onlyStarred, setOnlyStarred] = useState(false);
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);

  const deferredQuery = useDeferredValue(query);

  const searchIndex = useMemo(
    () => buildSearchIndex(docs, chaptersBySubject),
    [docs, chaptersBySubject]
  );

  // Build chapter dropdown options with per-chapter PDF counts
  const chapterOptions = useMemo(() => {
    const countByChap = new Map<string, number>();
    for (const d of docs) {
      if (subjectId !== 'all' && d.subjectId !== subjectId) continue;
      countByChap.set(d.chapterId, (countByChap.get(d.chapterId) || 0) + 1);
    }

    if (subjectId !== 'all') {
      const list = chaptersBySubject[subjectId] || getSubjectById(subjectId).chapters;
      return list.map((ch) => ({
        id: ch.id,
        label: `${ch.ordinalBn} — ${ch.titleBn}`,
        count: countByChap.get(ch.id) || 0
      }));
    }

    const allOptions: { id: string; label: string; count: number }[] = [];
    for (const sub of HSC_SUBJECTS) {
      const list = chaptersBySubject[sub.id] || sub.chapters;
      for (const ch of list) {
        const count = countByChap.get(ch.id) || 0;
        if (count > 0) {
          allOptions.push({
            id: ch.id,
            label: `${sub.shortNameBn} · ${ch.ordinalBn} — ${ch.titleBn}`,
            count
          });
        }
      }
    }
    return allOptions;
  }, [docs, chaptersBySubject, subjectId]);

  const hasActiveFilters =
    Boolean(query.trim()) ||
    subjectId !== 'all' ||
    chapterId !== 'all' ||
    tag !== 'all' ||
    onlyStarred ||
    onlyUnread;

  const resetFilters = () => {
    triggerHaptic('tick');
    setQuery('');
    setSubjectId('all');
    setChapterId('all');
    setTag('all');
    setOnlyStarred(false);
    setOnlyUnread(false);
    setVisibleLimit(PAGE_SIZE);
  };

  const results = useMemo(
    () =>
      searchWithIndex(searchIndex, {
        query: deferredQuery,
        subjectId,
        chapterId,
        tag,
        onlyStarred,
        onlyUnread
      }),
    [searchIndex, deferredQuery, subjectId, chapterId, tag, onlyStarred, onlyUnread]
  );

  const visibleResults = useMemo(() => results.slice(0, visibleLimit), [results, visibleLimit]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <h1 className="type-headline">সব পিডিএফ খুঁজুন</h1>
        <p className="type-caption" style={{ marginTop: 2 }}>
          বিষয়, অধ্যায়, ট্যাগ বা শিরোনামের যেকোনো শব্দ দিয়ে দ্রুত খুঁজুন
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
          onChange={(e) => {
            setQuery(e.target.value);
            setVisibleLimit(PAGE_SIZE);
          }}
        />
        {query ? (
          <button
            type="button"
            className="icon-btn ghost"
            style={{ width: 34, height: 34 }}
            aria-label="মুছুন"
            onClick={() => {
              setQuery('');
              setVisibleLimit(PAGE_SIZE);
            }}
          >
            <IconClose size={17} />
          </button>
        ) : null}
      </div>

      {/* Subject, Tag & Chapter Filters */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div className="field-group" style={{ gap: 4 }}>
            <label className="field-label" htmlFor="search-subject-select" style={{ fontSize: '0.76rem' }}>
              বিষয়
            </label>
            <select
              id="search-subject-select"
              className="m3e-select"
              aria-label="বিষয় ফিল্টার"
              value={subjectId}
              onChange={(e) => {
                triggerHaptic('tick');
                setSubjectId(e.target.value as SubjectId | 'all');
                setChapterId('all');
                setVisibleLimit(PAGE_SIZE);
              }}
            >
              <option value="all">সব বিষয় (৯টি)</option>
              {HSC_SUBJECTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullNameBn}
                </option>
              ))}
            </select>
          </div>

          <div className="field-group" style={{ gap: 4 }}>
            <label className="field-label" htmlFor="search-tag-select" style={{ fontSize: '0.76rem' }}>
              ট্যাগ
            </label>
            <select
              id="search-tag-select"
              className="m3e-select"
              aria-label="ট্যাগ ফিল্টার"
              value={tag}
              onChange={(e) => {
                triggerHaptic('tick');
                setTag(e.target.value as PdfTag | 'all');
                setVisibleLimit(PAGE_SIZE);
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
        </div>

        <div className="field-group" style={{ gap: 4 }}>
          <label className="field-label" htmlFor="search-chapter-select" style={{ fontSize: '0.76rem' }}>
            অধ্যায়
          </label>
          <select
            id="search-chapter-select"
            className="m3e-select"
            aria-label="অধ্যায় ফিল্টার"
            value={chapterId}
            onChange={(e) => {
              triggerHaptic('tick');
              setChapterId(e.target.value);
              setVisibleLimit(PAGE_SIZE);
            }}
          >
            <option value="all">
              {subjectId === 'all' ? 'সব অধ্যায়' : 'এই বিষয়ের সব অধ্যায়'}
            </option>
            {chapterOptions.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
                {opt.count > 0 ? ` (${toBengaliDigits(opt.count)}টি)` : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="chip-wrap" style={{ paddingTop: 2 }}>
          <button
            type="button"
            className={`filter-chip ${onlyStarred ? 'active' : ''}`}
            onClick={() => {
              triggerHaptic('toggle');
              setOnlyStarred((v) => !v);
              setVisibleLimit(PAGE_SIZE);
            }}
          >
            শুধু স্টার করা
          </button>
          <button
            type="button"
            className={`filter-chip ${onlyUnread ? 'active' : ''}`}
            onClick={() => {
              triggerHaptic('toggle');
              setOnlyUnread((v) => !v);
              setVisibleLimit(PAGE_SIZE);
            }}
          >
            পড়া বাকি
          </button>
          {hasActiveFilters ? (
            <button
              type="button"
              className="filter-chip"
              style={{ color: 'var(--md-error)', borderColor: 'var(--md-error)' }}
              onClick={resetFilters}
            >
              ফিল্টার রিসেট
            </button>
          ) : null}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 2px' }}>
        <div className="type-label tnum" style={{ color: 'var(--md-on-surface-variant)' }}>
          ফলাফল: {toBengaliDigits(results.length)}টি পিডিএফ
        </div>
      </div>

      {results.length === 0 ? (
        <div className="hero-surface" style={{ textAlign: 'center', padding: '32px 18px' }}>
          <div className="type-title-md">কোনো মিল পাওয়া যায়নি</div>
          <p className="type-caption" style={{ marginTop: 4 }}>
            অন্য কোনো কীওয়ার্ড দিয়ে চেষ্টা করুন অথবা ফিল্টার রিসেট করুন।
          </p>
        </div>
      ) : (
        <>
          <div className="connected-group">
            {visibleResults.map((item) => (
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
          {results.length > visibleLimit ? (
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: 4 }}>
              <SpringButton
                variant="tonal"
                compact
                onClick={() => setVisibleLimit((prev) => prev + PAGE_SIZE)}
              >
                আরো দেখুন ({toBengaliDigits(results.length - visibleLimit)}টি বাকি)
              </SpringButton>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
});
