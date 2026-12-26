const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBengaliDigits(input: number | string): string {
  return String(input).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

export function formatBengaliOrdinalChapter(order: number): string {
  const map: Record<number, string> = {
    1: '১ম অধ্যায়',
    2: '২য় অধ্যায়',
    3: '৩য় অধ্যায়',
    4: '৪র্থ অধ্যায়',
    5: '৫ম অধ্যায়',
    6: '৬ষ্ঠ অধ্যায়',
    7: '৭ম অধ্যায়',
    8: '৮ম অধ্যায়',
    9: '৯ম অধ্যায়',
    10: '১০ম অধ্যায়',
    11: '১১শ অধ্যায়',
    12: '১২শ অধ্যায়',
    13: '১৩শ অধ্যায়',
    14: '১৪শ অধ্যায়',
    15: '১৫শ অধ্যায়'
  };
  return map[order] || `${toBengaliDigits(order)}তম অধ্যায়`;
}

export function formatFileSizeBn(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '০ কেবি';
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${toBengaliDigits(Math.max(1, Math.round(kb)))} কেবি`;
  }
  const mb = kb / 1024;
  if (mb < 1024) {
    return `${toBengaliDigits(mb.toFixed(1))} এমবি`;
  }
  const gb = mb / 1024;
  return `${toBengaliDigits(gb.toFixed(2))} জিবি`;
}

export function formatRelativeDateBn(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return 'এইমাত্র';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${toBengaliDigits(diffMin)} মিনিট আগে`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${toBengaliDigits(diffHr)} ঘণ্টা আগে`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${toBengaliDigits(diffDay)} দিন আগে`;

  const date = new Date(timestamp);
  const months = [
    'জানু',
    'ফেব্রু',
    'মার্চ',
    'এপ্রিল',
    'মে',
    'জুন',
    'জুলাই',
    'আগস্ট',
    'সেপ্টে',
    'অক্টো',
    'নভে',
    'ডিসে'
  ];
  return `${toBengaliDigits(date.getDate())} ${months[date.getMonth()]} ${toBengaliDigits(
    date.getFullYear()
  )}`;
}

export function sanitizePdfFileName(title: string): string {
  const clean = title
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '')
    .replace(/\s+/g, '_');
  const base = clean.length > 0 ? clean : 'document';
  return base.toLowerCase().endsWith('.pdf') ? base : `${base}.pdf`;
}
