import React, { useState } from 'react';
import { BengaliFontId, StorageStats } from '../../types';
import { M3E_PALETTES } from '../../data/palettes';
import { useTheme } from '../../theme/ThemeProvider';
import { SpringButton } from '../m3e/SpringButton';
import { WavyProgress } from '../m3e/WavyProgress';
import { IconDownload, IconInstallApp, IconMoon, IconSun, IconTrash } from '../icons/Icons';
import { formatFileSizeBn, toBengaliDigits } from '../../utils/bengali';
import { exportLibraryIndexJson } from '../../db/backupService';
import { isRunningStandalonePwa } from '../../services/pwaService';
import { setHapticsEnabled, triggerHaptic } from '../../physics/haptics';

interface SettingsViewProps {
  stats: StorageStats;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
  onClearAllData: () => Promise<void>;
  onNotify: (text: string, tone?: 'neutral' | 'success' | 'error') => void;
}

const FONT_OPTIONS: { id: BengaliFontId; nameBn: string; sample: string }[] = [
  { id: 'noto', nameBn: 'Noto Sans Bengali (ডিফল্ট)', sample: 'পরিচ্ছন্ন আধুনিক বাংলা' },
  { id: 'anek', nameBn: 'Anek Bangla', sample: 'প্রশস্ত এক্সপ্রেসিভ শিরোনাম' },
  { id: 'mina', nameBn: 'Mina', sample: 'জ্যামিতিক মিনিমালিস্ট' }
];

export const SettingsView: React.FC<SettingsViewProps> = React.memo(({
  stats,
  canInstallPwa,
  onInstallPwa,
  onClearAllData,
  onNotify
}) => {
  const { prefs, updatePrefs, setPalette, setColorMode, setFont } = useTheme();
  const [confirmReset, setConfirmReset] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [clearing, setClearing] = useState(false);

  const isInstalled = isRunningStandalonePwa();
  const usedRatio =
    stats.quotaBytes && stats.usageBytes
      ? Math.min(1, stats.usageBytes / stats.quotaBytes)
      : Math.min(1, stats.totalBytes / (500 * 1024 * 1024));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div>
        <h1 className="type-headline">সেটিংস ও কাস্টমাইজেশন</h1>
        <p className="type-caption" style={{ marginTop: 2 }}>
          M3 Expressive থিম, বাংলা ফন্ট, অফলাইন স্টোরেজ ও অ্যাপ ইনস্টলেশন
        </p>
      </div>

      {/* PWA Install Card */}
      <section className="hero-surface" style={{ marginBottom: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <h2 className="type-title-md">হোম স্ক্রিনে অ্যাপ ইনস্টল করুন (PWA)</h2>
            <p className="type-caption" style={{ marginTop: 4 }}>
              {isInstalled
                ? 'অধ্যায় ইতিমধ্যেই আপনার ডিভাইসে অ্যাপ হিসেবে ইনস্টল করা আছে।'
                : 'ব্রাউজারের উপরের ডানদিকের থ্রি-ডট (⋮) মেনুতে ক্লিক করে "Add to Home screen" বা "Install app" নির্বাচন করুন।'}
            </p>
          </div>
          {!isInstalled && canInstallPwa ? (
            <SpringButton variant="filled" compact onClick={onInstallPwa}>
              <IconInstallApp size={17} />
              <span>ইনস্টল</span>
            </SpringButton>
          ) : null}
        </div>
      </section>

      {/* 11 Approved Sunlit Pastel-Tonal Palettes */}
      <section>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <h2 className="type-title-lg">রঙের প্যালেট (১১টি M3 Expressive থিম)</h2>
          <SpringButton
            variant="tonal"
            compact
            onClick={() => {
              triggerHaptic('toggle');
              setColorMode(prefs.colorMode === 'light' ? 'dark' : 'light');
            }}
          >
            {prefs.colorMode === 'light' ? <IconMoon size={16} /> : <IconSun size={16} />}
            <span>{prefs.colorMode === 'light' ? 'ডার্ক মোড' : 'লাইট মোড'}</span>
          </SpringButton>
        </div>

        <div className="palette-grid">
          {M3E_PALETTES.map((p) => {
            const active = prefs.paletteId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                className={`palette-card ${active ? 'active' : ''}`}
                onClick={() => {
                  triggerHaptic('tick');
                  setPalette(p.id);
                }}
              >
                <div
                  className="palette-swatch-bar"
                  style={{
                    background: `linear-gradient(135deg, ${p.gradientStart}, ${p.gradientEnd})`
                  }}
                />
                <div className="type-label">{p.nameBn}</div>
                <div className="type-caption">{p.nameEn}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Bengali Multi-Script Font Switcher */}
      <section>
        <h2 className="type-title-lg" style={{ marginBottom: 10 }}>
          বাংলা ফন্ট নির্বাচন
        </h2>
        <div className="connected-group">
          {FONT_OPTIONS.map((f) => {
            const active = prefs.fontId === f.id;
            return (
              <button
                key={f.id}
                type="button"
                className={`connected-item ${active ? 'selected' : ''}`}
                onClick={() => {
                  triggerHaptic('tick');
                  setFont(f.id);
                }}
              >
                <div style={{ flex: 1 }}>
                  <div className="type-title-md">{f.nameBn}</div>
                  <div className="type-caption">{f.sample}</div>
                </div>
                <span className="type-label">{active ? 'সক্রিয়' : 'নির্বাচন'}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Haptics & Experience Toggles */}
      <section>
        <h2 className="type-title-lg" style={{ marginBottom: 10 }}>
          ট্যাকটাইল ও অভিজ্ঞতা
        </h2>
        <div className="connected-group">
          <div className="connected-item" style={{ cursor: 'default' }}>
            <div style={{ flex: 1 }}>
              <div className="type-title-md">হ্যাপটিক ভাইব্রেশন</div>
              <div className="type-caption">বাটন ও ট্যাবে সূক্ষ্ম স্পর্শ অনুভূতি</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={prefs.hapticsEnabled}
              className={`m3e-switch ${prefs.hapticsEnabled ? 'on' : ''}`}
              onClick={() => {
                const next = !prefs.hapticsEnabled;
                setHapticsEnabled(next);
                updatePrefs({ hapticsEnabled: next });
                if (next) triggerHaptic('toggle');
              }}
            >
              <span className="m3e-switch-thumb" />
            </button>
          </div>

          <div className="connected-item" style={{ cursor: 'default' }}>
            <div style={{ flex: 1 }}>
              <div className="type-title-md">মাইক্রো-অ্যাকোস্টিক সাউন্ড</div>
              <div className="type-caption">ট্যাপ ও সেভ করার সময় মৃদু সাউন্ড</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={prefs.acousticsEnabled}
              className={`m3e-switch ${prefs.acousticsEnabled ? 'on' : ''}`}
              onClick={() => {
                updatePrefs({ acousticsEnabled: !prefs.acousticsEnabled });
                triggerHaptic('toggle');
              }}
            >
              <span className="m3e-switch-thumb" />
            </button>
          </div>

          <div className="connected-item" style={{ cursor: 'default' }}>
            <div style={{ flex: 1 }}>
              <div className="type-title-md">খালি অধ্যায়গুলো দেখাও</div>
              <div className="type-caption">পিডিএফ না থাকলেও সব অধ্যায়ের সিরিয়াল দেখাবে</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={prefs.showEmptyChapters}
              className={`m3e-switch ${prefs.showEmptyChapters ? 'on' : ''}`}
              onClick={() => {
                updatePrefs({ showEmptyChapters: !prefs.showEmptyChapters });
                triggerHaptic('toggle');
              }}
            >
              <span className="m3e-switch-thumb" />
            </button>
          </div>
        </div>
      </section>

      {/* Offline Storage & Backup */}
      <section className="hero-surface" style={{ marginBottom: 0 }}>
        <h2 className="type-title-md">অফলাইন স্টোরেজ (IndexedDB)</h2>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            marginTop: 8,
            marginBottom: 8
          }}
        >
          <span className="type-caption tnum">
            ব্যবহৃত: {formatFileSizeBn(stats.totalBytes)} ({toBengaliDigits(stats.totalPdfs)}টি পিডিএফ)
          </span>
          {stats.quotaBytes ? (
            <span className="type-caption tnum">
              মোট কোটা: {formatFileSizeBn(stats.quotaBytes)}
            </span>
          ) : null}
        </div>
        <WavyProgress value={usedRatio} height={9} />

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 14 }}>
          <SpringButton
            variant="tonal"
            compact
            disabled={exporting}
            onClick={async () => {
              if (exporting) return;
              setExporting(true);
              try {
                await exportLibraryIndexJson();
                onNotify('লাইব্রেরির তালিকা (JSON) এক্সপোর্ট করা হয়েছে।', 'success');
              } catch {
                onNotify('ব্যাকআপ এক্সপোর্ট করতে সমস্যা হয়েছে।', 'error');
              } finally {
                setExporting(false);
              }
            }}
          >
            <IconDownload size={16} />
            <span>{exporting ? 'এক্সপোর্ট হচ্ছে...' : 'তালিকা ব্যাকআপ (JSON)'}</span>
          </SpringButton>

          {!confirmReset ? (
            <SpringButton
              variant="danger-tonal"
              compact
              onClick={() => setConfirmReset(true)}
            >
              <IconTrash size={16} />
              <span>সব ডেটা মুছুন</span>
            </SpringButton>
          ) : (
            <div style={{ display: 'flex', gap: 8 }}>
              <SpringButton
                variant="danger-tonal"
                compact
                disabled={clearing}
                onClick={async () => {
                  if (clearing) return;
                  setClearing(true);
                  try {
                    await onClearAllData();
                    setConfirmReset(false);
                  } catch {
                    onNotify('ডেটা মুছতে সমস্যা হয়েছে।', 'error');
                  } finally {
                    setClearing(false);
                  }
                }}
              >
                {clearing ? 'মুছে ফেলা হচ্ছে...' : 'হ্যাঁ, সব মুছুন'}
              </SpringButton>
              <SpringButton
                variant="outlined"
                compact
                disabled={clearing}
                onClick={() => setConfirmReset(false)}
              >
                বাতিল
              </SpringButton>
            </div>
          )}
        </div>
      </section>
    </div>
  );
});
