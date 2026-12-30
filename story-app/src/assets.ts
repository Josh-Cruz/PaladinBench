import type { StageActor } from './types';

export const STAGE_W = 1280;
export const STAGE_H = 720;
export const PANORAMA_SRC_W = 2172;
export const PANORAMA_SRC_H = 724;
export const PANORAMA_SCALE = STAGE_H / PANORAMA_SRC_H;
export const MAX_CAM_X = 205;

export interface ParallaxLayerSpec {
  id: 'sky' | 'river' | 'dock';
  src: string;
  speed: number;
}

export interface ParallaxGroupSpec {
  key: 'day' | 'night';
  fallback: string;
  layers: readonly ParallaxLayerSpec[];
}

export const PARALLAX_GROUPS: Record<'day' | 'night', ParallaxGroupSpec> = {
  day: {
    key: 'day',
    fallback: 'art/day.webp',
    layers: [
      { id: 'sky', src: 'art/parallax/day-sky.webp', speed: 0.3 },
      { id: 'river', src: 'art/parallax/day-river.webp', speed: 0.7 },
      { id: 'dock', src: 'art/parallax/day-dock.webp', speed: 1.0 }
    ]
  },
  night: {
    key: 'night',
    fallback: 'art/night.webp',
    layers: [
      { id: 'sky', src: 'art/parallax/night-sky.webp', speed: 0.3 },
      { id: 'river', src: 'art/parallax/night-river.webp', speed: 0.7 },
      { id: 'dock', src: 'art/parallax/night-dock.webp', speed: 1.0 }
    ]
  }
};

export function getParallaxGroup(background: string): ParallaxGroupSpec | null {
  if (background === 'art/day.webp') return PARALLAX_GROUPS.day;
  if (background === 'art/night.webp') return PARALLAX_GROUPS.night;
  return null;
}

/**
 * Single source of truth for portrait asset paths across WebGL, DOM fallback,
 * asset preloading, tests, and shot-list export.
 *
 * - Mara stays on the left looking right (original file).
 * - Rowan and Vesper in the right slot use their pre-mirrored `-left.webp`
 *   sprites so they face Mara naturally without double-flipping clasps/armor.
 * - Solo center shots keep the original files.
 */
export function resolvePortraitPath(actor: Pick<StageActor, 'id' | 'mood' | 'slot'>): string {
  if (actor.id !== 'mara' && actor.slot === 'right') {
    return `art/portraits/${actor.id}-${actor.mood}-left.webp`;
  }
  return `art/portraits/${actor.id}-${actor.mood}.webp`;
}

export function clampCameraX(x: number): number {
  if (!Number.isFinite(x)) return 0;
  return Math.max(-MAX_CAM_X, Math.min(MAX_CAM_X, x));
}

/**
 * Given a signed camera displacement in [-205, +205], returns horizontal
 * center positions for sky (0.30x), river (0.70x), and dock (1.00x).
 */
export function computeParallaxOffsets(camX: number): {
  camX: number;
  skyX: number;
  riverX: number;
  dockX: number;
} {
  const c = clampCameraX(camX);
  const center = STAGE_W / 2;
  return {
    camX: c,
    skyX: center - c * 0.3,
    riverX: center - c * 0.7,
    dockX: center - c * 1.0
  };
}
