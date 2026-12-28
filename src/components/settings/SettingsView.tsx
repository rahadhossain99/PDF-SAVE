import React, { useRef, useState } from 'react';
import { BengaliFontId, StorageStats } from '../../types';
import { M3E_PALETTES } from '../../data/palettes';
import { useTheme } from '../../theme/ThemeProvider';
import { ExpressiveSheet } from '../m3e/ExpressiveSheet';
import { SpringButton } from '../m3e/SpringButton';
import { WavyProgress } from '../m3e/WavyProgress';
import {
  IconCheck,
  IconDownload,
  IconInstallApp,
  IconTrash,
  IconUploadPdf
} from '../icons/Icons';
import { formatFileSizeBn, toBengaliDigits } from '../../utils/bengali';
import { exportFullBackupJson, restoreFullBackupJson } from '../../db/backupService';
import { isRunningStandalonePwa } from '../../services/pwaService';
import { isRunningInAndroidApk } from '../../services/nativeBridge';
import { setHapticsEnabled, triggerHaptic } from '../../physics/haptics';
import { playMicroSound, setAcousticsEnabled } from '../../physics/microAcoustics';

interface SettingsViewProps {
  stats: StorageStats;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
  onClearAllData: () => Promise<void>;
  onAfterRestore: () => Promise<void>;
  onNotify: (text: string, tone?: 'neutral' | 'success' | 'error') => void;
}

const FONT_OPTIONS: { id: BengaliFontId; nameBn: string; sample: string }[] = [
  { id: 'noto', nameBn: 'নোটো সান্স বাংলা (ডিফল্ট)', sample: 'পরিচ্ছন্ন আধুনিক বাংলা' },
  { id: 'anek', nameBn: 'অনেক বাংলা', sample: 'প্রশস্ত এক্সপ্রেসিভ শিরোনাম' },
  { id: 'mina', nameBn: 'মিনা', sample: 'জ্যামিতিক মিনিমালিস্ট' }
];

export const SettingsView: React.FC<SettingsViewProps> = React.memo(({
  stats,
  canInstallPwa,
  onInstallPwa,
  onClearAllData,
  onAfterRestore,
  onNotify
}) => {
  const { prefs, updatePrefs, setPalette, setFont } = useTheme();
  const [confirmReset, setConfirmReset] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [clearing, setClearing] = useState(false);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  const inAndroidApk = isRunningInAndroidApk();
  const isInstalled = isRunningStandalonePwa();
  const usedRatio =
    stats.quotaBytes && stats.usageBytes
      ? Math.min(1, stats.usageBytes / stats.quotaBytes)
      : Math.min(1, stats.totalBytes / (500 * 1024 * 1024));

  const handleDownloadBackup = async () => {
    if (exporting || restoring) return;
    setExporting(true);
    try {
      const res = await exportFullBackupJson(prefs);
      triggerHaptic('confirm');
      if (res.savedToAndroidDownloads) {
        onNotify(
          `ব্যাকআপ ডাউনলোড সফল হয়েছে! Downloads ফোল্ডারে (${res.fileName}) সেভ হয়েছে।`,
          'success'
        );
      } else {
        onNotify(
          `ব্যাকআপ ডাউনলোড সফল হয়েছে! (${toBengaliDigits(res.docCount)}টি পিডিএফ ও সব সেটিং)`,
          'success'
        );
      }
    } catch {
      triggerHaptic('reject');
      onNotify('ব্যাকআপ ডাউনলোড করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।', 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleRestoreBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || restoring || exporting) return;

    setRestoring(true);
    try {
      const res = await restoreFullBackupJson(file);
      if (res.restoredPrefs) {
        updatePrefs(res.restoredPrefs);
      }
      await onAfterRestore();
      triggerHaptic('confirm');
      onNotify(
        `ব্যাকআপ আপলোড সফল হয়েছে! ${toBengaliDigits(res.restoredDocs)}টি পিডিএফ ও সব সেটিং আগের মতো ফিরিয়ে আনা হয়েছে।`,
        'success'
      );
    } catch (err) {
      triggerHaptic('reject');
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'ব্যাকআপ ফাইলটি আপলোড করা যায়নি। সঠিক JSON ফাইল নির্বাচন করুন।';
      onNotify(msg, 'error');
    } finally {
      setRestoring(false);
    }
  };

  const toggleHaptics = () => {
    const next = !prefs.hapticsEnabled;
    setHapticsEnabled(next);
    updatePrefs({ hapticsEnabled: next });
    if (next) triggerHaptic('toggle');
  };

  const toggleAcoustics = () => {
    const next = !prefs.acousticsEnabled;
    setAcousticsEnabled(next);
    updatePrefs({ acousticsEnabled: next });
    triggerHaptic('toggle');
    if (next) playMicroSound('tick');
  };

  const toggleEmptyChapters = () => {
    updatePrefs({ showEmptyChapters: !prefs.showEmptyChapters });
    triggerHaptic('toggle');
  };

  const toggleChapterChevron = () => {
    updatePrefs({ showChapterChevron: !prefs.showChapterChevron });
    triggerHaptic('toggle');
  };

  const toggleFloatingAddButton = () => {
    updatePrefs({ showFloatingAddButton: !prefs.showFloatingAddButton });
    triggerHaptic('toggle');
  };

  const toggleAddCustomChapterButton = () => {
    updatePrefs({ showAddCustomChapterButton: !prefs.showAddCustomChapterButton });
    triggerHaptic('toggle');
  };

  const toggleCustomChapterDelete = () => {
    updatePrefs({ enableCustomChapterDelete: !prefs.enableCustomChapterDelete });
    triggerHaptic('toggle');
  };

  const LATEST_APK_DIRECT_URL =
    'https://github.com/rahadhossain99/PDF-SAVE/releases/latest/download/Oddhay-HSC-PDF-latest.apk';
  const LATEST_RELEASE_PAGE_URL =
    'https://github.com/rahadhossain99/PDF-SAVE/releases/latest';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {/* Web-Only Android APK Direct Download Card (automatically hidden inside Android APK) */}
      {!inAndroidApk ? (
        <section className="hero-surface" style={{ marginBottom: 0 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <h2 className="type-title-md">অ্যান্ড্রয়েড অ্যাপ (APK) ডাউনলোড করুন</h2>
              <p className="type-caption" style={{ marginTop: 4 }}>
                ফোনে সরাসরি নেটিভ অফলাইন PDF রিডার, দ্রুত স্ক্রল ও হ্যাপটিক অভিজ্ঞতা পেতে সর্বশেষ অধ্যায় APK ইনস্টল করুন।
              </p>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <a
                href={LATEST_APK_DIRECT_URL}
                className="m3e-btn filled compact"
                style={{ textDecoration: 'none' }}
                onClick={() => triggerHaptic('confirm')}
              >
                <IconDownload size={16} />
                <span>অ্যান্ড্রয়েড APK ডাউনলোড</span>
              </a>
              <a
                href={LATEST_RELEASE_PAGE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="m3e-btn outlined compact"
                style={{ textDecoration: 'none' }}
                onClick={() => triggerHaptic('tick')}
              >
                <span>সর্বশেষ রিলিজ দেখুন</span>
              </a>
            </div>
          </div>
        </section>
      ) : null}

      {/* PWA Install Card (hidden inside Android APK) */}
      {!inAndroidApk ? (
        <section className="hero-surface" style={{ marginBottom: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div>
              <h2 className="type-title-md">হোম স্ক্রিনে অ্যাপ ইনস্টল করুন</h2>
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
      ) : null}

      {/* 11 Approved Sunlit Pastel-Tonal Palettes */}
      <section>
        <h2 className="type-title-lg" style={{ marginBottom: 10 }}>
          রঙের থিম
        </h2>

        <div className="palette-grid">
          {M3E_PALETTES.map((p) => {
            const active = prefs.paletteId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                className={`palette-card ${active ? 'active' : ''}`}
                onClick={() => {
                  if (!active) {
                    triggerHaptic('tick');
                    setPalette(p.id);
                  }
                }}
              >
                <div
                  className="palette-swatch-bar"
                  style={{
                    background: `linear-gradient(135deg, ${p.gradientStart}, ${p.gradientEnd})`
                  }}
                />
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 6,
                    width: '100%'
                  }}
                >
                  <span className="type-label">{p.nameBn}</span>
                  {active ? (
                    <span style={{ color: 'var(--md-primary)', display: 'inline-flex' }}>
                      <IconCheck size={16} />
                    </span>
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Bengali Multi-Script Font Switcher */}
      <section>
        <h2 className="type-title-lg" style={{ marginBottom: 10 }}>
          বাংলা ফন্ট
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
                  if (!active) {
                    triggerHaptic('tick');
                    setFont(f.id);
                  }
                }}
              >
                <div style={{ flex: 1 }}>
                  <div className="type-title-md">{f.nameBn}</div>
                  <div className="type-caption">{f.sample}</div>
                </div>
                {active ? (
                  <span style={{ display: 'inline-flex', color: 'var(--md-on-primary-container)' }}>
                    <IconCheck size={19} />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </section>

      {/* Haptics & Interface Preferences */}
      <section>
        <h2 className="type-title-lg" style={{ marginBottom: 10 }}>
          স্পর্শ ও ইন্টারফেস
        </h2>
        <div className="connected-group">
          <div
            role="button"
            tabIndex={0}
            className="connected-item"
            onClick={toggleHaptics}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggleHaptics();
              }
            }}
          >
            <div style={{ flex: 1 }}>
              <div className="type-title-md">হ্যাপটিক ভাইব্রেশন</div>
              <div className="type-caption">বাটন ও ট্যাবে সূক্ষ্ম স্পর্শ অনুভূতি</div>
            </div>
            <span
              role="switch"
              aria-checked={prefs.hapticsEnabled}
              aria-label="হ্যাপটিক ভাইব্রেশন"
              className={`m3e-switch ${prefs.hapticsEnabled ? 'on' : ''}`}
            >
              <span className="m3e-switch-thumb" />
            </span>
          </div>

          <div
            role="button"
            tabIndex={0}
            className="connected-item"
            onClick={toggleAcoustics}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggleAcoustics();
              }
            }}
          >
            <div style={{ flex: 1 }}>
              <div className="type-title-md">ট্যাপ সাউন্ড</div>
              <div className="type-caption">ট্যাপ ও সেভ করার সময় মৃদু সাউন্ড</div>
            </div>
            <span
              role="switch"
              aria-checked={prefs.acousticsEnabled}
              aria-label="ট্যাপ সাউন্ড"
              className={`m3e-switch ${prefs.acousticsEnabled ? 'on' : ''}`}
            >
              <span className="m3e-switch-thumb" />
            </span>
          </div>

          <div
            role="button"
            tabIndex={0}
            className="connected-item"
            onClick={toggleEmptyChapters}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggleEmptyChapters();
              }
            }}
          >
            <div style={{ flex: 1 }}>
              <div className="type-title-md">খালি অধ্যায়গুলো দেখাও</div>
              <div className="type-caption">পিডিএফ না থাকলেও সব অধ্যায়ের সিরিয়াল দেখাবে</div>
            </div>
            <span
              role="switch"
              aria-checked={prefs.showEmptyChapters}
              aria-label="খালি অধ্যায়গুলো দেখাও"
              className={`m3e-switch ${prefs.showEmptyChapters ? 'on' : ''}`}
            >
              <span className="m3e-switch-thumb" />
            </span>
          </div>

          <div
            role="button"
            tabIndex={0}
            className="connected-item"
            onClick={toggleChapterChevron}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggleChapterChevron();
              }
            }}
          >
            <div style={{ flex: 1 }}>
              <div className="type-title-md">অধ্যায়ের ড্রপডাউন আইকন দেখান</div>
              <div className="type-caption">অধ্যায়ের '+' বাটনের পাশে নিচমুখী আইকন (∨) দেখাবে</div>
            </div>
            <span
              role="switch"
              aria-checked={prefs.showChapterChevron}
              aria-label="অধ্যায়ের ড্রপডাউন আইকন দেখান"
              className={`m3e-switch ${prefs.showChapterChevron ? 'on' : ''}`}
            >
              <span className="m3e-switch-thumb" />
            </span>
          </div>

          <div
            role="button"
            tabIndex={0}
            className="connected-item"
            onClick={toggleFloatingAddButton}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggleFloatingAddButton();
              }
            }}
          >
            <div style={{ flex: 1 }}>
              <div className="type-title-md">ভাসমান 'পিডিএফ যোগ করুন' বাটন দেখান</div>
              <div className="type-caption">স্ক্রিনের নিচে ডানদিকে দ্রুত আপলোড বাটন দেখাবে</div>
            </div>
            <span
              role="switch"
              aria-checked={prefs.showFloatingAddButton}
              aria-label="ভাসমান 'পিডিএফ যোগ করুন' বাটন দেখান"
              className={`m3e-switch ${prefs.showFloatingAddButton ? 'on' : ''}`}
            >
              <span className="m3e-switch-thumb" />
            </span>
          </div>

          <div
            role="button"
            tabIndex={0}
            className="connected-item"
            onClick={toggleAddCustomChapterButton}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggleAddCustomChapterButton();
              }
            }}
          >
            <div style={{ flex: 1 }}>
              <div className="type-title-md">নতুন কাস্টম অধ্যায় যোগ বাটন দেখান</div>
              <div className="type-caption">
                অধ্যায়ের তালিকার নিচে '+ নতুন কাস্টম অধ্যায় যোগ করুন' বাটনটি দেখাবে
              </div>
            </div>
            <span
              role="switch"
              aria-checked={prefs.showAddCustomChapterButton}
              aria-label="নতুন কাস্টম অধ্যায় যোগ বাটন দেখান"
              className={`m3e-switch ${prefs.showAddCustomChapterButton ? 'on' : ''}`}
            >
              <span className="m3e-switch-thumb" />
            </span>
          </div>

          <div
            role="button"
            tabIndex={0}
            className="connected-item"
            onClick={toggleCustomChapterDelete}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggleCustomChapterDelete();
              }
            }}
          >
            <div style={{ flex: 1 }}>
              <div className="type-title-md">কাস্টম অধ্যায় ডিলিট অপশন</div>
              <div className="type-caption">
                চালু থাকলে নিজের তৈরি কাস্টম অধ্যায় বামদিকে টেনে (সোয়াইপ) ডিলিট করা যাবে
              </div>
            </div>
            <span
              role="switch"
              aria-checked={prefs.enableCustomChapterDelete}
              aria-label="কাস্টম অধ্যায় ডিলিট অপশন"
              className={`m3e-switch ${prefs.enableCustomChapterDelete ? 'on' : ''}`}
            >
              <span className="m3e-switch-thumb" />
            </span>
          </div>
        </div>
      </section>

      {/* Offline Storage & Full JSON Backup/Restore */}
      <section className="hero-surface" style={{ marginBottom: 0 }}>
        <h2 className="type-title-md">অফলাইন স্টোরেজ ও ব্যাকআপ</h2>
        <p className="type-caption" style={{ marginTop: 4 }}>
          ব্যাকআপ ডাউনলোড করে রাখলে অ্যাপ ডিলিট করলেও পরে ফাইল আপলোড করে সব পিডিএফ, সিরিয়াল ও সেটিং আগের মতো ফিরিয়ে আনতে পারবেন।
        </p>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            marginTop: 10,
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

        <input
          ref={restoreInputRef}
          type="file"
          accept=".json,application/json"
          style={{ display: 'none' }}
          onChange={handleRestoreBackupFile}
        />

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 14 }}>
          <SpringButton
            variant="filled"
            compact
            fullWidth
            disabled={exporting || restoring}
            onClick={handleDownloadBackup}
          >
            <IconDownload size={16} />
            <span>{exporting ? 'ডাউনলোড হচ্ছে...' : 'ব্যাকআপ ডাউনলোড'}</span>
          </SpringButton>

          <SpringButton
            variant="tonal"
            compact
            fullWidth
            disabled={exporting || restoring}
            onClick={() => {
              restoreInputRef.current?.click();
            }}
          >
            <IconUploadPdf size={16} />
            <span>{restoring ? 'আপলোড হচ্ছে...' : 'ব্যাকআপ আপলোড'}</span>
          </SpringButton>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 12 }}>
          <SpringButton
            variant="danger-tonal"
            compact
            onClick={() => setConfirmReset(true)}
          >
            <IconTrash size={16} />
            <span>সব ডেটা মুছুন</span>
          </SpringButton>
        </div>
      </section>

      <ExpressiveSheet
        open={confirmReset}
        title="সব ডেটা মুছে ফেলবেন?"
        subtitle="এই কাজটি আর ফেরত আনা যাবে না"
        dismissible={!clearing}
        onClose={() => setConfirmReset(false)}
      >
        <p className="type-body" style={{ color: 'var(--md-on-surface-variant)' }}>
          কনফার্ম করলে আপনার সংরক্ষিত সব পিডিএফ ও কাস্টম অধ্যায় অ্যাপের লোকাল স্টোরেজ থেকে স্থায়ীভাবে মুছে যাবে। আগে ব্যাকআপ ডাউনলোড করে নিলে পরে আবার ফিরিয়ে আনতে পারবেন।
        </p>
        <div style={{ display: 'flex', gap: 10 }}>
          <SpringButton
            variant="danger-tonal"
            fullWidth
            haptic="confirm"
            disabled={clearing}
            onClick={async () => {
              if (clearing) return;
              setClearing(true);
              try {
                await onClearAllData();
                setConfirmReset(false);
              } catch {
                triggerHaptic('reject');
                onNotify('ডেটা মুছতে সমস্যা হয়েছে।', 'error');
              } finally {
                setClearing(false);
              }
            }}
          >
            <IconTrash size={18} />
            <span>{clearing ? 'মুছে ফেলা হচ্ছে...' : 'হ্যাঁ, সব মুছুন'}</span>
          </SpringButton>
          <SpringButton
            variant="outlined"
            fullWidth
            disabled={clearing}
            onClick={() => setConfirmReset(false)}
          >
            বাতিল
          </SpringButton>
        </div>
      </ExpressiveSheet>
    </div>
  );
});
