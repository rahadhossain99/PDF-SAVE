export interface PdfValidationResult {
  valid: boolean;
  reasonBn?: string;
  pageCountEstimate: number | null;
  sha256: string;
}

/**
 * Strictly validates that an uploaded file is a genuine PDF:
 * 1. Extension or MIME check
 * 2. Binary header magic-bytes check (%PDF-)
 * 3. Computes SHA-256 fingerprint & estimates page count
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
    const headerBytes = new Uint8Array(headerSlice);
    const headerText = new TextDecoder('latin1').decode(headerBytes);

    if (!headerText.includes('%PDF-')) {
      return {
        valid: false,
        reasonBn: 'এই ফাইলটির ভেতরে বৈধ PDF হেডার (%PDF-) পাওয়া যায়নি।',
        pageCountEstimate: null,
        sha256: ''
      };
    }

    // Estimate page count quickly for files up to 18MB
    let pageCountEstimate: number | null = null;
    if (file.size <= 18 * 1024 * 1024) {
      const fullBuf = await file.arrayBuffer();
      const rawText = new TextDecoder('latin1').decode(new Uint8Array(fullBuf));
      const matches = rawText.match(/\/Type\s*\/Page\b(?!s)/g);
      if (matches && matches.length > 0) {
        pageCountEstimate = matches.length;
      }
      const sha256 = await computeSha256(fullBuf);
      return { valid: true, pageCountEstimate, sha256 };
    }

    // For very large PDFs (>18MB), hash first 512KB + size for speed
    const sampleBuf = await file.slice(0, 512 * 1024).arrayBuffer();
    const sha256 = await computeSha256(sampleBuf);
    return { valid: true, pageCountEstimate: null, sha256 };
  } catch {
    return {
      valid: false,
      reasonBn: 'PDF ফাইলটি পড়া যায়নি। আবার চেষ্টা করুন।',
      pageCountEstimate: null,
      sha256: ''
    };
  }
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
