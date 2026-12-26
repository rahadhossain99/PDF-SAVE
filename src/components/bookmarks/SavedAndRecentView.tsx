import React, { useMemo, useState } from 'react';
import { ChapterDefinition, PdfDocumentMeta, SubjectId } from '../../types';
import { getSubjectById } from '../../data/subjects';
import { PdfListItem } from '../chapters/PdfListItem';
import { toBengaliDigits } from '../../utils/bengali';
import { triggerHaptic } from '../../physics/haptics';

interface SavedAndRecentViewProps {
  docs: PdfDocumentMeta[];
  chaptersBySubject: Record<SubjectId, ChapterDefinition[]>;
  onSelectPdf: (doc: PdfDocumentMeta) => void;
  onQuickOpenDrive: (doc: PdfDocumentMeta) => void;
  onToggleStar: (doc: PdfDocumentMeta) => void;
  onRequestDelete: (doc: PdfDocumentMeta) => void;
}

type SavedTabMode = 'starred' | 'recent' | 'unread';

export const SavedAndRecentView: React.FC<SavedAndRecentViewProps> = ({
  docs,
  chaptersBySubject,
  onSelectPdf,
  onQuickOpenDrive,
  onToggleStar,
  onRequestDelete
}) => {
  const [mode, setMode] = useState<SavedTabMode>('starred');

  const starredDocs = useMemo(
    () => docs.filter((d) => d.isStarred).sort((a, b) => b.updatedAt - a.updatedAt),
    [docs]
  );

  const recentDocs = useMemo(
    () =>
      docs
        .filter((d) => d.lastOpenedAt !== null)
        .sort((a, b) => (b.lastOpenedAt || 0) - (a.lastOpenedAt || 0))
        .slice(0, 25),
    [docs]
  );

  const unreadDocs = useMemo(
    () => docs.filter((d) => !d.isRead).sort((a, b) => b.createdAt - a.createdAt),
    [docs]
  );

  const activeList =
    mode === 'starred' ? starredDocs : mode === 'recent' ? recentDocs : unreadDocs;

  const getContextLabel = (doc: PdfDocumentMeta) => {
    const sub = getSubjectById(doc.subjectId);
    const ch = (chaptersBySubject[doc.subjectId] || sub.chapters).find(
      (c) => c.id === doc.chapterId
    );
    return `${sub.shortNameBn}${ch ? ` · ${ch.ordinalBn}` : ''}`;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <h1 className="type-headline">সংরক্ষিত ও সাম্প্রতিক</h1>
        <p className="type-caption" style={{ marginTop: 2 }}>
          স্টার করা গুরুত্বপূর্ণ নোট, সম্প্রতি খোলা ও অপঠিত পিডিএফ
        </p>
      </div>

      {/* Connected Filter Chips */}
      <div className="chip-wrap">
        <button
          type="button"
          className={`filter-chip ${mode === 'starred' ? 'active' : ''}`}
          onClick={() => {
            triggerHaptic('tick');
            setMode('starred');
          }}
        >
          স্টার করা ({toBengaliDigits(starredDocs.length)})
        </button>
        <button
          type="button"
          className={`filter-chip ${mode === 'recent' ? 'active' : ''}`}
          onClick={() => {
            triggerHaptic('tick');
            setMode('recent');
          }}
        >
          সাম্প্রতিক ({toBengaliDigits(recentDocs.length)})
        </button>
        <button
          type="button"
          className={`filter-chip ${mode === 'unread' ? 'active' : ''}`}
          onClick={() => {
            triggerHaptic('tick');
            setMode('unread');
          }}
        >
          অপঠিত ({toBengaliDigits(unreadDocs.length)})
        </button>
      </div>

      {activeList.length === 0 ? (
        <div className="hero-surface" style={{ textAlign: 'center', padding: '32px 18px' }}>
          <div className="type-title-md">
            {mode === 'starred'
              ? 'এখনো কোনো পিডিএফ স্টার করা হয়নি'
              : mode === 'recent'
                ? 'সম্প্রতি কোনো পিডিএফ খোলা হয়নি'
                : 'সব পিডিএফ পড়া সম্পন্ন হয়েছে'}
          </div>
          <p className="type-caption" style={{ marginTop: 4 }}>
            লাইব্রেরি থেকে পিডিএফ স্টার বা ওপেন করলে এখানে সাথে সাথে দেখা যাবে।
          </p>
        </div>
      ) : (
        <div className="connected-group">
          {activeList.map((doc) => (
            <PdfListItem
              key={doc.id}
              doc={doc}
              subtitlePrefix={getContextLabel(doc)}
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
