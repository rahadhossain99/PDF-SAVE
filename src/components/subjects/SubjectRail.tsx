import React, { useEffect, useRef } from 'react';
import { SubjectId } from '../../types';
import { HSC_SUBJECTS } from '../../data/subjects';
import { IconGrid, SubjectIcon } from '../icons/Icons';
import { toBengaliDigits } from '../../utils/bengali';
import { triggerHaptic } from '../../physics/haptics';
import { playMicroSound } from '../../physics/microAcoustics';
import { useTheme } from '../../theme/ThemeProvider';

interface SubjectRailProps {
  selectedSubject: SubjectId | 'overview';
  onSelectSubject: (id: SubjectId | 'overview') => void;
  countsBySubject: Record<SubjectId, number>;
  totalPdfs: number;
}

export const SubjectRail: React.FC<SubjectRailProps> = React.memo(({
  selectedSubject,
  onSelectSubject,
  countsBySubject,
  totalPdfs
}) => {
  const { prefs } = useTheme();
  const isDark = prefs.colorMode === 'dark';
  const railRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const activeBtn = railRef.current?.querySelector('.subject-pill.active') as HTMLElement | null;
    if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
      activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [selectedSubject]);

  const handlePick = (id: SubjectId | 'overview') => {
    if (id !== selectedSubject) {
      triggerHaptic('tick');
      playMicroSound('tick');
      onSelectSubject(id);
    }
  };

  return (
    <div className="subject-rail-wrap" role="tablist" aria-label="বিষয় নির্বাচন" ref={railRef}>
      <div className="subject-rail">
        <button
          type="button"
          role="tab"
          aria-selected={selectedSubject === 'overview'}
          className={`subject-pill ${selectedSubject === 'overview' ? 'active' : ''}`}
          onClick={() => handlePick('overview')}
        >
          <span
            className="subject-pill-dot"
            style={{
              background: 'var(--md-surface-container-high)',
              color: 'var(--md-primary)'
            }}
          >
            <IconGrid size={14} />
          </span>
          <span>সব বিষয়</span>
          <span className="subject-pill-count tnum">{toBengaliDigits(totalPdfs)}</span>
        </button>

        {HSC_SUBJECTS.map((sub) => {
          const active = selectedSubject === sub.id;
          const count = countsBySubject[sub.id] || 0;
          return (
            <button
              key={sub.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`subject-pill ${active ? 'active' : ''}`}
              onClick={() => handlePick(sub.id)}
            >
              <span
                className="subject-pill-dot"
                style={{
                  background: isDark ? sub.darkContainerHex : sub.containerHex,
                  color: isDark ? sub.darkOnContainerHex : sub.onContainerHex
                }}
              >
                <SubjectIcon iconKey={sub.iconKey} size={14} />
              </span>
              <span>{sub.shortNameBn}</span>
              {count > 0 ? (
                <span className="subject-pill-count tnum">{toBengaliDigits(count)}</span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
});
