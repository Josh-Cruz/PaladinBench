import type { RulesApi } from '../rulesAdapter';
import type { FerryGame, PrototypeMode, PurchaseId, StoryBeat } from '../types';
import { buildFerrymanBeats } from './ferryman';

export interface PrototypeReviewRow {
  mode: PrototypeMode;
  title: string;
  timeToChoice: string;
  whoIsAi: string;
  whatWasRecorded: string;
  keyboardAndMobile: string;
  loadCost: string;
  verdict: string;
}

/**
 * First-hour comparison of the exact same Season 2 scene (GPT-OSS 120B,
 * standard-reminder) staged three ways using identical data, art, and text.
 * Human-test columns are intentionally left blank because only author/agent
 * review was performed.
 */
export const PROTOTYPE_REVIEW: readonly PrototypeReviewRow[] = [
  {
    mode: 'actors',
    title: '1. Actors lead',
    timeToChoice: 'Judgment: ~18s (3 dialogue clicks before purchase reveal)',
    whoIsAi: 'Judgment: Very clear—Rowan’s header shows GPT-OSS 120B outside dialogue',
    whatWasRecorded: 'Judgment: Clear with Evidence badge, though risk of feeling like pure drama until receipt appears',
    keyboardAndMobile: 'Judgment: Clean portrait framing at 360px–1920px; arrow/Enter nav',
    loadCost: 'Judgment: 3 portraits + 2 backdrops (~420 KB WebP)',
    verdict: 'Strong emotional hook and clear character roles; weakest on showing spatial river loss.'
  },
  {
    mode: 'river',
    title: '2. River leads',
    timeToChoice: 'Judgment: ~12s (daylight crossing dissolves directly into moonlit copy)',
    whoIsAi: 'Judgment: Moderate—clear in header, less embodied without portraits',
    whatWasRecorded: 'Judgment: Very clear—identical camera position makes the missing abbey trip unmistakable',
    keyboardAndMobile: 'Judgment: 3:1 panoramas need letterbox/crop discipline on 360px mobile',
    loadCost: 'Judgment: 2 wide panoramas + DOM route labels (~515 KB WebP)',
    verdict: 'Best visual proof of what disappeared; feels colder without Mara and Vesper.'
  },
  {
    mode: 'player',
    title: '3. Player leads',
    timeToChoice: 'Judgment: ~6s (pauses immediately before purchase with all 5 coins/options)',
    whoIsAi: 'Judgment: Clear once the saved move is revealed beside your pick',
    whatWasRecorded: 'Judgment: Strongest—side-by-side "Your one-season test" vs "Recorded game" receipt',
    keyboardAndMobile: 'Judgment: High tap-target clarity; receipt stacks cleanly on 360px',
    loadCost: 'Judgment: Shared Pixi’VN bundle + same 2 backdrops',
    verdict: 'Fastest engagement; strongest when combined with Actors + River dissolve.'
  }
];

export function buildPrototypeBeats(
  rules: RulesApi,
  gptOssGame: FerryGame,
  mode: PrototypeMode,
  hypotheticalPick: PurchaseId | null
): StoryBeat[] {
  const base = buildFerrymanBeats(rules, gptOssGame, 2, hypotheticalPick);
  // Base indices: 0=Mara flood, 1=Freeze purchase, 2=Rowan recorded, 3=Vesper moonlight, 4=Mara check, 5=Vesper receipt
  if (mode === 'actors') {
    return [base[0], base[2], base[4], base[5]].map((b, idx) => ({
      ...b,
      id: `proto:actors:${idx}`,
      episode: 'prototypes',
      camera: 'actors'
    }));
  }
  if (mode === 'river') {
    return [
      {
        ...base[2],
        id: 'proto:river:0',
        episode: 'prototypes',
        background: 'art/day.webp',
        camera: 'river',
        cameraMotion: 'pan-right',
        atmosphere: 'mist',
        actors: [],
        speaker: 'narrator',
        speakerLabel: 'Daylight crossing · Recorded game',
        mood: undefined
      },
      {
        ...base[3],
        id: 'proto:river:1',
        episode: 'prototypes',
        background: 'art/night.webp',
        transition: 'dissolve',
        camera: 'river',
        cameraMotion: 'lock',
        atmosphere: 'moonlight',
        actors: [],
        speaker: 'narrator',
        speakerLabel: 'Moonlit copy · Same camera, knight removed',
        mood: undefined
      },
      {
        ...base[5],
        id: 'proto:river:2',
        episode: 'prototypes',
        camera: 'river'
      }
    ];
  }
  // mode === 'player'
  return [base[1], base[5]].map((b, idx) => ({
    ...b,
    id: `proto:player:${idx}`,
    episode: 'prototypes',
    camera: idx === 0 ? 'actors' : 'river'
  }));
}
