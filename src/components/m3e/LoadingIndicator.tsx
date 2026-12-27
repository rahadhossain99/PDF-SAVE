import React from 'react';

interface LoadingIndicatorProps {
  size?: number;
  contained?: boolean;
  label?: string;
}

/**
 * GPU-accelerated M3 Expressive LoadingIndicator (pure CSS rotation — zero JS interval or React re-renders).
 */
export const LoadingIndicator: React.FC<LoadingIndicatorProps> = React.memo(({
  size = 44,
  contained = true,
  label
}) => {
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
          className="m3e-loader-spin"
          width={Math.round(size * 0.66)}
          height={Math.round(size * 0.66)}
          viewBox="0 0 100 100"
          aria-hidden="true"
        >
          <path
            d="M 50 10 C 64 10, 70 22, 82 28 C 94 34, 90 50, 90 50 C 90 50, 94 66, 82 72 C 70 78, 64 90, 50 90 C 36 90, 30 78, 18 72 C 6 66, 10 50, 10 50 C 10 50, 6 34, 18 28 C 30 22, 36 10, 50 10 Z"
            fill="var(--md-primary)"
          />
        </svg>
      </div>
      {label ? <span className="type-caption">{label}</span> : null}
    </div>
  );
});
