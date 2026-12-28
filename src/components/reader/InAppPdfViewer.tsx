import React, { useEffect, useRef, useState } from 'react';
import { PdfDocumentMeta } from '../../types';
import { getPdfBlob } from '../../db/indexedDb';
import { LoadingIndicator } from '../m3e/LoadingIndicator';
import { SpringButton } from '../m3e/SpringButton';
import { IconClose, IconDownload, IconGoogleDrive, IconOpenExternal } from '../icons/Icons';
import { triggerHaptic } from '../../physics/haptics';

interface InAppPdfViewerProps {
  doc: PdfDocumentMeta | null;
  onClose: () => void;
  onOpenExternal: (doc: PdfDocumentMeta) => void;
  onDownload: (doc: PdfDocumentMeta) => void;
}

export const InAppPdfViewer: React.FC<InAppPdfViewerProps> = ({
  doc,
  onClose,
  onOpenExternal,
  onDownload
}) => {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const docId = doc?.id ?? null;

  // Separate effect for Escape key & body scroll lock so unrelated App re-renders never reload the PDF
  useEffect(() => {
    if (!docId) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [docId]);

  // Load PDF blob strictly when docId changes; guard against async race / Blob URL leak
  useEffect(() => {
    if (!docId) {
      setBlobUrl(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    let activeUrl: string | null = null;
    setLoading(true);
    setBlobUrl(null);

    getPdfBlob(docId)
      .then((blob) => {
        if (cancelled) return;
        if (blob) {
          activeUrl = URL.createObjectURL(blob);
          setBlobUrl(activeUrl);
        } else {
          setBlobUrl(null);
        }
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setBlobUrl(null);
        setLoading(false);
      });

    return () => {
      cancelled = true;
      if (activeUrl) {
        URL.revokeObjectURL(activeUrl);
        activeUrl = null;
      }
    };
  }, [docId]);

  if (!doc) return null;

  return (
    <div className="pdf-viewer-overlay" role="dialog" aria-modal="true" aria-label={doc.title}>
      <header className="pdf-viewer-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <button
            type="button"
            className="icon-btn ghost"
            aria-label="রিডার বন্ধ করুন"
            onClick={() => {
              triggerHaptic('tick');
              onClose();
            }}
          >
            <IconClose size={21} />
          </button>
          <div style={{ minWidth: 0 }}>
            <div
              className="type-title-md"
              style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
            >
              {doc.title}
            </div>
            <div className="type-caption">অধ্যায় অফলাইন রিডার</div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          <SpringButton
            variant="tonal"
            compact
            onClick={() => onOpenExternal(doc)}
          >
            <IconGoogleDrive size={17} />
            <span>Drive / অ্যাপ</span>
          </SpringButton>
          <button
            type="button"
            className="icon-btn"
            style={{ width: 40, height: 40 }}
            title="ডাউনলোড"
            aria-label="ডাউনলোড"
            onClick={() => {
              triggerHaptic('confirm');
              onDownload(doc);
            }}
          >
            <IconDownload size={18} />
          </button>
        </div>
      </header>

      {loading ? (
        <div
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <LoadingIndicator size={52} label="পিডিএফ লোড হচ্ছে..." />
        </div>
      ) : blobUrl ? (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', position: 'relative' }}>
          <iframe
            src={`${blobUrl}#toolbar=1&navpanes=0`}
            title={doc.title}
            className="pdf-viewer-frame"
          />
          <div
            style={{
              padding: '8px 14px',
              background: 'var(--md-surface-container-low)',
              borderTop: '1px solid var(--md-outline-variant)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              fontSize: '0.78rem',
              color: 'var(--md-on-surface-variant)'
            }}
          >
            <span>মোবাইল ব্রাউজারে প্রিভিউ না দেখালে Google Drive-এ খুলুন।</span>
            <SpringButton
              variant="filled"
              compact
              onClick={() => onOpenExternal(doc)}
            >
              <IconOpenExternal size={14} />
              <span>বাইরের অ্যাপে খুলুন</span>
            </SpringButton>
          </div>
        </div>
      ) : (
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
            textAlign: 'center',
            gap: 12
          }}
        >
          <div className="type-title-md">পিডিএফ ফাইলটি লোড করা যায়নি</div>
          <SpringButton variant="filled" onClick={() => onOpenExternal(doc)}>
            Google Drive / অন্য অ্যাপে চেষ্টা করুন
          </SpringButton>
        </div>
      )}
    </div>
  );
};
