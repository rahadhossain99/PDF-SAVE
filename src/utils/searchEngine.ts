import { ChapterDefinition, PdfDocumentMeta, PdfTag, SubjectId } from '../types';
import { getSubjectById, PDF_TAG_META } from '../data/subjects';

export interface SearchQueryOptions {
  query: string;
  subjectId?: SubjectId | 'all';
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

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFC')
    .replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function searchDocuments(
  docs: PdfDocumentMeta[],
  chaptersBySubject: Record<SubjectId, ChapterDefinition[]>,
  options: SearchQueryOptions
): SearchResultItem[] {
  const normalizedQuery = normalizeText(options.query);
  const tokens = normalizedQuery ? normalizedQuery.split(' ') : [];

  const results: SearchResultItem[] = [];

  for (const doc of docs) {
    if (options.subjectId && options.subjectId !== 'all' && doc.subjectId !== options.subjectId) {
      continue;
    }
    if (options.tag && options.tag !== 'all' && doc.tag !== options.tag) {
      continue;
    }
    if (options.onlyStarred && !doc.isStarred) continue;
    if (options.onlyUnread && doc.isRead) continue;

    const subject = getSubjectById(doc.subjectId);
    const chapters = chaptersBySubject[doc.subjectId] || subject.chapters;
    const chapter = chapters.find((c) => c.id === doc.chapterId);
    const chapterLabelBn = chapter
      ? `${chapter.ordinalBn} · ${chapter.titleBn}`
      : 'অধ্যায় নির্ধারিত নয়';

    if (tokens.length === 0) {
      results.push({
        doc,
        score: doc.updatedAt / 1e12,
        subjectNameBn: subject.fullNameBn,
        chapterLabelBn
      });
      continue;
    }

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

    const combined = `${titleNorm} ${fileNorm} ${noteNorm} ${subjectNorm} ${chapterNorm} ${tagNorm}`;
    let matchedAll = true;
    let score = 0;

    for (const token of tokens) {
      if (!combined.includes(token)) {
        matchedAll = false;
        break;
      }
      if (titleNorm.startsWith(token)) score += 30;
      else if (titleNorm.includes(token)) score += 20;
      if (chapterNorm.includes(token)) score += 12;
      if (subjectNorm.includes(token)) score += 8;
      if (tagNorm.includes(token)) score += 6;
      if (noteNorm.includes(token) || fileNorm.includes(token)) score += 4;
    }

    if (matchedAll) {
      if (doc.isStarred) score += 2;
      results.push({
        doc,
        score,
        subjectNameBn: subject.fullNameBn,
        chapterLabelBn
      });
    }
  }

  return results.sort((a, b) => b.score - a.score || b.doc.createdAt - a.doc.createdAt);
}
