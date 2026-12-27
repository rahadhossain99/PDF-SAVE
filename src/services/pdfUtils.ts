export interface PdfValidationResult {
  valid: boolean;
  reasonBn?: string;
  pageCountEstimate: number | null;
  sha256: string;
}

/**
 * Strictly validates that an uploaded file is a genuine PDF without blocking the UI thread:
 * 1. Extension or MIME check
 * 2. Binary header magic-bytes check (%PDF-)
 * 3. Fast chunked page-count estimation & SHA-256 fingerprint without decoding 18MB into one V8 string
 */
export async function validateStrictPdf(file: File): Promise<PdfValidationResult> {
  const lowerName = file.name.toLowerCase();
  const isPdfMime = file.type === 'application/pdf' || file.type === '';
  const hasPdfExt = lowerName.endsWith('.pdf');

  if (!hasPdfExt && file.type !== 'application/pdf') {
    return {
      valid: false,
      reasonBn: 'শুধুমাত্র PDF (.pdf) ফাইল আপলোড করা যাবে। অন্য ফরম্যাট সমর্থিত নয়।',
      pageCountEstimate: null,
      sha256: ''
    };
  }

  if (!isPdfMime && !hasPdfExt) {
    return {
      valid: false,
      reasonBn: 'ফাইলটি বৈধ PDF নয়। অনুগ্রহ করে একটি .pdf ফাইল নির্বাচন করুন।',
      pageCountEstimate: null,
      sha256: ''
    };
  }

  if (file.size < 16) {
    return {
      valid: false,
      reasonBn: 'ফাইলটি খালি বা ক্ষতিগ্রস্ত মনে হচ্ছে।',
      pageCountEstimate: null,
      sha256: ''
    };
  }

  try {
    const headerSlice = await file.slice(0, 1024).arrayBuffer();
    const headerText = new TextDecoder('latin1').decode(new Uint8Array(headerSlice));

    if (!headerText.includes('%PDF-')) {
      return {
        valid: false,
        reasonBn: 'এই ফাইলটির ভেতরে বৈধ PDF হেডার (%PDF-) পাওয়া যায়নি।',
        pageCountEstimate: null,
        sha256: ''
      };
    }

    // Fast page-count estimate: scan up to 6MB in 512KB chunks with event-loop yields,
    // or inspect /Pages /Count from head+tail slices for larger textbooks (zero RAM spike!)
    let pageCountEstimate: number | null = null;
    if (file.size <= 6 * 1024 * 1024) {
      const fullBuf = await file.arrayBuffer();
      pageCountEstimate = await estimatePagesChunked(new Uint8Array(fullBuf));
      const sha256 = await computeSha256(fullBuf);
      return { valid: true, pageCountEstimate, sha256 };
    }

    // For larger PDFs (>6MB): inspect first 256KB + last 256KB for /Count N in /Pages tree,
    // and hash first 512KB + file size for fast duplicate detection without allocating full RAM
    const headBuf = await file.slice(0, 512 * 1024).arrayBuffer();
    const tailStart = Math.max(0, file.size - 256 * 1024);
    const tailBuf = await file.slice(tailStart, file.size).arrayBuffer();
    pageCountEstimate =
      extractPagesRootCount(new Uint8Array(tailBuf)) ??
      extractPagesRootCount(new Uint8Array(headBuf, 0, Math.min(256 * 1024, headBuf.byteLength)));

    const sha256 = `${await computeSha256(headBuf)}-${file.size}`;
    return { valid: true, pageCountEstimate, sha256 };
  } catch {
    return {
      valid: false,
      reasonBn: 'PDF ফাইলটি পড়া যায়নি। আবার চেষ্টা করুন।',
      pageCountEstimate: null,
      sha256: ''
    };
  }
}

async function estimatePagesChunked(bytes: Uint8Array): Promise<number | null> {
  const decoder = new TextDecoder('latin1');
  const chunkSize = 512 * 1024;
  const overlap = 24;
  let total = 0;

  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const start = offset > 0 ? offset - overlap : 0;
    const end = Math.min(bytes.length, offset + chunkSize);
    const chunkText = decoder.decode(bytes.subarray(start, end));
    const matches = chunkText.match(/\/Type\s*\/Page\b(?!s)/g);
    if (matches) total += matches.length;

    // Yield every chunk so the UI stays responsive during multi-file uploads
    if (end < bytes.length) {
      await new Promise<void>((r) => setTimeout(r, 0));
    }
  }

  return total > 0 ? total : extractPagesRootCount(bytes.subarray(Math.max(0, bytes.length - 128 * 1024)));
}

function extractPagesRootCount(bytes: Uint8Array): number | null {
  const text = new TextDecoder('latin1').decode(bytes);
  // Look for /Type /Pages ... /Count N (or /Count N ... /Type /Pages)
  const regex = /\/Type\s*\/Pages\b[\s\S]{0,200}?\/Count\s+(\d+)|\/Count\s+(\d+)[\s\S]{0,200}?\/Type\s*\/Pages\b/g;
  let maxCount = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const num = Number(match[1] || match[2]);
    if (Number.isFinite(num) && num > maxCount && num < 50000) {
      maxCount = num;
    }
  }
  return maxCount > 0 ? maxCount : null;
}

async function computeSha256(buffer: ArrayBuffer): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', buffer);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return `len-${buffer.byteLength}-${Date.now()}`;
}

export function cleanDefaultTitleFromFilename(fileName: string): string {
  return fileName
    .replace(/\.pdf$/i, '')
    .replace(/[_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
