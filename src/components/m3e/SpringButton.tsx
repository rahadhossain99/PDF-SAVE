import React, { useRef, useState } from 'react';
import { triggerHaptic } from '../../physics/haptics';
import { playMicroSound } from '../../physics/microAcoustics';

interface RippleItem {
  id: number;
  x: number;
  y: number;
  size: number;
}

interface SpringButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'filled' | 'tonal' | 'secondary-tonal' | 'outlined' | 'danger-tonal';
  compact?: boolean;
  fullWidth?: boolean;
  haptic?: 'tap' | 'confirm' | 'tick';
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const SpringButton: React.FC<SpringButtonProps> = ({
  variant = 'filled',
  compact = false,
  fullWidth = false,
  haptic = 'tap',
  className = '',
  onClick,
  onPointerDown,
  children,
  ...rest
}) => {
  const [ripples, setRipples] = useState<RippleItem[]>([]);
  const firedOnPointerRef = useRef(false);

  const spawnFeedback = (target: HTMLButtonElement, clientX: number, clientY: number) => {
    if (!prefersReducedMotion()) {
      const rect = target.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height) * 0.85;
      const x = clientX ? clientX - rect.left - size / 2 : rect.width / 2 - size / 2;
      const y = clientY ? clientY - rect.top - size / 2 : rect.height / 2 - size / 2;
      const id = Date.now() + Math.random();
      setRipples((prev) => [...prev.slice(-1), { id, x, y, size }]);
    }

    triggerHaptic(haptic);
    playMicroSound(haptic === 'confirm' ? 'confirm' : 'tick');
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!rest.disabled && (e.pointerType !== 'mouse' || e.button === 0)) {
      firedOnPointerRef.current = true;
      spawnFeedback(e.currentTarget, e.clientX, e.clientY);
    }
    onPointerDown?.(e);
  };

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!firedOnPointerRef.current && !rest.disabled) {
      spawnFeedback(e.currentTarget, e.clientX, e.clientY);
    }
    firedOnPointerRef.current = false;
    onClick?.(e);
  };

  return (
    <button
      type="button"
      {...rest}
      onPointerDown={handlePointerDown}
      onClick={handleClick}
      className={`m3e-btn ${variant} ${compact ? 'compact' : ''} ${fullWidth ? 'full' : ''} ${className}`}
    >
      {children}
      {ripples.map((r) => (
        <span
          key={r.id}
          className="m3e-ripple-span"
          aria-hidden="true"
          onAnimationEnd={() => setRipples((prev) => prev.filter((item) => item.id !== r.id))}
          style={{
            left: r.x,
            top: r.y,
            width: r.size,
            height: r.size
          }}
        />
      ))}
    </button>
  );
};
