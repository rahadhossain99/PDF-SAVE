import React from 'react';

interface WavyProgressProps {
  /** Progress value between 0 and 1 */
  value: number;
  height?: number;
  accentColor?: string;
  /** Only animate the wave track for active in-progress tasks (e.g., upload progress) */
  animated?: boolean;
}

/**
 * Official M3 Expressive LinearWavyProgressIndicator SVG (GPU-composited, zero layout reflow).
 */
export const WavyProgress: React.FC<WavyProgressProps> = React.memo(({
  value,
  height = 10,
  accentColor = 'var(--md-primary)',
  animated = false
}) => {
  const clamped = Math.max(0, Math.min(1, value));
  const shouldAnimate = animated && clamped > 0 && clamped < 1;
  const insetRight = `${(1 - clamped) * 100}%`;

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height,
        borderRadius: '9999px',
        background: 'var(--md-surface-container-high)',
        overflow: 'hidden',
        contain: 'strict'
      }}
      role="progressbar"
      aria-valuenow={Math.round(clamped * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      {clamped > 0 ? (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            clipPath: `inset(0 ${insetRight} 0 0 round 9999px)`,
            transition: 'clip-path 320ms cubic-bezier(0.34, 1.25, 0.64, 1)',
            display: 'flex',
            alignItems: 'center'
          }}
        >
          <svg
            className={shouldAnimate ? 'wavy-svg-track' : undefined}
            width="320"
            height={height}
            viewBox="0 0 320 12"
            preserveAspectRatio="none"
            style={{ width: shouldAnimate ? 'calc(100% + 32px)' : '100%', minWidth: shouldAnimate ? 'calc(100% + 32px)' : '100%', display: 'block' }}
          >
            <path
              d="M0 6 Q 8 1, 16 6 T 32 6 T 48 6 T 64 6 T 80 6 T 96 6 T 112 6 T 128 6 T 144 6 T 160 6 T 176 6 T 192 6 T 208 6 T 224 6 T 240 6 T 256 6 T 272 6 T 288 6 T 304 6 T 320 6"
              fill="none"
              stroke={accentColor}
              strokeWidth="4.2"
              strokeLinecap="round"
            />
          </svg>
        </div>
      ) : null}
    </div>
  );
});
