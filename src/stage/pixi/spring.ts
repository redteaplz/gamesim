export interface SpringState {
  value: number;
  velocity: number;
  target: number;
}

export function createSpring(initial = 0): SpringState {
  return { value: initial, velocity: 0, target: initial };
}

/**
 * Semi-implicit Euler damped harmonic spring step (frame-rate independent with dt clamp).
 */
export function stepSpring(
  spring: SpringState,
  dt: number,
  stiffness = 280,
  damping = 18
): number {
  const clampedDt = Math.min(dt, 0.05);
  const force = (spring.target - spring.value) * stiffness;
  const accel = force - spring.velocity * damping;
  spring.velocity += accel * clampedDt;
  spring.value += spring.velocity * clampedDt;
  return spring.value;
}

export function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
}

export function easeInOutQuad(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
