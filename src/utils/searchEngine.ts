import { ChapterDefinition, PdfDocumentMeta, PdfTag, SubjectId } from '../types';
import { getSubjectById, PDF_TAG_META } from '../data/subjects';

export interface SearchQueryOptions {
  query: string;
  subjectId?: SubjectId | 'all';
  chapterId?: string | 'all';
  tag?: PdfTag | 'all';
  onlyStarred?: boolean;
  onlyUnread?: boolean;
}

export interface SearchResultItem {
  doc: PdfDocumentMeta;
  score: number;
  subjectNameBn: string;
  chapterLabelBn: string;
}

export interface IndexedPdfEntry {
  doc: PdfDocumentMeta;
  subjectNameBn: string;
  chapterLabelBn: string;
  titleNorm: string;
  fileNorm: string;
  noteNorm: string;
  subjectNorm: string;
  chapterNorm: string;
  tagNorm: string;
  combined: string;
}

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFC')
    .replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Pre-computes normalized fields and O(1) chapter lookups once per docs/chapters change,
 * making per-keystroke search instant even with hundreds of PDFs.
 */
export function buildSearchIndex(
  docs: PdfDocumentMeta[],
  chaptersBySubject: Record<SubjectId, ChapterDefinition[]>
): IndexedPdfEntry[] {
  const chapterLookup = new Map<string, ChapterDefinition>();
  for (const list of Object.values(chaptersBySubject)) {
    for (const ch of list) {
      chapterLookup.set(ch.id, ch);
    }
  }

  return docs.map((doc) => {
    const subject = getSubjectById(doc.subjectId);
    const chapter = chapterLookup.get(doc.chapterId);
    const chapterLabelBn = chapter
      ? `${chapter.ordinalBn} · ${chapter.titleBn}`
      : 'অধ্যায় নির্ধারিত নয়';

    const titleNorm = normalizeText(doc.title);
    const fileNorm = normalizeText(doc.fileName);
    const noteNorm = normalizeText(doc.note);
    const subjectNorm = normalizeText(`${subject.fullNameBn} ${subject.nameEn}`);
    const chapterNorm = normalizeText(
      chapter ? `${chapter.ordinalBn} ${chapter.titleBn} ${chapter.titleEn}` : ''
    );
    const tagNorm = normalizeText(
      `${PDF_TAG_META[doc.tag]?.labelBn || ''} ${PDF_TAG_META[doc.tag]?.labelEn || ''}`
    );

    return {
      doc,
      subjectNameBn: subject.fullNameBn,
      chapterLabelBn,
      titleNorm,
      fileNorm,
      noteNorm,
      subjectNorm,
      chapterNorm,
      tagNorm,
      combined: `${titleNorm} ${fileNorm} ${noteNorm} ${subjectNorm} ${chapterNorm} ${tagNorm}`
    };
  });
}

export function searchWithIndex(
  index: IndexedPdfEntry[],
  options: SearchQueryOptions
): SearchResultItem[] {
  const normalizedQuery = normalizeText(options.query);
  const tokens = normalizedQuery ? normalizedQuery.split(' ') : [];
  const results: SearchResultItem[] = [];

  for (const entry of index) {
    const { doc } = entry;
    if (options.subjectId && options.subjectId !== 'all' && doc.subjectId !== options.subjectId) {
      continue;
    }
    if (options.chapterId && options.chapterId !== 'all' && doc.chapterId !== options.chapterId) {
      continue;
    }
    if (options.tag && options.tag !== 'all' && doc.tag !== options.tag) {
      continue;
    }
    if (options.onlyStarred && !doc.isStarred) continue;
    if (options.onlyUnread && doc.isRead) continue;

    if (tokens.length === 0) {
      results.push({
        doc,
        score: doc.updatedAt / 1e12,
        subjectNameBn: entry.subjectNameBn,
        chapterLabelBn: entry.chapterLabelBn
      });
      continue;
    }

    let matchedAll = true;
    let score = 0;

    for (const token of tokens) {
      if (!entry.combined.includes(token)) {
        matchedAll = false;
        break;
      }
      if (entry.titleNorm.startsWith(token)) score += 30;
      else if (entry.titleNorm.includes(token)) score += 20;
      if (entry.chapterNorm.includes(token)) score += 12;
      if (entry.subjectNorm.includes(token)) score += 8;
      if (entry.tagNorm.includes(token)) score += 6;
      if (entry.noteNorm.includes(token) || entry.fileNorm.includes(token)) score += 4;
    }

    if (matchedAll) {
      if (doc.isStarred) score += 2;
      results.push({
        doc,
        score,
        subjectNameBn: entry.subjectNameBn,
        chapterLabelBn: entry.chapterLabelBn
      });
    }
  }

  return results.sort((a, b) => b.score - a.score || b.doc.createdAt - a.doc.createdAt);
}

export function searchDocuments(
  docs: PdfDocumentMeta[],
  chaptersBySubject: Record<SubjectId, ChapterDefinition[]>,
  options: SearchQueryOptions
): SearchResultItem[] {
  return searchWithIndex(buildSearchIndex(docs, chaptersBySubject), options);
}
