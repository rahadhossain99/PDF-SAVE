import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ActiveTab } from '../../types';
import { IconBookmark, IconLibrary, IconPdfFile, IconSearch, IconSettings, IconUploadPdf } from '../icons/Icons';
import { SpringButton } from './SpringButton';
import { triggerHaptic } from '../../physics/haptics';
import { playMicroSound } from '../../physics/microAcoustics';

interface FloatingNavBarProps {
  activeTab: ActiveTab;
  onChangeTab: (tab: ActiveTab) => void;
  onOpenUpload: () => void;
  totalPdfs?: number;
}

const NAV_ITEMS: { id: ActiveTab; labelBn: string }[] = [
  { id: 'library', labelBn: 'লাইব্রেরি' },
  { id: 'search', labelBn: 'খুঁজুন' },
  { id: 'saved', labelBn: 'সংরক্ষিত' },
  { id: 'settings', labelBn: 'সেটিংস' }
];

function renderNavIcon(id: ActiveTab, active: boolean) {
  switch (id) {
    case 'library':
      return <IconLibrary size={21} filled={active} />;
    case 'search':
      return <IconSearch size={21} />;
    case 'saved':
      return <IconBookmark size={21} filled={active} />;
    case 'settings':
      return <IconSettings size={21} filled={active} />;
  }
}

export const FloatingNavBar: React.FC<FloatingNavBarProps> = React.memo(({
  activeTab,
  onChangeTab,
  onOpenUpload
}) => {
  const pillRef = useRef<HTMLElement | null>(null);
  const btnRefs = useRef<Partial<Record<ActiveTab, HTMLButtonElement | null>>>({});
  const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 6,
    width: 0,
    ready: false
  });

  const measureIndicator = useCallback(() => {
    const activeBtn = btnRefs.current[activeTab];
    if (!activeBtn) return;
    const left = activeBtn.offsetLeft;
    const width = activeBtn.offsetWidth;
    if (width > 0) {
      setIndicator((prev) =>
        prev.left === left && prev.width === width && prev.ready
          ? prev
          : { left, width, ready: true }
      );
    }
  }, [activeTab]);

  useLayoutEffect(() => {
    measureIndicator();
  }, [measureIndicator]);

  useEffect(() => {
    const onResize = () => measureIndicator();
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, [measureIndicator]);

  const handleSelect = (tab: ActiveTab) => {
    if (tab !== activeTab) {
      triggerHaptic('tick');
      playMicroSound('tick');
      onChangeTab(tab);
    }
  };

  return (
    <>
      {/* Desktop Wide Navigation Rail (840px+) */}
      <aside className="desktop-rail" aria-label="প্রধান নেভিগেশন">
        <div className="brand-lockup" style={{ padding: '4px 8px 16px' }}>
          <div className="brand-emblem">
            <IconPdfFile size={21} />
          </div>
          <div className="brand-title-group">
            <span className="type-title-lg">অধ্যায়</span>
            <span className="brand-subtitle">HSC PDF লাইব্রেরি</span>
          </div>
        </div>

        <SpringButton
          variant="filled"
          fullWidth
          haptic="confirm"
          style={{ marginBottom: 10 }}
          onClick={onOpenUpload}
        >
          <IconUploadPdf size={19} />
          <span>পিডিএফ আপলোড</span>
        </SpringButton>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`rail-item-btn ${active ? 'active' : ''}`}
                onClick={() => handleSelect(item.id)}
                aria-current={active ? 'page' : undefined}
              >
                {renderNavIcon(item.id, active)}
                <span>{item.labelBn}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Mobile Floating Pill Navigation Bar (<840px) with GPU Spring Sliding Pill */}
      <div className="floating-nav-wrap">
        <nav ref={pillRef} className="floating-nav-pill" aria-label="প্রধান নেভিগেশন">
          <span
            aria-hidden="true"
            className="floating-nav-indicator"
            style={{
              width: indicator.width,
              opacity: indicator.ready ? 1 : 0,
              transform: `translate3d(${indicator.left}px, 0, 0)`
            }}
          />
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                ref={(el) => {
                  btnRefs.current[item.id] = el;
                }}
                type="button"
                className={`nav-item-btn ${active ? 'active' : ''}`}
                onClick={() => handleSelect(item.id)}
                aria-current={active ? 'page' : undefined}
              >
                {renderNavIcon(item.id, active)}
                <span className="nav-item-label">{item.labelBn}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </>
  );
});
