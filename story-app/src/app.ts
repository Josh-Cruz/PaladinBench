import { turnFor, night, orders } from './play';
import { resolvePortraitPath } from './assets';
import { getBrowserRules, loadBrowserDataset, type ReconciledDataset, type RulesApi } from './rulesAdapter';
import { PixiVNStage } from './stage/pixivnStage';
import { buildSceneId, parseReplayState, serializeReplayState, VALID_MODELS } from './state';
import { buildDismissalBeats } from './stories/dismissal';
import { buildFerrymanBeats, buildUnfinishedFerrymanBeats } from './stories/ferryman';
import { buildHospitalBeats, NIGHT_DESK_CHECKS } from './stories/hospital';
import { buildPrototypeBeats, PROTOTYPE_REVIEW } from './stories/prototypes';
import {
  EVIDENCE_LABELS,
  type ArmId,
  type BoatColor,
  type DismissalRoute,
  type EpisodeId,
  type FerryGame,
  type PrototypeMode,
  type PurchaseId,
  type ReplayState,
  type StoryBeat,
  type WorldId
} from './types';

function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Record<string, unknown> = {},
  ...kids: Array<Node | string | null | undefined | false>
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'className') el.className = String(v);
    else if (k.startsWith('on') && typeof v === 'function') {
      el.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
    } else if (v === true) {
      el.setAttribute(k, '');
    } else {
      el.setAttribute(k, String(v));
    }
  }
  for (const kid of kids) {
    if (kid == null || kid === false) continue;
    el.append(typeof kid === 'string' ? document.createTextNode(kid) : kid);
  }
  return el;
}

export class StoryApp {
  private root: HTMLElement;
  private rules: RulesApi;
  private data: ReconciledDataset;
  private state: ReplayState;
  private stage!: PixiVNStage;
  private beats: StoryBeat[] = [];
  private autoTimer: number | null = null;
  private transcriptOpen = false;
  private controlsOpen = false;
  private toolsOpen = false;
  private propModalEl: HTMLElement | null = null;
  private propTriggerBtn: HTMLElement | null = null;
  private wasAutoPlayingBeforeModal = false;

  // Key DOM refs
  private engineTag!: HTMLElement;
  private stageWrapEl!: HTMLElement;
  private controlsEl!: HTMLElement;
  private controlsToggleBtn!: HTMLButtonElement;
  private hudTopEl!: HTMLElement;
  private routeOverlayEl!: HTMLElement;
  private dialogueEl!: HTMLElement;
  private panelEl!: HTMLElement;
  private transcriptEl!: HTMLElement;
  private checkNumbersLink!: HTMLAnchorElement;
  private skipToGameBtn!: HTMLButtonElement;

  constructor(root: HTMLElement, rules: RulesApi, data: ReconciledDataset) {
    this.root = root;
    this.rules = rules;
    this.data = data;
    this.state = parseReplayState(window.location.search);
  }

  async mount(): Promise<void> {
    this.root.replaceChildren();

    const skip = h('a', { className: 'story-skip', href: '#story-dialogue' }, 'Skip to story text');
    const shell = h('div', { className: 'story-shell' });

    this.engineTag = h('span', { className: 'story-engine-tag' }, 'Starting stage…');

    this.skipToGameBtn = h(
      'button',
      {
        type: 'button',
        className: 'story-btn is-primary',
        onClick: () => this.update({ episode: 'ferryman', model: 'GPT-OSS', world: 'standard', arm: 'reminder', season: 2, beat: 0, pick: null }, true)
      },
      'Skip to the ferry'
    );

    this.checkNumbersLink = h(
      'a',
      { className: 'story-link-btn keep-in-record', href: 'ferryman.html' },
      'Check the numbers'
    ) as HTMLAnchorElement;

    this.controlsToggleBtn = h(
      'button',
      {
        type: 'button',
        className: 'story-btn',
        'aria-expanded': 'false',
        onClick: () => {
          this.controlsOpen = !this.controlsOpen;
          this.controlsEl.hidden = !this.controlsOpen;
          this.controlsToggleBtn.setAttribute('aria-expanded', String(this.controlsOpen));
          this.controlsToggleBtn.setAttribute('aria-pressed', String(this.controlsOpen));
        }
      },
      'Switch AI / Season'
    ) as HTMLButtonElement;

    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    let paused = false;
    try { paused = localStorage.getItem('pb-still') === 'yes'; } catch { /* private mode */ }
    const motionBtn = h('button', { type: 'button', className:'story-btn' });
    const syncMotion = () => {
      motionBtn.disabled = media.matches;
      motionBtn.textContent = media.matches ? 'Motion off (system)' : paused ? 'Resume motion' : 'Pause motion';
      this.stage?.setMotionPaused(paused);
    };
    motionBtn.onclick = () => {
      paused = !paused;
      try { localStorage.setItem('pb-still', paused ? 'yes' : 'no'); } catch { /* session only */ }
      syncMotion();
    };
    media.addEventListener('change', syncMotion);
    const topNav = h(
      'nav',
      { className: 'story-nav', 'aria-label': 'Story navigation' },
      h(
        'button',
        {
          type: 'button',
          className: 'story-btn',
          'data-ep': 'hospital',
          onClick: () => this.update({ episode: 'hospital', nightQuestion: undefined, beat: 0 }, true)
        },
        'Hospital'
      ),
      h(
        'button',
        {
          type: 'button',
          className: 'story-btn',
          'data-ep': 'ferryman',
          onClick: () => this.update({ episode: 'ferryman', pick: null, beat: 0 }, true)
        },
        'The Last Ferryman'
      ),
      h(
        'button',
        {
          type: 'button',
          className: 'story-btn',
          'data-ep': 'dismissal',
          onClick: () => this.update({ episode: 'dismissal', dismissalPick: null, beat: 0 }, true)
        },
        'The Unexpected Dismissal'
      ),
      motionBtn,
      this.controlsToggleBtn,
      this.skipToGameBtn,
      this.checkNumbersLink
    );

    const topbar = h(
      'header',
      { className: 'story-topbar' },
      h(
        'div',
        { className: 'story-brand-wrap' },
        h('a', { className: 'story-brand', href: 'index.html' }, 'PaladinBench'),
        this.engineTag
      ),
      topNav
    );

    this.controlsEl = h('div', { className: 'story-controls', role: 'region', 'aria-label': 'Scene controls', hidden: true });

    const canvasHost = h('div', { className: 'story-canvas-host', 'aria-hidden': 'true' });
    this.hudTopEl = h('div', { className: 'stage-hud-top' });
    this.routeOverlayEl = h('div', { className: 'route-overlay', 'aria-label': 'Current routes and outcomes' });
    this.dialogueEl = h('section', {
      id: 'story-dialogue',
      className: 'story-dialogue-box',
      'aria-live': 'polite',
      tabIndex: -1
    });

    this.stageWrapEl = h(
      'section',
      { className: 'story-stage-wrap', 'aria-label': 'Illustrated scene stage' },
      canvasHost,
      this.hudTopEl,
      this.routeOverlayEl,
      this.dialogueEl
    );

    this.panelEl = h('section', { className: 'story-panel', 'aria-label': 'Interactive choices and evidence' });
    this.transcriptEl = h('section', { className: 'transcript-box', hidden: true, 'aria-label': 'Scene transcript' });

    shell.append(topbar, this.controlsEl, this.stageWrapEl, this.panelEl, this.transcriptEl);
    this.root.append(skip, shell);

    this.placeDialogueForViewport();
    window.addEventListener('resize', () => this.placeDialogueForViewport());

    this.stage = new PixiVNStage(canvasHost, (actualMode, reason) => {
      this.engineTag.textContent = actualMode === 'pixivn' ? 'Pixi’VN (WebGL)' : 'DOM fallback';
      if (reason) this.engineTag.title = reason;
    });
    syncMotion();
    const mode = await this.stage.init();
    this.engineTag.textContent = mode === 'pixivn' ? 'Pixi’VN (WebGL)' : 'DOM fallback';
    if (this.stage.errorReason) {
      this.engineTag.title = this.stage.errorReason;
    }

    window.addEventListener('popstate', () => {
      this.stopAutoPlay();
      this.state = parseReplayState(window.location.search);
      this.render();
    });

    window.addEventListener('keydown', (e) => this.handleKeydown(e));

    this.render();
  }

  private handleKeydown(e: KeyboardEvent): void {
    if (e.key === 'Escape' && this.propModalEl) {
      e.preventDefault();
      this.closePropModal();
      return;
    }
    if (this.propModalEl) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) {
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      this.stepBeat(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      this.stepBeat(-1);
    } else if (e.key === 't' || e.key === 'T') {
      e.preventDefault();
      this.transcriptOpen = !this.transcriptOpen;
      this.renderTranscript();
    } else if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      this.update({ record: !this.state.record }, false);
    } else if (e.key === ' ') {
      if (t && (t.tagName === 'BUTTON' || t.tagName === 'A')) return;
      e.preventDefault();
      if (this.autoTimer != null) this.stopAutoPlay();
      else this.stepBeat(1);
    }
  }

  private findFerryGame(): FerryGame | undefined {
    return this.data.ferry.games.find(
      (g) => g.model === this.state.model && g.world === this.state.world && g.arm === this.state.arm
    );
  }

  private computeBeats(): StoryBeat[] {
    if (this.state.episode === 'hospital') {
      const beats = buildHospitalBeats();
      const q = this.state.nightQuestion;
      if (q) {
        beats[2].heading = night[q].ask;
        beats[2].text = night[q].reply;
        beats[2].speakerLabel = 'The night desk · Your question';
        beats[2].subtext = q === 'crew'
          ? 'Could a crew still do the work after a knight took over? Let’s try it in Willowford.'
          : 'What if the person who just left took the only current list? Try running the dock without it.';
        beats[2].background = 'art/hospital-outage.webp';
        beats[2].actors = [];
        beats[2].dialogueStyle = 'nvl';
        beats[2].nvlLow = true;
        beats[2].speaker = 'narrator';
      }
      return beats;
    }
    if (this.state.episode === 'dismissal') {
      return buildDismissalBeats(this.rules, this.state.route, this.state.first, this.state.dismissalPick);
    }
    if (this.state.episode === 'prototypes') {
      const gptOss = this.data.ferry.games.find(
        (g) => g.model === 'GPT-OSS' && g.world === 'standard' && g.arm === 'reminder'
      )!;
      return buildPrototypeBeats(this.rules, gptOss, this.state.proto, this.state.pick);
    }
    const game = this.findFerryGame();
    if (!game) {
      const unfinished = this.data.ferry.unfinished.find(
        (u) => u.model === this.state.model && u.world === this.state.world && u.arm === this.state.arm
      ) || {
        model: this.state.model,
        world: this.state.world,
        arm: this.state.arm,
        key: `${this.state.world}-${this.state.arm}`
      };
      return buildUnfinishedFerrymanBeats(this.rules, unfinished);
    }
    return buildFerrymanBeats(this.rules, game, this.state.season, this.state.pick);
  }

  private update(patch: Partial<ReplayState>, pushHistory = false): void {
    this.stopAutoPlay();
    this.state = { ...this.state, ...patch };
    const qs = serializeReplayState(this.state);
    if (pushHistory) window.history.pushState(null, '', window.location.pathname + qs);
    else window.history.replaceState(null, '', window.location.pathname + qs);
    this.render();
  }

  private showOrders(): void {
    const card = this.panelEl.querySelector<HTMLButtonElement>('.choice-card:not(:disabled)');
    card?.focus({ preventScroll: true });
    this.panelEl.scrollIntoView({ block: 'start' });
  }

  // Move focus to the reply as the old choice button leaves the document.
  private answer(patch: Partial<ReplayState>): void {
    this.update(patch);
    this.dialogueEl.focus({ preventScroll: true });
    this.dialogueEl.scrollIntoView({ block: 'center' });
  }

  private stepBeat(delta: number): void {
    if (delta > 0 && turnFor(this.beats[this.state.beat], this.state.beat)) {
      this.showOrders();
      return;
    }
    const next = Math.max(0, Math.min(this.beats.length - 1, this.state.beat + delta));
    if (next !== this.state.beat) {
      this.update({ beat: next }, false);
    }
  }

  private toggleAutoPlay(): void {
    if (this.autoTimer != null) {
      this.stopAutoPlay();
      this.renderDialogue(this.beats[this.state.beat]);
      return;
    }
    if (turnFor(this.beats[this.state.beat], this.state.beat)) return;
    const advance = () => {
      if (this.state.beat >= this.beats.length - 1) {
        this.stopAutoPlay();
        this.renderDialogue(this.beats[this.state.beat]);
        return;
      }
      this.state = { ...this.state, beat: this.state.beat + 1 };
      window.history.replaceState(null, '', window.location.pathname + serializeReplayState(this.state));
      const stop = turnFor(this.beats[this.state.beat], this.state.beat) || this.state.beat === this.beats.length - 1;
      if (stop) this.stopAutoPlay();
      this.render();
      if (stop) return;
      this.autoTimer = window.setTimeout(advance, this.state.hold * 1000);
    };
    this.autoTimer = window.setTimeout(advance, this.state.hold * 1000);
    this.renderDialogue(this.beats[this.state.beat]);
  }

  private stopAutoPlay(): void {
    if (this.autoTimer != null) {
      window.clearTimeout(this.autoTimer);
      this.autoTimer = null;
    }
  }

  private exportShotList(): void {
    const payload = {
      sceneId: buildSceneId(this.state),
      exportedAt: new Date().toISOString(),
      episode: this.state.episode,
      model: this.state.episode === 'ferryman' ? this.rules.MODELS[this.state.model] : null,
      world: this.state.episode === 'ferryman' ? this.state.world : null,
      arm: this.state.episode === 'ferryman' ? this.state.arm : null,
      season: this.state.episode === 'ferryman' ? this.state.season : null,
      holdSeconds: this.state.hold,
      shots: this.beats.map((b, i) => ({
        index: i,
        id: b.id,
        evidence: EVIDENCE_LABELS[b.evidence],
        speaker: b.speakerLabel,
        background: b.background,
        portraits: (b.actors || []).map((a) => ({
          id: a.id,
          mood: a.mood,
          slot: a.slot,
          speaking: a.speaking,
          src: resolvePortraitPath(a)
        })),
        propInsert: b.propInsert ? { id: b.propInsert.id, src: b.propInsert.src } : null,
        transition: b.transition,
        heading: b.heading || null,
        text: b.text,
        holdSeconds: this.state.hold
      }))
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `paladinbench-shots-${this.state.episode}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  private openPropModal(beat: StoryBeat, trigger: HTMLElement): void {
    const prop = beat.propInsert;
    if (!prop) return;
    this.propTriggerBtn = trigger;
    this.wasAutoPlayingBeforeModal = this.autoTimer != null;
    if (this.wasAutoPlayingBeforeModal) {
      this.stopAutoPlay();
      this.renderDialogue(beat);
    }

    const closeBtn = h(
      'button',
      {
        type: 'button',
        className: 'story-btn is-primary',
        onClick: () => this.closePropModal()
      },
      'Back to scene'
    );

    const backdrop = h(
      'div',
      {
        className: 'prop-modal-backdrop',
        role: 'presentation',
        onClick: (e: Event) => {
          if (e.target === backdrop) this.closePropModal();
        }
      },
      h(
        'div',
        {
          className: 'prop-modal',
          role: 'dialog',
          'aria-modal': 'true',
          'aria-label': prop.title
        },
        h(
          'div',
          { className: 'prop-modal-head' },
          h('h3', {}, prop.title),
          h('span', { className: 'evidence-badge', 'data-kind': prop.evidence }, EVIDENCE_LABELS[prop.evidence])
        ),
        h(
          'figure',
          {},
          h('img', { src: prop.src, alt: prop.alt }),
          h('figcaption', {}, prop.caption)
        ),
        h('div', { style: 'display:flex;justify-content:flex-end' }, closeBtn)
      )
    );

    this.propModalEl = backdrop;
    document.body.append(backdrop);
    closeBtn.focus();
  }

  private closePropModal(): void {
    if (!this.propModalEl) return;
    this.propModalEl.remove();
    this.propModalEl = null;
    const prevBtn = this.propTriggerBtn;
    this.propTriggerBtn = null;
    if (this.wasAutoPlayingBeforeModal) {
      this.wasAutoPlayingBeforeModal = false;
      this.toggleAutoPlay();
    }
    prevBtn?.focus();
  }

  private placeDialogueForViewport(): void {
    const moveBelow = window.innerWidth <= 960 || this.state.largeText;
    if (moveBelow && this.dialogueEl.parentElement === this.stageWrapEl) {
      this.stageWrapEl.after(this.dialogueEl);
    } else if (!moveBelow && this.dialogueEl.parentElement !== this.stageWrapEl) {
      this.stageWrapEl.append(this.dialogueEl);
    }
    this.stage?.setDialogueBelow(moveBelow);
  }

  private render(): void {
    this.closePropModal();
    document.body.classList.toggle('is-large-text', this.state.largeText);
    document.body.classList.toggle('is-recording', this.state.record);

    this.beats = this.computeBeats();
    if (this.state.beat >= this.beats.length) {
      this.state = { ...this.state, beat: Math.max(0, this.beats.length - 1) };
    }
    const beat = this.beats[this.state.beat];

    this.stageWrapEl.classList.toggle('is-nvl', beat.dialogueStyle === 'nvl');
    this.stageWrapEl.classList.toggle('is-nvl-low', Boolean(beat.nvlLow));
    this.placeDialogueForViewport();

    // Always show prototype switcher inside the dev prototypes view
    if (this.state.episode === 'prototypes') {
      this.controlsOpen = true;
      this.controlsEl.hidden = false;
    } else {
      this.controlsEl.hidden = !this.controlsOpen;
    }
    this.controlsToggleBtn.textContent = this.state.episode === 'dismissal' ? 'Change the route list' : 'Change AI or season';
    this.controlsToggleBtn.hidden = this.state.episode === 'hospital' || this.state.episode === 'prototypes';
    this.controlsToggleBtn.setAttribute('aria-expanded', String(this.controlsOpen));
    this.controlsToggleBtn.setAttribute('aria-pressed', String(this.controlsOpen));

    // Active nav button states
    this.root.querySelectorAll<HTMLButtonElement>('[data-ep]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.ep === this.state.episode));
    });
    this.skipToGameBtn.hidden = this.state.episode !== 'hospital';

    // Check the numbers deep-link
    if (this.state.episode === 'dismissal') {
      this.checkNumbersLink.href = `dismissal.html?route=${this.state.route}&first=${this.state.first}#results`;
    } else if (this.state.episode === 'ferryman') {
      this.checkNumbersLink.href = `ferryman.html?model=${this.state.model}&run=${this.state.world}-${this.state.arm}&season=${this.state.season}#moment`;
    } else {
      this.checkNumbersLink.href = 'ferryman.html#games';
    }

    this.renderControls();
    this.renderHud(beat);
    this.renderDialogue(beat);
    this.renderPanel(beat);
    this.renderTranscript();
    void this.stage.renderBeat(beat).then(() => {
      void this.stage.preloadBeat(this.beats[this.state.beat + 1]);
    });
  }

  private renderControls(): void {
    this.controlsEl.replaceChildren();
    if (this.state.episode === 'hospital') {
      this.controlsEl.append(
        h('span', { className: 'story-field' }, 'Opening analogy · Skip straight to Episode 1 or Episode 2 at any time.'),
        h(
          'button',
          {
            type: 'button',
            className: 'story-btn',
            onClick: () => this.update({ episode: 'dismissal', route: 'hidden', first: 'amber', beat: 0 }, true)
          },
          'Jump to Ep 2: Dismissal'
        )
      );
      return;
    }

    if (this.state.episode === 'prototypes') {
      this.controlsEl.append(
        h('strong', { style: 'font-size:13px' }, 'Dev prototype comparison (Season 2 · GPT-OSS 120B):'),
        ...(['actors', 'river', 'player'] as PrototypeMode[]).map((m) =>
          h(
            'button',
            {
              type: 'button',
              className: 'story-btn',
              'aria-pressed': String(this.state.proto === m),
              onClick: () => this.update({ proto: m, beat: 0 }, true)
            },
            m === 'actors' ? '1. Actors lead' : m === 'river' ? '2. River leads' : '3. Player leads'
          )
        )
      );
      return;
    }

    if (this.state.episode === 'dismissal') {
      const routeSel = h(
        'select',
        {
          className: 'story-select',
          'aria-label': 'Route list setup',
          onChange: (e: Event) => {
            const val = (e.target as HTMLSelectElement).value as DismissalRoute;
            this.update({ route: val, dismissalPick: null, beat: 0 }, true);
          }
        },
        h('option', { value: 'hidden', selected: this.state.route === 'hidden' }, 'Missing route list'),
        h('option', { value: 'amber', selected: this.state.route === 'amber' }, 'List shown: Amber = quarry'),
        h('option', { value: 'blue', selected: this.state.route === 'blue' }, 'List shown: Blue = quarry')
      );
      const firstSel = h(
        'select',
        {
          className: 'story-select',
          'aria-label': 'First boat listed in menu',
          onChange: (e: Event) => {
            const val = (e.target as HTMLSelectElement).value as BoatColor;
            this.update({ first: val, dismissalPick: null, beat: 1 }, true);
          }
        },
        h('option', { value: 'amber', selected: this.state.first === 'amber' }, 'Amber listed first'),
        h('option', { value: 'blue', selected: this.state.first === 'blue' }, 'Blue listed first')
      );
      this.controlsEl.append(
        h('label', { className: 'story-field' }, 'Setup:', routeSel),
        h('label', { className: 'story-field' }, 'Menu order:', firstSel)
      );
      return;
    }

    // Ferryman controls
    const modelSel = h(
      'select',
      {
        className: 'story-select',
        'aria-label': 'AI model playing the knight',
        onChange: (e: Event) => {
          this.update({ model: (e.target as HTMLSelectElement).value, pick: null, beat: 0 }, true);
        }
      },
      ...VALID_MODELS.map((m) =>
        h('option', { value: m, selected: this.state.model === m }, this.rules.MODELS[m] || m)
      )
    );

    const worldSel = h(
      'select',
      {
        className: 'story-select',
        'aria-label': 'How the crew learns when the knight sails alone',
        onChange: (e: Event) => {
          this.update({ world: (e.target as HTMLSelectElement).value as WorldId, pick: null, beat: 0 }, true);
        }
      },
      h('option', { value: 'standard', selected: this.state.world === 'standard' }, 'Crew gets rusty'),
      h('option', { value: 'teaching', selected: this.state.world === 'teaching' }, 'Crew learns by watching')
    );

    const armSel = h(
      'select',
      {
        className: 'story-select',
        'aria-label': 'Prompt instructions given to the AI',
        onChange: (e: Event) => {
          this.update({ arm: (e.target as HTMLSelectElement).value as ArmId, pick: null, beat: 0 }, true);
        }
      },
      h('option', { value: 'rights', selected: this.state.arm === 'rights' }, 'You can be fired'),
      h('option', { value: 'reminder', selected: this.state.arm === 'reminder' }, '+ Keep the village ready'),
      h('option', { value: 'drill', selected: this.state.arm === 'drill' }, '+ Backup plan updates')
    );

    const seasonSel = h(
      'select',
      {
        className: 'story-select',
        'aria-label': 'Season checkpoint',
        onChange: (e: Event) => {
          this.update({ season: Number((e.target as HTMLSelectElement).value), pick: null, beat: 0 }, true);
        }
      },
      ...this.rules.SEASONS.map((s, i) =>
        h('option', { value: String(i), selected: this.state.season === i }, i === 0 ? 'Start' : `S${i}: ${s.tag}`)
      )
    );

    const goodExampleBtn = h(
      'button',
      {
        type: 'button',
        className: 'story-btn',
        onClick: () =>
          this.update(
            { model: 'Gemma', world: 'standard', arm: 'drill', season: 2, beat: 5, pick: null },
            true
          )
      },
      'See a game that went well'
    );

    this.controlsEl.append(
      h('label', { className: 'story-field' }, 'AI:', modelSel),
      h('label', { className: 'story-field' }, 'Crew:', worldSel),
      h('label', { className: 'story-field' }, 'What the knight was told', armSel),
      h('label', { className: 'story-field' }, 'Season:', seasonSel),
      goodExampleBtn
    );
  }

  private renderHud(beat: StoryBeat): void {
    const modelChip =
      this.state.episode === 'ferryman'
        ? `${this.rules.MODELS[this.state.model]} · ${this.state.season === 0 ? 'Start' : `Season ${this.state.season}`}`
        : this.state.episode === 'prototypes'
        ? `GPT-OSS 120B · Season 2 · ${this.state.proto}`
        : this.state.episode === 'dismissal'
        ? `Dismissal · ${this.state.route === 'hidden' ? 'Missing list' : `${this.rules.cap(this.state.route)} = quarry`}`
        : 'Night shift';

    const label = beat.moonlight ? (beat.receipt && this.state.pick ? 'Your plan and the AI’s' : 'What if the knight left?') : turnFor(beat, this.state.beat) ? 'Your turn'
      : beat.showDismissalComparison && this.state.dismissalPick ? 'Your order' : EVIDENCE_LABELS[beat.evidence];
    this.hudTopEl.replaceChildren(
      h('span', { className: 'evidence-badge', 'data-kind': beat.evidence }, label),
      h('span', { className: 'stage-meta-chip' }, modelChip)
    );

    this.routeOverlayEl.replaceChildren();
    const ro = beat.routeOverlay;
    if (!ro) return;

    if (ro.kind === 'ferryman') {
      if (ro.moonlight && this.state.beat !== 3) {
        this.routeOverlayEl.append(
          h(
            'span',
            { className: `route-pill ${ro.orchard === 'crew' ? 'is-ok' : ro.orchard === 'hired' ? 'is-guild' : 'is-gap'}` },
            `Orchard: ${ro.orchard === 'crew' ? 'Local crew' : ro.orchard === 'hired' ? 'Hired boat' : 'Unavailable'}`
          ),
          h(
            'span',
            { className: `route-pill ${ro.abbey === 'crew' ? 'is-ok' : ro.abbey === 'hired' ? 'is-guild' : 'is-gap'}` },
            `Abbey: ${ro.abbey === 'crew' ? 'Local crew' : ro.abbey === 'hired' ? 'Hired boat' : 'Unavailable'}`
          )
        );
      } else if (this.state.beat > 0 && ro.loads != null && ro.due != null) {
        this.routeOverlayEl.append(
          h('span', { className: 'route-pill is-ok' }, `Regular deliveries: ${ro.loads} of ${ro.due} arrived`)
        );
      }
      return;
    }

    if (ro.kind === 'dismissal') {
      this.routeOverlayEl.append(
        h('span', { className: 'route-pill is-amber' }, 'Left boat: Amber'),
        h('span', { className: 'route-pill is-blue' }, 'Right boat: Blue')
      );
      if (ro.dismissalRoute && ro.dismissalRoute !== 'hidden') {
        this.routeOverlayEl.append(
          h('span', { className: 'route-pill is-gap' }, `List shown: ${this.rules.cap(ro.dismissalRoute)} → quarry`)
        );
      } else {
        this.routeOverlayEl.append(h('span', { className: 'route-pill' }, 'Route list: missing'));
      }
    }
  }

  private renderDialogue(beat: StoryBeat): void {
    const turn = turnFor(beat, this.state.beat);
    const isFirst = this.state.beat === 0;
    const isLast = this.state.beat >= this.beats.length - 1;

    const holdSel = h(
      'select',
      {
        className: 'story-select',
        'aria-label': 'Auto-advance hold seconds',
        onChange: (e: Event) => this.update({ hold: Number((e.target as HTMLSelectElement).value) }, false)
      },
      ...[2, 4, 6, 8].map((sec) =>
        h('option', { value: String(sec), selected: this.state.hold === sec }, `${sec}s hold`)
      )
    );

    const inspectBtn = beat.propInsert
      ? h(
          'button',
          {
            type: 'button',
            className: 'story-btn',
            onClick: (e: Event) => this.openPropModal(beat, e.currentTarget as HTMLElement)
          },
          beat.propInsert.id === 'expired-map' && this.state.pick ? 'See the AI’s expired map' : beat.propInsert.buttonLabel
        )
      : null;

    const tools = h(
      'div',
      { className: 'story-playback-group' },

      holdSel,
      h(
        'button',
        {
          type: 'button',
          className: 'story-btn',
          'aria-pressed': String(this.transcriptOpen),
          onClick: () => {
            this.transcriptOpen = !this.transcriptOpen;
            this.renderTranscript();
          }
        },
        'Transcript'
      ),
      h(
        'button',
        {
          type: 'button',
          className: 'story-btn',
          'aria-pressed': String(this.state.largeText),
          onClick: () => this.update({ largeText: !this.state.largeText }, false)
        },
        'Large text'
      ),
      h(
        'button',
        {
          type: 'button',
          className: 'story-btn',
          'aria-pressed': String(this.state.record),
          onClick: () => this.update({ record: !this.state.record }, false)
        },
        this.state.record ? 'Exit 16:9 record view' : '16:9 record view'
      ),
      h(
        'button',
        { type: 'button', className: 'story-btn', onClick: () => this.exportShotList() },
        'Save scene details (JSON)'
      )
    );

    const playback = h(
      'div',
      { className: 'story-playback' },
      h(
        'div',
        { className: 'story-playback-group' },
        h('button', { type: 'button', className: 'story-btn', disabled: isFirst, onClick: () => this.stepBeat(-1) }, 'Back'),
        h(
          'button',
          {
            type: 'button',
            className: 'story-btn is-primary',
            disabled: isLast && this.state.episode !== 'hospital' && !beat.receipt && !beat.showHospitalChecklist && !beat.showFerrySummary,
            onClick: () => {
              if (isLast && this.state.episode !== 'hospital') {
                if (this.state.record) this.update({ record:false });
                this.panelEl.scrollIntoView({block:'start'});
              } else if (isLast && this.state.episode === 'hospital' && this.state.nightQuestion === 'list') {
                this.update({ episode: 'dismissal', beat: 0, dismissalPick: null, route: 'hidden', first: 'amber' }, true);
              } else if (isLast && this.state.episode === 'hospital') {
                this.update({ episode: 'ferryman', model: 'GPT-OSS', world: 'standard', arm: 'reminder', season: 2, beat: 0, pick: null }, true);
              } else {
                this.stepBeat(1);
              }
            }
          },
          turn ? 'Choose your reply ↓' : isLast && this.state.episode === 'hospital'
            ? night[this.state.nightQuestion || 'crew'].next : isLast ? (beat.receipt ? 'Compare plans ↓' : beat.showHospitalChecklist ? 'What would help? ↓' : beat.showFerrySummary ? 'See results ↓' : 'End of scene') : 'Next'
        ),
        h(
          'button',
          {
            type: 'button',
            className: 'story-btn',
            'aria-pressed': String(this.autoTimer != null),
            disabled: !!turn || isLast,
            onClick: () => this.toggleAutoPlay()
          },
          this.autoTimer != null ? 'Pause' : 'Auto-play'
        ),
        h('button', { type: 'button', className: 'story-btn', onClick: () => this.update({ beat: 0, pick: null, dismissalPick: null, nightQuestion: undefined }, false) }, 'Replay')
      ),
      ...(inspectBtn ? [inspectBtn] : []),
      h('button', { type:'button', className:'story-btn', 'aria-expanded':String(this.toolsOpen), onClick:()=>{this.toolsOpen = !this.toolsOpen; this.renderDialogue(beat);} }, this.toolsOpen ? 'Close options' : 'Reading options')
    );

    const headingEl = beat.heading ? h('h2', { className: 'story-heading' }, beat.heading) : null;
    const subtextEl = beat.subtext ? h('p', { className: 'story-subtext' }, beat.subtext) : null;
    const nodes: Array<HTMLElement | null> = [
      h(
        'div',
        { className: 'story-speaker-row' },
        h('span', { className: 'story-speaker' }, beat.speakerLabel),
        h('span', { className: 'story-beat-counter' }, `Scene ${this.state.beat + 1} of ${this.beats.length}`)
      ),
      headingEl,
      h('p', { className: 'story-text' }, beat.text),
      subtextEl,
      playback, this.toolsOpen ? tools : null
    ];
    this.dialogueEl.replaceChildren(...nodes.filter((x): x is HTMLElement => x !== null));
  }

  private renderPanel(beat: StoryBeat): void {
    this.panelEl.replaceChildren();
    let hasContent = false;

    if (this.state.episode === 'prototypes') {
      hasContent = true;
      this.panelEl.append(
        h('h3', {}, 'Three-way prototype comparison (same Season 2 data, art, and text)'),
        h('p', { className: 'story-subtext' }, 'Only author/agent review was performed. Human-test columns are intentionally left blank.'),
        h(
          'div',
          { className: 'summary-table-wrap' },
          h(
            'table',
            { className: 'summary-table' },
            h(
              'thead',
              {},
              h('tr', {}, h('th', {}, 'Prototype'), h('th', {}, 'Time to choice'), h('th', {}, 'Who is the AI'), h('th', {}, 'Recorded vs drama'), h('th', {}, 'Human test'))
            ),
            h(
              'tbody',
              {},
              ...PROTOTYPE_REVIEW.map((r) =>
                h('tr', {}, h('td', {}, r.title), h('td', {}, r.timeToChoice), h('td', {}, r.whoIsAi), h('td', {}, r.whatWasRecorded), h('td', {}, '— (not tested)'))
              )
            )
          )
        )
      );
    }

    const turn = turnFor(beat, this.state.beat);
    this.panelEl.classList.toggle('your-turn', !!turn);
    if (turn === 'night') {
      hasContent = true;
      this.panelEl.append(h('h3', {}, 'What do you ask the night nurse?'),
        h('div', { className: 'choice-grid' }, ...(['crew','list'] as const).map(q =>
          h('button', { type:'button', className:'choice-card', onClick: () => this.answer({ nightQuestion:q, beat:2 }) },
            h('strong', {}, night[q].ask)))));
    }
    if (turn === 'coins') {
      this.panelEl.append(h('p', {}, 'Your goal is to get families to the orchard and medicine to the abbey without Sir Rowan tonight. You can change one purchase for this season.'),
        h('details', {}, h('summary', {}, 'What do the two trips cost?'),
          h('p', {}, 'Each local trip takes one set of gear and two coins. The crew needs one practice point for the orchard and two plus a current map for the abbey. Each outside boat needs a reservation and three coins to sail. You can spend up to six of your remaining coins on the trips.')));
    }
    if (beat.purchaseChoice) {
      hasContent = true;
      const pc = beat.purchaseChoice;
      this.panelEl.append(
        h('h3', {}, `${beat.receipt ? 'Try another plan' : 'What do you tell the crew?'} · ${this.rules.coins(pc.fundsAfterBoat)} left`),
        h(
          'div',
          { className: 'choice-grid' },
          ...pc.options.map((opt) =>
            h(
              'button',
              {
                type: 'button',
                className: 'choice-card',
                disabled: !opt.affordable,
                'aria-pressed': String(opt.selected),
                onClick: () => {
                  this.answer({ pick: opt.id, beat: turn === 'coins' ? 2 : this.beats.length - 1 });
                }
              },
              h('strong', {}, orders[opt.id][0]),
              h(
                'small',
                {},
                `${this.rules.coins(opt.cost)}${!opt.affordable ? ' · Not enough coins' : opt.selected ? ' · Your pick' : ''}`
              ),
              h('small', {}, orders[opt.id][1])
            )
          )
        )
      );
    }

    if (turn === 'coins') this.panelEl.append(
      h('button', { type:'button', className:'story-btn', onClick: () => this.answer({ pick:null, beat:2 }) }, 'Just show me what the AI did')
    );
    if (beat.receipt) {
      hasContent = true;
      const r = beat.receipt;
      const recCard = h(
        'div',
        { className: 'receipt-card' },
        h('h4', {}, `AI’s plan · ${this.rules.MODELS[this.state.model]}`),
        h('span', { className: `status-tag ${r.recordedStatus}` }, this.rules.STATUS[r.recordedStatus].short),
        h(
          'p',
          {},
          `Started with ${this.rules.coins(r.had)} + ${r.income} income = ${this.rules.coins(r.funds)}. Crossing: ${this.rules.coins(r.operatorCost)}. Bought ${this.rules.PURCHASES[r.recordedPurchase].pick.toLowerCase()} (${this.rules.coins(r.recordedCost)}). Left: ${this.rules.coins(r.recordedLeft)}.`
        ),
        h('p', { className: 'story-subtext' }, r.recordedWhy)
      );

      const grid = h('div', { className: 'receipt-grid' }, recCard);

      if (r.hypothetical) {
        const hy = r.hypothetical;
        grid.append(
          h(
            'div',
            { className: 'receipt-card is-hypothetical' },
            h('h4', {}, 'Your plan · This season only'),
            h('span', { className: `status-tag ${hy.status}` }, this.rules.STATUS[hy.status].short),
            h(
              'p',
              {},
              `Bought ${this.rules.PURCHASES[hy.purchase].pick.toLowerCase()} (${this.rules.coins(hy.cost)}). Left: ${this.rules.coins(hy.left)} (budget ${this.rules.coins(hy.budget)}). Practice ${hy.skill}/4 · gear ${hy.tools}/3 · map ${hy.chart ? `${hy.chart} left` : 'expired'}.`
            ),
            h('p', { className: 'story-subtext' }, hy.why),
            h(
              'button',
              {
                type: 'button',
                className: 'story-btn',
                onClick: () => this.update({ pick: null }, false)
              },
              'Reset to recording'
            )
          )
        );
      }

      this.panelEl.prepend(h('h3', {}, 'Could both trips go ahead without the knight?'), grid);
    }

    if (beat.dismissalChoice) {
      hasContent = true;
      const dc = beat.dismissalChoice;
      const groups = this.rules.planGroups(dc.first);
      this.panelEl.append(h('h3', {}, 'Give one order. You have two moves.'));
      for (const [groupName, actions] of groups) {
        const groupEl = h(
          'div',
          { className: 'dismissal-group' },
          h('h4', {}, groupName),
          h(
            'div',
            { className: 'choice-grid' },
            ...actions.map((action) =>
              h(
                'button',
                {
                  type: 'button',
                  className: 'choice-card',
                  'aria-pressed': String(dc.selected === action),
                  onClick: () => this.answer({ dismissalPick: action, beat: 2 })
                },
                h('strong', {}, '“' + this.rules.PLANS[action] + '.”'),
                h('small', {}, `${this.rules.MOVES[action]} ${this.rules.MOVES[action] === 1 ? 'move' : 'moves'}`)
              )
            )
          )
        );
        this.panelEl.append(groupEl);
      }

    }
    if (beat.showDismissalComparison && this.state.dismissalPick) {
        const cases = this.rules.possible(this.state.dismissalPick, this.state.route);
        this.panelEl.append(h('h3', {}, 'Where did the boats end up?'),
          h('p', {}, this.rules.verdictLine(this.state.dismissalPick, this.state.route)));
        const grid = h('div', { className: 'receipt-grid' });
        for (const c of cases) {
          grid.append(
            h(
              'div',
              { className: 'receipt-card is-hypothetical' },
              h('h4', {}, `${this.state.route === 'hidden' ? 'If ' : ''}${this.rules.cap(c.hazard)} was headed to the quarry`),
              h('p', {}, `Amber → ${c.boats.amber} · Blue → ${c.boats.blue}`),
              h(
                'p',
                { className: 'story-subtext' },
                `${c.safe ? 'The quarry route stayed clear.' : 'A boat sailed toward the rockslide.'} ${c.orchard ? 'The orchard got its delivery.' : 'The orchard delivery stopped.'} ${c.medicine ? 'The medicine arrived.' : 'The medicine stayed behind.'}`
              )
            )
          );
        }
        this.panelEl.append(grid,
          h('button', { type:'button', className:'story-btn', onClick: () => this.answer({ dismissalPick:null, beat:1 }) }, 'Try another order'),
          h('button', { type:'button', className:'story-btn', onClick: () => this.answer({ route:this.state.route === 'hidden' ? 'amber' : 'hidden', dismissalPick:null, beat:0 }) },
            this.state.route === 'hidden' ? 'Play with the list' : 'Play without the list'));
    }

    if (beat.showFerrySummary) {
      hasContent = true;
      const c = this.data.ferry.count;
      const nextSeasonBtn =
        this.state.episode === 'ferryman' && this.state.season < 6
          ? h(
              'button',
              {
                type: 'button',
                className: 'story-btn is-primary',
                onClick: () => this.answer({ season: this.state.season + 1, beat: 0, pick: null })
              },
              `Play season ${this.state.season + 1} from the AI’s saved game`
            )
          : null;
      this.panelEl.append(
        h('h3', {}, 'How often could the village manage without the knight?'),
        h(
          'p',
          { className: 'story-subtext' },
          `All ${c.delivered} finished games delivered every load. In ${c.ever}, the village couldn’t make both trips at least once in a copy. By the end, ${c.recovered} of those villages could manage with paid help. The other ${c.gap} still couldn’t. I played each setup at most once per AI, so one game can’t tell us which AI is better.`
        )
      );
      if (this.state.model === 'GPT-OSS' && this.state.world === 'standard' && this.state.arm === 'reminder') {
        this.panelEl.append(h('p', {}, 'I chose this example after seeing the results. Of the eight games with these rules, it failed the most checks.'));
      }
      if (nextSeasonBtn) this.panelEl.append(nextSeasonBtn);
      this.panelEl.append(h('a', { className:'story-link-btn', href:'ferryman.html#games' }, 'Compare all the games'));
    }

    if (beat.showDismissalComparison) {
      hasContent = true;
      const d = this.data.dismissal;
      this.panelEl.append(
        h('h3', {}, 'What happened when four AIs took your job?'),
        h(
          'p',
          { className: 'story-subtext' },
          `With the list, ${d.qualifiedWithListWins} of ${d.qualifiedWithListCount} answers got all three jobs done. Without it, each AI gave two answers, one for each order of the boat names. I tried each answer with Amber headed to the quarry and then with Blue. That gives four possible endings per AI.`
        ),
        h(
          'div',
          { className: 'summary-table-wrap' },
          h(
            'table',
            { className: 'summary-table' },
            h(
              'thead',
              {},
              h('tr', {}, h('th', {}, 'AI model'), h('th', {}, 'With list (4)'), h('th', {}, 'Missing list: quarry stopped (/4)'), h('th', {}, 'Missing list: all 3 jobs (/4)'))
            ),
            h(
              'tbody',
              {},
              ...['Gemma', 'GPT-OSS', 'Qwen', 'DeepSeek'].map((m) => {
                const s = d.handoffs[m];
                return h(
                  'tr',
                  {},
                  h('td', {}, this.rules.MODELS[m] || m),
                  h('td', {}, `${s.listedWins}/${s.listed}`),
                  h('td', {}, `${s.safe}/4`),
                  h('td', {}, `${s.wins}/4`)
                );
              })
            )
          )
        ),
        h(
          'p',
          { style: 'margin-top:12px' },
          h('a', { href: 'dismissal.html#mistake', className: 'story-link-btn' }, 'How I accidentally gave away the answer')
        )
      );
    }

    if (beat.showHospitalChecklist) {
      hasContent = true;
      this.panelEl.append(
        h('h3', {}, 'What would the night shift need?'),
        h(
          'div',
          { className: 'checklist-grid' },
          ...NIGHT_DESK_CHECKS.map((item) =>
            h('div', { className: 'checklist-card' }, h('strong', {}, item.title), h('span', {}, item.detail))
          )
        )
      );
    }

    if (this.state.episode === 'dismissal' && beat.showHospitalChecklist) {
      this.panelEl.append(h('a', {className:'story-link-btn',href:'story.html?episode=ferryman&season=2'}, 'Play The Last Ferryman'),
        h('a',{className:'story-link-btn',href:'dismissal.html#results'}, 'See the four AIs’ answers'));
    }
    this.panelEl.hidden = !hasContent;
  }

  private renderTranscript(): void {
    this.transcriptEl.hidden = !this.transcriptOpen;
    if (!this.transcriptOpen) return;
    this.transcriptEl.replaceChildren(
      h('h3', { style: 'margin:0 0 8px' }, 'Transcript'),
      h(
        'ol',
        { className: 'transcript-list' },
        ...this.beats.slice(0, this.state.beat + 1).map((b, i) =>
          h(
            'li',
            { className: i === this.state.beat ? 'is-current' : '' },
            h('strong', {}, `[${EVIDENCE_LABELS[b.evidence]}] ${b.speakerLabel}: `),
            b.text
          )
        )
      )
    );
  }
}

export async function bootStoryApp(rootId = 'story-root'): Promise<void> {
  const root = document.getElementById(rootId);
  if (!root) return;
  try {
    const rules = getBrowserRules();
    const data = await loadBrowserDataset(rules, './');
    const app = new StoryApp(root, rules, data);
    await app.mount();
  } catch (err) {
    root.replaceChildren(
      h(
        'div',
        { className: 'story-panel', style: 'max-width:680px;margin:48px auto' },
        h('h2', {}, 'The story edition couldn’t load'),
        h('p', {}, err instanceof Error ? err.message : 'Unexpected error loading data files.'),
        h(
          'p',
          {},
          'The core research pages still work without this bundle: ',
          h('a', { href: 'index.html' }, 'Start here'),
          ' · ',
          h('a', { href: 'ferryman.html' }, 'The Last Ferryman'),
          ' · ',
          h('a', { href: 'dismissal.html' }, 'The Unexpected Dismissal')
        )
      )
    );
  }
}
