import { CustomChapterRecord, PdfDocumentMeta } from '../types';
import { getAllCustomChapters, getAllPdfMetadata } from './indexedDb';

export interface LibraryIndexBackup {
  app: 'oddhay-hsc-pdf-pwa';
  version: 1;
  exportedAt: string;
  documents: PdfDocumentMeta[];
  customChapters: CustomChapterRecord[];
}

export async function exportLibraryIndexJson(): Promise<void> {
  const [documents, customChapters] = await Promise.all([
    getAllPdfMetadata(),
    getAllCustomChapters()
  ]);

  const payload: LibraryIndexBackup = {
    app: 'oddhay-hsc-pdf-pwa',
    version: 1,
    exportedAt: new Date().toISOString(),
    documents,
    customChapters
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `oddhay-library-index-${dateStamp}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
