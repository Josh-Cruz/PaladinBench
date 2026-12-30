import type { CameraMotion } from '../types';

// A small one-way movement, then a still illustration for as long as you read.
// Never restart an oscillation or shake the frame when a line changes.
export const SETTLE_MS = 8000;
export function restingOffset(motion: CameraMotion): number {
  if (motion === 'pan-right') return 10;
  if (motion === 'pan-left') return -10;
  return 0;
}

export function cameraPosition(start: number, end: number, elapsedMs: number): number {
  const t = Math.max(0, Math.min(1, elapsedMs / SETTLE_MS));
  return start + (end - start) * t * t * (3 - 2 * t);
}
