import React, { useState } from 'react';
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

export const SpringButton: React.FC<SpringButtonProps> = ({
  variant = 'filled',
  compact = false,
  fullWidth = false,
  haptic = 'tap',
  className = '',
  onClick,
  children,
  ...rest
}) => {
  const [ripples, setRipples] = useState<RippleItem[]>([]);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 0.85;
    const x = e.clientX ? e.clientX - rect.left - size / 2 : rect.width / 2 - size / 2;
    const y = e.clientY ? e.clientY - rect.top - size / 2 : rect.height / 2 - size / 2;
    const id = Date.now() + Math.random();

    setRipples((prev) => [...prev.slice(-2), { id, x, y, size }]);
    window.setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id));
    }, 460);

    triggerHaptic(haptic);
    playMicroSound(haptic === 'confirm' ? 'confirm' : 'tick');
    onClick?.(e);
  };

  return (
    <button
      type="button"
      {...rest}
      onClick={handleClick}
      className={`m3e-btn ${variant} ${compact ? 'compact' : ''} ${fullWidth ? 'full' : ''} ${className}`}
    >
      {ripples.map((r) => (
        <span
          key={r.id}
          className="m3e-ripple-span"
          style={{
            left: r.x,
            top: r.y,
            width: r.size,
            height: r.size
          }}
        />
      ))}
      {children}
    </button>
  );
};
