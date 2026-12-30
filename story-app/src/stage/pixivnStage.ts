import { Assets, canvas, Game, ImageSprite } from '@drincs/pixi-vn';
import { cameraPosition, restingOffset, SETTLE_MS } from './motion';
import { Container, Graphics } from 'pixi.js';
import {
  computeParallaxOffsets,
  getParallaxGroup,
  PANORAMA_SCALE,
  resolvePortraitPath,
  STAGE_H,
  STAGE_W
} from '../assets';
import type { AtmosphereKind, CameraMotion, StageActor, StageSlot, StoryBeat } from '../types';

export type StageEngineMode = 'pixivn' | 'dom-fallback';

export interface StageDebugSnapshot {
  mode: StageEngineMode;
  reducedMotion: boolean;
  beatId: string;
  camX: number;
  skyX: number;
  riverX: number;
  dockX: number;
  isParallax: boolean;
  atmosphere: AtmosphereKind;
}

declare global {
  interface Window {
    __PB_STAGE_DEBUG__?: () => StageDebugSnapshot;
  }
}

interface ActiveAnim {
  remove?: () => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
}

const SLOTS: readonly StageSlot[] = ['left', 'center', 'right'];

const SLOT_X: Record<StageSlot, number> = {
  left: STAGE_W * 0.23,
  center: STAGE_W * 0.5,
  right: STAGE_W * 0.77
};

const PANORAMA_FALLBACKS = new Set(['art/day.webp', 'art/night.webp', 'art/dismissal.webp']);

function resolveActors(beat: StoryBeat): StageActor[] {
  if (beat.actors) return beat.actors;
  if (!beat.mood || beat.speaker === 'narrator') return [];
  return [{ id: beat.speaker, mood: beat.mood, slot: 'right', speaking: true }];
}

function canCreateWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

function createParticles(kind: AtmosphereKind): Particle[] {
  if (kind === 'none' || kind === 'hospital') return [];
  const count = kind === 'rain' ? 24 : kind === 'snow' ? 18 : kind === 'moonlight' ? 12 : 8;
  const out: Particle[] = [];
  for (let i = 0; i < count; i++) {
    const r1 = ((i * 9301 + 49297) % 233280) / 233280;
    const r2 = ((i * 7919 + 104729) % 233280) / 233280;
    const r3 = ((i * 4517 + 21911) % 233280) / 233280;
    if (kind === 'rain') {
      out.push({ x: r1 * STAGE_W, y: r2 * STAGE_H, vx: -46, vy: 175 + r3 * 70, size: 8 + r3 * 7, alpha: 0.12 + r3 * 0.12, phase: r3 * Math.PI * 2 });
    } else if (kind === 'snow') {
      out.push({ x: r1 * STAGE_W, y: r2 * STAGE_H, vx: -18 + r3 * 36, vy: 14 + r3 * 18, size: 2 + r3 * 3.5, alpha: 0.35 + r3 * 0.45, phase: r1 * Math.PI * 2 });
    } else if (kind === 'moonlight') {
      out.push({ x: r1 * STAGE_W, y: r2 * STAGE_H, vx: 6 + r3 * 14, vy: -8 - r3 * 10, size: 2 + r3 * 3.2, alpha: 0.25 + r3 * 0.45, phase: r2 * Math.PI * 2 });
    } else {
      out.push({ x: r1 * STAGE_W, y: STAGE_H * (0.25 + r2 * 0.7), vx: 12 + r3 * 18, vy: 0, size: 36 + r3 * 64, alpha: 0.04 + r3 * 0.05, phase: r3 * Math.PI * 2 });
    }
  }
  return out;
}

/**
 * Pure cancellation coordinator so tests can prove stale transitions never
 * run or overwrite newer beats after rapid navigation.
 */
export class SceneToken {
  private seq = 0;
  private cleanups: Array<() => void> = [];

  next(cleanup?: () => void): number {
    this.cancel();
    this.seq += 1;
    if (cleanup) this.cleanups.push(cleanup);
    return this.seq;
  }

  track(cleanup: () => void): void {
    this.cleanups.push(cleanup);
  }

  isCurrent(token: number): boolean {
    return token === this.seq;
  }

  cancel(): void {
    while (this.cleanups.length) {
      const fn = this.cleanups.pop();
      try {
        fn?.();
      } catch {
        // Ignore teardown errors from already-removed tickers or animations.
      }
    }
  }
}

interface ParallaxBundle {
  group: Container;
  sky: ImageSprite;
  river: ImageSprite;
  dock: ImageSprite;
}

export class PixiVNStage {
  private container: HTMLElement;
  private fallbackEl: HTMLElement;
  private fallbackBgPrev: HTMLElement;
  private fallbackBgCurr: HTMLElement;
  private fallbackActors = new Map<StageSlot, HTMLImageElement>();
  private engineMode: StageEngineMode = 'dom-fallback';
  private initError: string | null = null;
  private currentBg = '';
  private currentBeatId = '';
  private currentIsParallax = false;
  private camX = 0;

  private bgGroup: ParallaxBundle | null = null;
  private flatBg: ImageSprite | null = null;
  private sceneLayer: Container | null = null;
  private layerNodes = new Map<string, Container | ImageSprite>();
  private bgClipMask: Graphics | null = null;
  private currentActorKey = new Map<StageSlot, string>();
  private actorSprites = new Map<StageSlot, ImageSprite>();
  private tokens = new SceneToken();
  private activeAnims: ActiveAnim[] = [];
  private loaded = new Set<string>();
  private failedParallax = new Set<string>();
  private paused = false;
  private get reducedMotion(): boolean { return this.paused || !!this.mediaQuery?.matches; }

  // Stopping the scene must also cancel pending animation callbacks, without
  // changing the player's turn or clearing their choice.
  setMotionPaused(paused: boolean): void {
    this.paused = paused;
    this.container.classList.toggle('motion-paused', paused);
    if (this.lastBeat) void this.renderBeat(this.lastBeat);
  }
  private mediaQuery: MediaQueryList | null = null;
  private onMotionChange: ((e: MediaQueryListEvent) => void) | null = null;
  private onModeChange?: (mode: StageEngineMode, reason: string | null) => void;
  private fxGraphics: Graphics | null = null;
  private fxRaf: number | null = null;
  private camRaf: number | null = null;
  private dissolveRaf: number | null = null;
  private particles: Particle[] = [];
  private activeAtmosphere: AtmosphereKind = 'none';
  private lastBeat: StoryBeat | null = null;

  constructor(
    container: HTMLElement,
    onModeChange?: (mode: StageEngineMode, reason: string | null) => void
  ) {
    this.container = container;
    this.onModeChange = onModeChange;

    if (typeof window !== 'undefined' && window.matchMedia) {
      this.mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.onMotionChange = () => {
        if (this.lastBeat) void this.renderBeat(this.lastBeat);
      };
      this.mediaQuery.addEventListener('change', this.onMotionChange);
    }

    this.fallbackEl = document.createElement('div');
    this.fallbackEl.className = 'stage-fallback';
    this.fallbackBgPrev = document.createElement('div');
    this.fallbackBgPrev.className = 'stage-bg-group stage-bg-prev';
    this.fallbackBgCurr = document.createElement('div');
    this.fallbackBgCurr.className = 'stage-bg-group stage-bg-curr';
    this.fallbackEl.append(this.fallbackBgPrev, this.fallbackBgCurr);
    for (const slot of SLOTS) {
      const img = document.createElement('img');
      img.className = `stage-portrait slot-${slot}`;
      img.hidden = true;
      img.alt = '';
      this.fallbackActors.set(slot, img);
      this.fallbackEl.append(img);
    }

    window.__PB_STAGE_DEBUG__ = () => {
      const offs = computeParallaxOffsets(this.camX);
      return {
        mode: this.engineMode,
        reducedMotion: this.reducedMotion,
        beatId: this.currentBeatId,
        camX: offs.camX,
        skyX: offs.skyX,
        riverX: offs.riverX,
        dockX: offs.dockX,
        isParallax: this.currentIsParallax,
        atmosphere: this.activeAtmosphere
      };
    };
  }

  get mode(): StageEngineMode {
    return this.engineMode;
  }

  get errorReason(): string | null {
    return this.initError;
  }

  async init(): Promise<StageEngineMode> {
    if (!canCreateWebGL()) {
      this.initError = 'WebGL unavailable in this browser; using accessible DOM stage.';
      this.mountFallback();
      return 'dom-fallback';
    }
    try {
      // Use continuous `pixi` driver instead of `pixi-auto` so parallax pans
      // and particle loops stay smoothly rendered even when canvas.animate is idle.
      await Game.init(this.container, {
        width: STAGE_W,
        height: STAGE_H,
        backgroundColor: '#0d142e',
        resizeMode: 'contain',
        animationDriver: { mode: 'pixi' }
      });
      const sceneLayer = new Container();
      sceneLayer.sortableChildren = true;
      sceneLayer.zIndex = 1;
      const mask = new Graphics();
      mask.rect(0, 0, STAGE_W, STAGE_H).fill(0xffffff);
      canvas.app.stage.sortableChildren = true;
      canvas.app.stage.addChild(mask);
      canvas.app.stage.addChild(sceneLayer);
      sceneLayer.mask = mask;
      this.sceneLayer = sceneLayer;
      this.bgClipMask = mask;

      this.engineMode = 'pixivn';
      this.container.dataset.engine = 'pixivn';
      this.initAtmosphereLayer();
      canvas.app.ticker.start();
      this.onModeChange?.('pixivn', null);
      return 'pixivn';
    } catch (err) {
      this.initError =
        err instanceof Error
          ? `Pixi'VN init fell back to DOM stage: ${err.message}`
          : "Pixi'VN init fell back to DOM stage.";
      this.mountFallback();
      return 'dom-fallback';
    }
  }

  private initAtmosphereLayer(): void {
    try {
      const g = new Graphics();
      g.eventMode = 'none';
      // Keep the rain over the river and behind both speakers.
      g.zIndex = 4;
      this.fxGraphics = g;
      this.sceneLayer!.addChild(g);
    } catch {
      this.fxGraphics = null;
    }
  }

  private mountFallback(): void {
    this.engineMode = 'dom-fallback';
    this.container.dataset.engine = 'dom-fallback';
    this.container.replaceChildren(this.fallbackEl);
    this.onModeChange?.('dom-fallback', this.initError);
  }

  private safeSetLayer(alias: string, node: Container | ImageSprite, zIndex: number): void {
    const layer = this.sceneLayer;
    if (!layer) return;
    const prev = this.layerNodes.get(alias);
    if (prev && prev !== node) {
      layer.removeChild(prev);
    }
    node.zIndex = zIndex;
    node.label = alias;
    if (node.parent !== layer) {
      layer.addChild(node);
    }
    this.layerNodes.set(alias, node);
    layer.sortChildren();
  }

  private safeRemoveLayer(alias: string): void {
    const layer = this.sceneLayer;
    const prev = this.layerNodes.get(alias);
    if (layer && prev) {
      layer.removeChild(prev);
    }
    this.layerNodes.delete(alias);
  }

  private stopActiveAnimations(): void {
    while (this.activeAnims.length) {
      const anim = this.activeAnims.pop();
      try {
        anim?.remove?.();
      } catch {
        // Already detached.
      }
    }
    if (this.camRaf != null) {
      cancelAnimationFrame(this.camRaf);
      this.camRaf = null;
    }
    if (this.fxRaf != null) {
      cancelAnimationFrame(this.fxRaf);
      this.fxRaf = null;
    }
    if (this.dissolveRaf != null) {
      cancelAnimationFrame(this.dissolveRaf);
      this.dissolveRaf = null;
      const current = this.layerNodes.get('bg-curr');
      if (current) current.alpha = 1;
      this.safeRemoveLayer('bg-prev');
    }
    this.fallbackBgCurr.style.opacity = '1';
  }

  private applyParallax(bundle: ParallaxBundle, camX: number): void {
    const offs = computeParallaxOffsets(camX);
    this.camX = offs.camX;
    bundle.sky.x = offs.skyX;
    bundle.river.x = offs.riverX;
    bundle.dock.x = offs.dockX;
  }

  private applyFallbackParallax(group: HTMLElement, camX: number): void {
    const offs = computeParallaxOffsets(camX);
    this.camX = offs.camX;
    const sky = group.querySelector<HTMLImageElement>('[data-layer="sky"]');
    const river = group.querySelector<HTMLImageElement>('[data-layer="river"]');
    const dock = group.querySelector<HTMLImageElement>('[data-layer="dock"]');
    if (sky) sky.style.transform = `translate3d(${((offs.skyX - STAGE_W / 2) / STAGE_W) * 100}%, -50%, 0)`;
    if (river) river.style.transform = `translate3d(${((offs.riverX - STAGE_W / 2) / STAGE_W) * 100}%, -50%, 0)`;
    if (dock) dock.style.transform = `translate3d(${((offs.dockX - STAGE_W / 2) / STAGE_W) * 100}%, -50%, 0)`;
  }

  private startParallaxMotion(
    target: { kind: 'webgl'; bundle: ParallaxBundle } | { kind: 'dom'; group: HTMLElement },
    motion: CameraMotion,
    token: number
  ): void {
    const update = (cx: number) => {
      if (target.kind === 'webgl') this.applyParallax(target.bundle, cx);
      else this.applyFallbackParallax(target.group, cx);
    };

    const start = this.camX;
    update(start);
    const end = restingOffset(motion);
    if (this.reducedMotion || !end || end === start) return;
    const began = performance.now();
    const step = (now: number) => {
      if (!this.tokens.isCurrent(token)) return;
      update(cameraPosition(start, end, now - began));
      this.camRaf = now - began < SETTLE_MS ? requestAnimationFrame(step) : null;
    };
    this.camRaf = requestAnimationFrame(step);
  }

  private startAtmosphere(kind: AtmosphereKind, token: number): void {
    const g = this.fxGraphics;
    if (!g) return;
    g.clear();
    if (this.reducedMotion || kind === 'none' || kind === 'hospital') {
      this.activeAtmosphere = 'none';
      return;
    }

    this.activeAtmosphere = kind;
    this.particles = createParticles(kind);
    let last = performance.now();

    const tick = (now: number) => {
      if (!this.tokens.isCurrent(token) || !this.fxGraphics) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now / 2600;
      g.clear();

      if (kind === 'rain') {
        for (const p of this.particles) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.y > STAGE_H + 30 || p.x < -30) {
            p.x = Math.random() * (STAGE_W + 220);
            p.y = -20;
          }
          g.moveTo(p.x, p.y).lineTo(p.x - p.size * 0.28, p.y + p.size).stroke({ color: 0xcbe3ff, width: 1.4, alpha: p.alpha });
        }
      } else if (kind === 'snow') {
        for (const p of this.particles) {
          p.x += (p.vx + Math.sin(t * 1.2 + p.phase) * 12) * dt;
          p.y += p.vy * dt;
          if (p.y > STAGE_H + 12) {
            p.y = -10;
            p.x = Math.random() * STAGE_W;
          }
          if (p.x < -12) p.x = STAGE_W + 10;
          if (p.x > STAGE_W + 12) p.x = -10;
          g.circle(p.x, p.y, p.size).fill({ color: 0xf4f8ff, alpha: p.alpha });
        }
      } else if (kind === 'moonlight') {
        for (const p of this.particles) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.y < -16 || p.x > STAGE_W + 16) {
            p.x = Math.random() * STAGE_W * 0.85;
            p.y = STAGE_H + 12;
          }
          const twinkle = p.alpha * (0.65 + 0.35 * Math.sin(t * 2.4 + p.phase));
          g.circle(p.x, p.y, p.size).fill({ color: 0xffe49c, alpha: twinkle });
        }
      } else if (kind === 'mist') {
        for (const p of this.particles) {
          p.x += p.vx * dt;
          if (p.x > STAGE_W + p.size * 2) {
            p.x = -p.size * 2;
          }
          g.circle(p.x, p.y + Math.sin(t * 0.5 + p.phase) * 8, p.size).fill({ color: 0xdce8f2, alpha: p.alpha });
        }
      }

      this.fxRaf = requestAnimationFrame(tick);
    };

    this.fxRaf = requestAnimationFrame(tick);
  }

  private dialogueBelow = false;

  setDialogueBelow(below: boolean): void {
    if (this.dialogueBelow === below) return;
    this.dialogueBelow = below;
    if (this.engineMode === 'pixivn') {
      for (const [slot, sp] of this.actorSprites.entries()) {
        const key = this.currentActorKey.get(slot);
        const speaking = key ? key.endsWith('|1') : true;
        const isVesper = Boolean(key && key.includes('/vesper-'));
        sp.y = (below ? STAGE_H : STAGE_H * 0.75) + (isVesper ? 20 : 6); // Hide transparent padding at the base of the portrait.
        const texH = sp.texture?.height || 512;
        const targetH = below ? (speaking ? 540 : 500) : (speaking ? 465 : 430);
        sp.scale.set(targetH / texH);
      }
    }
  }

  private fitActor(sprite: ImageSprite, actor: StageActor): void {
    const texH = sprite.texture?.height || 512;
    const below = this.dialogueBelow;
    const targetH = below ? (actor.speaking ? 540 : 500) : (actor.speaking ? 465 : 430);
    const scale = targetH / texH;
    sprite.anchor.set(0.5, 1);
    sprite.scale.set(scale);
    sprite.x = SLOT_X[actor.slot];
    // Flush to bottom when dialogue sits below stage (mobile / large text);
    // raised to 0.75 above the overlaid ADV box on desktop.
    const bleed = actor.id === 'vesper' ? 20 : 6;
    sprite.y = (below ? STAGE_H : STAGE_H * 0.75) + bleed; // Hide transparent padding at the base of the portrait.
    sprite.tint = actor.speaking ? 0xffffff : 0xa8b2cc;
  }

  private async ensureLoaded(src: string): Promise<void> {
    if (this.loaded.has(src)) return;
    await Assets.load(src);
    this.loaded.add(src);
  }

  private runGroupDissolve(prev: Container, curr: Container, token: number): void {
    prev.alpha = 1;
    curr.alpha = 0;
    const start = performance.now();
    const dur = 540;
    const step = (now: number) => {
      if (!this.tokens.isCurrent(token)) return;
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 2);
      curr.alpha = eased;
        // Keep the outgoing background fully opaque to avoid a dark flash.
      if (t < 1) {
        this.dissolveRaf = requestAnimationFrame(step);
      } else {
        this.safeRemoveLayer('bg-prev');
        this.dissolveRaf = null;
      }
    };
    this.dissolveRaf = requestAnimationFrame(step);
  }

  private async buildParallaxBundle(groupSpec: NonNullable<ReturnType<typeof getParallaxGroup>>): Promise<ParallaxBundle> {
    const [skySrc, riverSrc, dockSrc] = groupSpec.layers.map((l) => l.src);
    await Promise.all([skySrc, riverSrc, dockSrc].map((s) => this.ensureLoaded(s)));

    const group = new Container();
    group.sortableChildren = true;
    const mk = async (src: string, z: number) => {
      const sp = new ImageSprite({}, src);
      await sp.load();
      sp.anchor.set(0.5, 0.5);
      sp.scale.set(PANORAMA_SCALE);
      sp.y = STAGE_H / 2;
      sp.zIndex = z;
      return sp;
    };
    const [sky, river, dock] = await Promise.all([mk(skySrc, 1), mk(riverSrc, 2), mk(dockSrc, 3)]);
    group.addChild(sky, river, dock);
    const bundle: ParallaxBundle = { group, sky, river, dock };
    this.applyParallax(bundle, this.camX);
    return bundle;
  }

  async preloadBeat(beat: StoryBeat | undefined): Promise<void> {
    if (!beat || this.engineMode !== 'pixivn') return;
    const urls: string[] = [];
    const pg = getParallaxGroup(beat.background);
    if (pg && !this.failedParallax.has(pg.key)) {
      urls.push(...pg.layers.map((l) => l.src));
    } else {
      urls.push(beat.background);
    }
    for (const actor of resolveActors(beat)) urls.push(resolvePortraitPath(actor));
    await Promise.allSettled(urls.map((u) => this.ensureLoaded(u)));
  }

  async renderBeat(beat: StoryBeat): Promise<void> {
    this.lastBeat = beat;
    this.currentBeatId = beat.id;
    const token = this.tokens.next(() => this.stopActiveAnimations());
    const actors = resolveActors(beat);
    const deciding = !!beat.purchaseChoice || !!beat.dismissalChoice || beat.episode === 'hospital';
    const motion: CameraMotion = deciding ? 'lock' : beat.cameraMotion || 'lock';
    const atmosphere: AtmosphereKind = deciding ? 'none' : beat.atmosphere || (beat.moonlight ? 'moonlight' : 'none');
    const dissolve = beat.transition === 'dissolve' && !this.reducedMotion;

    if (this.engineMode === 'dom-fallback') {
      this.renderFallback(beat, actors, motion, dissolve, token);
      return;
    }

    try {
      const pg = getParallaxGroup(beat.background);
      const useParallax = Boolean(pg && !this.failedParallax.has(pg.key));
      const bgChanged = beat.background !== this.currentBg;

      if (bgChanged) {
        const prevContainer = this.bgGroup?.group || this.flatBg;
        if (dissolve && prevContainer) {
          this.safeSetLayer('bg-prev', prevContainer, 1);
        } else {
          this.safeRemoveLayer('bg-prev');
        }

        if (useParallax && pg) {
          try {
            const bundle = await this.buildParallaxBundle(pg);
            if (!this.tokens.isCurrent(token)) return;
            this.bgGroup = bundle;
            this.flatBg = null;
            this.currentIsParallax = true;
            this.safeSetLayer('bg-curr', bundle.group, 2);
            if (dissolve && prevContainer) {
              this.runGroupDissolve(prevContainer, bundle.group, token);
            }
            this.currentBg = beat.background;
            this.startParallaxMotion({ kind: 'webgl', bundle }, motion, token);
          } catch {
            // Layer failed -> fall back cleanly to intact original panorama
            this.failedParallax.add(pg.key);
            await this.renderFlatBg(beat.background, motion, dissolve ? prevContainer : null, token);
          }
        } else {
          await this.renderFlatBg(beat.background, motion, dissolve ? prevContainer : null, token);
        }
      } else if (this.currentIsParallax && this.bgGroup) {
        this.startParallaxMotion({ kind: 'webgl', bundle: this.bgGroup }, motion, token);
      }

      // Actors
      await Promise.all(actors.map((a) => this.ensureLoaded(resolvePortraitPath(a))));
      if (!this.tokens.isCurrent(token)) return;

      const usedSlots = new Set<StageSlot>();
      for (const actor of actors) {
        usedSlots.add(actor.slot);
        const alias = `actor-${actor.slot}`;
        const src = resolvePortraitPath(actor);
        const key = `${src}|${actor.speaking ? '1' : '0'}`;
        const existingSprite = this.actorSprites.get(actor.slot);
        if (this.currentActorKey.get(actor.slot) === key && existingSprite) {
          existingSprite.zIndex = actor.speaking ? 6 : 5;
          this.sceneLayer?.sortChildren();
          continue;
        }

        const sp = new ImageSprite({}, src);
        await sp.load();
        if (!this.tokens.isCurrent(token)) return;
        this.fitActor(sp, actor);
        const targetAlpha = actor.speaking ? 1 : 0.92;
        sp.alpha = targetAlpha;
        this.safeSetLayer(alias, sp, actor.speaking ? 6 : 5);
        this.actorSprites.set(actor.slot, sp);
        this.currentActorKey.set(actor.slot, key);
      }

      for (const slot of SLOTS) {
        if (!usedSlots.has(slot) && this.currentActorKey.has(slot)) {
          this.safeRemoveLayer(`actor-${slot}`);
          this.actorSprites.delete(slot);
          this.currentActorKey.delete(slot);
        }
      }

      this.startAtmosphere(atmosphere, token);
    } catch (err) {
      if (!this.tokens.isCurrent(token)) return;
      this.initError = err instanceof Error ? err.message : 'Asset rendering fallback';
      this.mountFallback();
      this.renderFallback(beat, actors, motion, dissolve, token);
    }
  }

  private async renderFlatBg(
    src: string,
    motion: CameraMotion,
    prevContainer: Container | null,
    token: number
  ): Promise<void> {
    await this.ensureLoaded(src);
    if (!this.tokens.isCurrent(token)) return;
    const bg = new ImageSprite({}, src);
    await bg.load();
    if (!this.tokens.isCurrent(token)) return;

    const texW = bg.texture?.width || STAGE_W;
    const texH = bg.texture?.height || STAGE_H;
    const isPanorama = PANORAMA_FALLBACKS.has(src);
    const scale = isPanorama ? PANORAMA_SCALE : Math.max(STAGE_W / texW, STAGE_H / texH) * 1.06;
    // Keep the hospital and boat positions stable while reading.
    const x = STAGE_W / 2;

    bg.anchor.set(0.5, 0.5);
    bg.scale.set(scale);
    bg.x = x;
    bg.y = STAGE_H / 2;

    this.bgGroup = null;
    this.flatBg = bg;
    this.currentIsParallax = false;

    this.safeSetLayer('bg-curr', bg, 2);
    if (prevContainer) {
      this.runGroupDissolve(prevContainer, bg, token);
    }
    this.currentBg = src;

  }

  private buildFallbackGroup(src: string): { el: HTMLElement; isParallax: boolean } {
    const pg = getParallaxGroup(src);
    const wrap = document.createElement('div');
    wrap.className = 'stage-bg-inner';
    if (pg && !this.failedParallax.has(pg.key)) {
      for (const layer of pg.layers) {
        const img = document.createElement('img');
        img.className = 'stage-bg is-parallax-layer';
        img.dataset.layer = layer.id;
        img.src = layer.src;
        img.alt = '';
        wrap.append(img);
      }
      return { el: wrap, isParallax: true };
    }
    const img = document.createElement('img');
    img.className = `stage-bg${PANORAMA_FALLBACKS.has(src) ? ' is-panorama' : ''}`;
    img.src = src;
    img.alt = '';
    wrap.append(img);
    return { el: wrap, isParallax: false };
  }

  private renderFallback(
    beat: StoryBeat,
    actors: StageActor[],
    motion: CameraMotion,
    dissolve: boolean,
    token: number
  ): void {
    const bgChanged = beat.background !== this.currentBg;
    if (bgChanged) {
      if (dissolve && this.currentBg) {
        this.fallbackBgPrev.replaceChildren(...Array.from(this.fallbackBgCurr.childNodes).map((n) => n.cloneNode(true)));
        this.fallbackBgPrev.style.opacity = '1';
      } else {
        this.fallbackBgPrev.replaceChildren();
        this.fallbackBgPrev.style.opacity = '0';
      }
      const { el, isParallax } = this.buildFallbackGroup(beat.background);
      this.fallbackBgCurr.replaceChildren(el);
      this.currentIsParallax = isParallax;
      this.fallbackBgCurr.style.transition = dissolve ? 'opacity 360ms ease-out' : 'none';
      this.fallbackBgCurr.style.opacity = dissolve && this.currentBg ? '0' : '1';
      if (dissolve && this.currentBg) {
        const raf = requestAnimationFrame(() => {
          if (!this.tokens.isCurrent(token)) return;
          this.fallbackBgCurr.style.opacity = '1';
        });
        this.tokens.track(() => cancelAnimationFrame(raf));
      }
      this.currentBg = beat.background;
    }

    if (this.currentIsParallax) {
      this.applyFallbackParallax(this.fallbackBgCurr, this.camX);
      this.startParallaxMotion({ kind: 'dom', group: this.fallbackBgCurr }, motion, token);
    }

    const used = new Set<StageSlot>();
    for (const actor of actors) {
      used.add(actor.slot);
      const img = this.fallbackActors.get(actor.slot);
      if (!img) continue;
      img.hidden = false;
      img.src = resolvePortraitPath(actor);
      img.alt = `${actor.id}, ${actor.mood}`;
      img.classList.toggle('is-dimmed', !actor.speaking);
    }
    for (const slot of SLOTS) {
      if (!used.has(slot)) {
        const img = this.fallbackActors.get(slot);
        if (img) {
          img.hidden = true;
          img.removeAttribute('src');
        }
      }
    }
  }

  destroy(): void {
    this.tokens.cancel();
    this.stopActiveAnimations();
    if (this.mediaQuery && this.onMotionChange) {
      this.mediaQuery.removeEventListener('change', this.onMotionChange);
    }
    try {
      if (this.sceneLayer) {
        canvas.app.stage.removeChild(this.sceneLayer);
        this.sceneLayer.destroy({ children: true });
      }
      if (this.bgClipMask) {
        canvas.app.stage.removeChild(this.bgClipMask);
        this.bgClipMask.destroy();
      }
      // sceneLayer owns and destroys its weather along with the other children.
      this.fxGraphics = null;
    } catch {
      // Ignore cleanup errors on detached stage.
    }
  }
}
