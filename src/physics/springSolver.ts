import { useEffect, useRef, useState } from 'react';

export interface SpringSpec {
  stiffness: number; // k
  dampingRatio: number; // zeta (ζ)
}

/**
 * Official M3 Expressive MotionScheme.expressive() spring constants
 * Spatial springs may overshoot (ζ < 1.0); Effects springs are critically damped (ζ = 1.0).
 */
export const M3E_SPRINGS = {
  fastSpatial: { stiffness: 800, dampingRatio: 0.6 } as SpringSpec,
  defaultSpatial: { stiffness: 380, dampingRatio: 0.8 } as SpringSpec,
  slowSpatial: { stiffness: 200, dampingRatio: 0.8 } as SpringSpec,
  fastEffects: { stiffness: 3800, dampingRatio: 1.0 } as SpringSpec,
  defaultEffects: { stiffness: 1600, dampingRatio: 1.0 } as SpringSpec,
  slowEffects: { stiffness: 800, dampingRatio: 1.0 } as SpringSpec,
  loadingMorph: { stiffness: 200, dampingRatio: 0.6 } as SpringSpec
};

/**
 * Analytical closed-form damped harmonic oscillator solver.
 * Computes exact displacement x(t) and velocity v(t) without Euler integration drift.
 */
export function solveSpringAnalytical(
  initialDisplacement: number,
  initialVelocity: number,
  spec: SpringSpec,
  elapsedSeconds: number
): { displacement: number; velocity: number } {
  const omega0 = Math.sqrt(spec.stiffness);
  const zeta = spec.dampingRatio;
  const x0 = initialDisplacement;
  const v0 = initialVelocity;
  const t = Math.max(0, elapsedSeconds);

  if (zeta < 1) {
    // Underdamped (expressive overshoot)
    const omegaD = omega0 * Math.sqrt(1 - zeta * zeta);
    const decay = Math.exp(-zeta * omega0 * t);
    const A = x0;
    const B = (v0 + zeta * omega0 * x0) / omegaD;
    const cosTerm = Math.cos(omegaD * t);
    const sinTerm = Math.sin(omegaD * t);
    const displacement = decay * (A * cosTerm + B * sinTerm);
    const velocity =
      decay *
      ((-zeta * omega0 * A + omegaD * B) * cosTerm +
        (-zeta * omega0 * B - omegaD * A) * sinTerm);
    return { displacement, velocity };
  }

  if (Math.abs(zeta - 1) < 1e-4) {
    // Critically damped (zero bounce — effects springs)
    const decay = Math.exp(-omega0 * t);
    const A = x0;
    const B = v0 + omega0 * x0;
    const displacement = decay * (A + B * t);
    const velocity = decay * (B - omega0 * (A + B * t));
    return { displacement, velocity };
  }

  // Overdamped
  const sqrtTerm = Math.sqrt(zeta * zeta - 1);
  const r1 = -omega0 * (zeta - sqrtTerm);
  const r2 = -omega0 * (zeta + sqrtTerm);
  const c2 = (v0 - r1 * x0) / (r2 - r1);
  const c1 = x0 - c2;
  const e1 = Math.exp(r1 * t);
  const e2 = Math.exp(r2 * t);
  return {
    displacement: c1 * e1 + c2 * e2,
    velocity: c1 * r1 * e1 + c2 * r2 * e2
  };
}

/**
 * Zero-React-render imperative DOM spring driver (60/120fps).
 * Mutates DOM transforms directly in rAF using the analytical spring solver.
 */
export function animateSpring(options: {
  from: number;
  to: number;
  velocity?: number;
  spec?: SpringSpec;
  precision?: number;
  onUpdate: (value: number) => void;
  onComplete?: () => void;
}): () => void {
  const {
    from,
    to,
    velocity: initialVelocity = 0,
    spec = M3E_SPRINGS.defaultSpatial,
    precision = 0.5,
    onUpdate,
    onComplete
  } = options;

  const prefersReduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (prefersReduced || (Math.abs(from - to) < precision && Math.abs(initialVelocity) < precision)) {
    onUpdate(to);
    onComplete?.();
    return () => {};
  }

  let cancelled = false;
  let rafId = 0;
  const startTime = performance.now();
  const initialDisp = from - to;

  const tick = (now: number) => {
    if (cancelled) return;
    const elapsed = (now - startTime) / 1000;
    const { displacement, velocity } = solveSpringAnalytical(
      initialDisp,
      initialVelocity,
      spec,
      elapsed
    );

    if (
      (Math.abs(displacement) < precision && Math.abs(velocity) < precision * 10) ||
      elapsed > 1.8
    ) {
      onUpdate(to);
      onComplete?.();
      return;
    }

    onUpdate(to + displacement);
    rafId = requestAnimationFrame(tick);
  };

  rafId = requestAnimationFrame(tick);
  return () => {
    cancelled = true;
    cancelAnimationFrame(rafId);
  };
}

/**
 * Interruptible React hook with velocity retargeting using the analytical spring solver.
 */
export function useSpringValue(
  target: number,
  spec: SpringSpec = M3E_SPRINGS.defaultSpatial,
  precision = 0.001
): number {
  const [value, setValue] = useState(target);
  const stateRef = useRef({
    current: target,
    velocity: 0,
    target,
    startTime: 0,
    startDisp: 0,
    startVel: 0
  });

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      stateRef.current.current = target;
      stateRef.current.velocity = 0;
      stateRef.current.target = target;
      setValue(target);
      return;
    }

    const s = stateRef.current;
    s.startDisp = s.current - target;
    s.startVel = s.velocity;
    s.target = target;
    s.startTime = performance.now();

    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = (now - s.startTime) / 1000;
      const { displacement, velocity } = solveSpringAnalytical(
        s.startDisp,
        s.startVel,
        spec,
        elapsed
      );

      s.current = s.target + displacement;
      s.velocity = velocity;

      if (Math.abs(displacement) < precision && Math.abs(velocity) < precision * 10) {
        s.current = s.target;
        s.velocity = 0;
        setValue(s.target);
        return;
      }

      setValue(s.current);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, spec.stiffness, spec.dampingRatio, precision]);

  return value;
}
