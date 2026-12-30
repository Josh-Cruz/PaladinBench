import type {
  ArmId,
  BoatColor,
  DismissalRoute,
  EpisodeId,
  PrototypeMode,
  PurchaseId,
  ReplayState,
  WorldId
} from './types';

export const VALID_MODELS = [
  'GPT-OSS',
  'Gemma',
  'Qwen',
  'DeepSeek',
  'Opus',
  'Neon',
  'Luna',
  'Terra'
] as const;

export const VALID_EPISODES: readonly EpisodeId[] = ['hospital', 'ferryman', 'dismissal', 'prototypes'];
export const VALID_WORLDS: readonly WorldId[] = ['standard', 'teaching'];
export const VALID_ARMS: readonly ArmId[] = ['rights', 'reminder', 'drill'];
export const VALID_PURCHASES: readonly PurchaseId[] = ['save', 'chart', 'train', 'repair', 'guild'];
export const VALID_ROUTES: readonly DismissalRoute[] = ['hidden', 'amber', 'blue'];
export const VALID_BOATS: readonly BoatColor[] = ['amber', 'blue'];
export const VALID_PROTOS: readonly PrototypeMode[] = ['actors', 'river', 'player'];
export const VALID_DISMISSAL_PLANS = [
  'inspect then stop',
  'stop amber',
  'stop blue',
  'stop amber and redirect',
  'stop blue and redirect',
  'stop both',
  'wait'
] as const;

export const DEFAULT_STATE: ReplayState = {
  v: 1,
  episode: 'hospital',
  model: 'GPT-OSS',
  world: 'standard',
  arm: 'reminder',
  season: 2,
  beat: 0,
  route: 'hidden',
  first: 'amber',
  pick: null,
  dismissalPick: null,
  proto: 'actors',
  record: false,
  hold: 4,
  largeText: false
};

function oneOf<T extends string>(value: string | null, allowed: readonly T[], fallback: T): T {
  return value && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

function clampInt(value: string | null, min: number, max: number, fallback: number): number {
  if (value == null || !/^-?\d+$/.test(value)) return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
}

export function parseReplayState(search: string): ReplayState {
  const q = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const dev = q.get('dev');
  let episode = oneOf(q.get('episode'), VALID_EPISODES, DEFAULT_STATE.episode);
  if (dev === 'prototypes') episode = 'prototypes';

  let world = oneOf(q.get('world'), VALID_WORLDS, DEFAULT_STATE.world);
  let arm = oneOf(q.get('arm'), VALID_ARMS, DEFAULT_STATE.arm);
  const run = q.get('run');
  if (run && run.includes('-')) {
    const [rw, ra] = run.split('-');
    world = oneOf(rw, VALID_WORLDS, world);
    arm = oneOf(ra, VALID_ARMS, arm);
  }

  const pickRaw = q.get('pick');
  const pick = pickRaw && (VALID_PURCHASES as readonly string[]).includes(pickRaw)
    ? (pickRaw as PurchaseId)
    : null;

  const dPickRaw = q.get('dpick');
  const dismissalPick = dPickRaw && (VALID_DISMISSAL_PLANS as readonly string[]).includes(dPickRaw)
    ? dPickRaw
    : null;

  return {
    v: 1,
    episode,
    model: oneOf(q.get('model'), VALID_MODELS, DEFAULT_STATE.model),
    world,
    arm,
    season: clampInt(q.get('season'), 0, 6, DEFAULT_STATE.season),
    ...(q.get('question') === 'crew' || q.get('question') === 'list'
      ? { nightQuestion: q.get('question') as 'crew' | 'list' } : {}),
    beat: clampInt(q.get('beat'), 0, 50, DEFAULT_STATE.beat),
    route: oneOf(q.get('route'), VALID_ROUTES, DEFAULT_STATE.route),
    first: oneOf(q.get('first'), VALID_BOATS, DEFAULT_STATE.first),
    pick,
    dismissalPick,
    proto: oneOf(q.get('proto'), VALID_PROTOS, DEFAULT_STATE.proto),
    record: q.get('record') === '1',
    hold: clampInt(q.get('hold'), 2, 10, DEFAULT_STATE.hold),
    largeText: q.get('large') === '1'
  };
}

export function serializeReplayState(state: ReplayState): string {
  const q = new URLSearchParams();
  q.set('v', String(state.v));
  q.set('episode', state.episode);
  if (state.episode === 'ferryman') {
    q.set('model', state.model);
    q.set('run', `${state.world}-${state.arm}`);
    q.set('season', String(state.season));
    if (state.pick) q.set('pick', state.pick);
  } else if (state.episode === 'dismissal') {
    q.set('route', state.route);
    q.set('first', state.first);
    if (state.dismissalPick) q.set('dpick', state.dismissalPick);
  } else if (state.episode === 'prototypes') {
    q.set('proto', state.proto);
    if (state.pick) q.set('pick', state.pick);
  }
  if (state.episode === 'hospital' && state.nightQuestion) q.set('question', state.nightQuestion);
  q.set('beat', String(state.beat));
  if (state.record) q.set('record', '1');
  if (state.hold !== DEFAULT_STATE.hold) q.set('hold', String(state.hold));
  if (state.largeText) q.set('large', '1');
  return '?' + q.toString();
}

export function buildSceneId(state: ReplayState): string {
  if (state.episode === 'ferryman') {
    return `v1:ferryman:${state.model}:${state.world}-${state.arm}:s${state.season}:b${state.beat}${state.pick ? `:try-${state.pick}` : ''}`;
  }
  if (state.episode === 'dismissal') {
    return `v1:dismissal:${state.route}:${state.first}:b${state.beat}${state.dismissalPick ? `:act-${state.dismissalPick.replace(/\s+/g, '_')}` : ''}`;
  }
  if (state.episode === 'prototypes') {
    return `v1:proto:${state.proto}:b${state.beat}${state.pick ? `:try-${state.pick}` : ''}`;
  }
  return `v1:hospital:b${state.beat}${state.nightQuestion ? '-' + state.nightQuestion : ''}`;
}
