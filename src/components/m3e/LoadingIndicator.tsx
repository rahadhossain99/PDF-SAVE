import React, { useEffect, useState } from 'react';

const SHAPES = [
  'M 50 10 C 76 10, 90 24, 90 50 C 90 76, 76 90, 50 90 C 24 90, 10 76, 10 50 C 10 24, 24 10, 50 10 Z',
  'M 50 8 C 68 8, 92 26, 92 50 C 92 74, 68 92, 50 92 C 32 92, 8 74, 8 50 C 8 26, 32 8, 50 8 Z',
  'M 50 6 L 63 22 L 85 18 L 78 40 L 94 55 L 75 68 L 76 90 L 54 84 L 38 94 L 28 74 L 8 68 L 20 48 L 12 28 L 34 26 Z',
  'M 50 10 C 66 10, 82 18, 88 34 C 94 50, 88 70, 74 82 C 60 94, 40 94, 26 82 C 12 70, 6 50, 12 34 C 18 18, 34 10, 50 10 Z',
  'M 50 12 L 82 28 L 88 64 L 64 88 L 36 88 L 12 64 L 18 28 Z',
  'M 50 8 C 72 8, 92 28, 92 50 C 92 72, 72 92, 50 92 C 28 92, 8 72, 8 50 C 8 28, 28 8, 50 8 Z',
  'M 50 10 C 64 10, 70 22, 82 28 C 94 34, 90 50, 90 50 C 90 50, 94 66, 82 72 C 70 78, 64 90, 50 90 C 36 90, 30 78, 18 72 C 6 66, 10 50, 10 50 C 10 50, 6 34, 18 28 C 30 22, 36 10, 50 10 Z'
];

interface LoadingIndicatorProps {
  size?: number;
  contained?: boolean;
  label?: string;
}

/**
 * Official M3 Expressive 7-shape morphing LoadingIndicator (650ms cycle, dual rotation).
 */
export const LoadingIndicator: React.FC<LoadingIndicatorProps> = ({
  size = 44,
  contained = true,
  label
}) => {
  const [step, setStep] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setStep((s) => (s + 1) % SHAPES.length);
    }, 650);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div
      style={{
        display: 'inline-flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 10
      }}
      role="status"
      aria-label={label || 'লোড হচ্ছে'}
    >
      <div
        style={{
          width: size,
          height: size,
          borderRadius: '9999px',
          background: contained ? 'var(--md-primary-container)' : 'transparent',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}
      >
        <svg
          width={Math.round(size * 0.66)}
          height={Math.round(size * 0.66)}
          viewBox="0 0 100 100"
          style={{
            transform: `rotate(${step * 52}deg)`,
            transition: 'transform 650ms cubic-bezier(0.34, 1.42, 0.64, 1)'
          }}
        >
          <path
            d={SHAPES[step]}
            fill="var(--md-primary)"
            style={{
              transition: 'd 420ms cubic-bezier(0.2, 0, 0, 1)'
            }}
          />
        </svg>
      </div>
      {label ? <span className="type-caption">{label}</span> : null}
    </div>
  );
};
