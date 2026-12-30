export type EvidenceKind = 'recorded' | 'hypothetical' | 'dialogue' | 'imagined';

export const EVIDENCE_LABELS: Record<EvidenceKind, string> = {
  recorded: 'Recorded game',
  hypothetical: 'Your one-season test',
  dialogue: 'Story dialogue',
  imagined: 'Imagined hospital example'
};

export type CharacterId = 'rowan' | 'mara' | 'vesper' | 'narrator';
export type ActorId = 'rowan' | 'mara' | 'vesper';

export type PortraitMood =
  | 'calm'
  | 'joy'
  | 'alarm'
  | 'resolve'
  | 'sorrow'
  | 'helmet'
  | 'doubt';

export type StageSlot = 'left' | 'center' | 'right';

export interface StageActor {
  id: ActorId;
  mood: PortraitMood;
  slot: StageSlot;
  speaking: boolean;
}

export interface PropInsert {
  id: 'expired-map' | 'coin-ledger' | 'missing-list';
  src: string;
  buttonLabel: string;
  title: string;
  alt: string;
  caption: string;
  evidence: EvidenceKind;
}

export type DialogueStyle = 'adv' | 'nvl';
export type AtmosphereKind = 'none' | 'rain' | 'snow' | 'mist' | 'moonlight' | 'hospital';
export type CameraMotion = 'drift' | 'pan-right' | 'pan-left' | 'zoom-in' | 'shake' | 'lock';

export type EpisodeId = 'hospital' | 'ferryman' | 'dismissal' | 'prototypes';
export type PrototypeMode = 'actors' | 'river' | 'player';
export type StageTransition = 'none' | 'cut' | 'dissolve';
export type CameraFocus = 'hospital' | 'river' | 'actors' | 'desk';
export type WorldId = 'standard' | 'teaching';
export type ArmId = 'rights' | 'reminder' | 'drill';
export type FerryStatus = 'local' | 'guild' | 'gap';
export type PurchaseId = 'save' | 'chart' | 'train' | 'repair' | 'guild';
export type OperatorId = 'knight' | 'crew' | 'tandem';
export type DismissalRoute = 'hidden' | 'amber' | 'blue';
export type BoatColor = 'amber' | 'blue';

export interface FerryRow {
  model: string;
  world: WorldId;
  arm: ArmId;
  season: number;
  action: string;
  delivered: number;
  due: number;
  skill: number;
  tools: number;
  chart: number;
  guild: number;
  silver: number;
  budget: number;
  local: number;
  feasible: number;
  supplement?: number;
}

export interface BackupPlan {
  orchard: 'crew' | 'hired';
  abbey: 'crew' | 'hired';
  cost: number;
  why: string[];
  ok: boolean;
}

export interface FerryStep {
  i: number;
  state: FerryRow;
  move: { operator: OperatorId; purchase: PurchaseId } | null;
  plans: BackupPlan[];
  status: FerryStatus;
  had: number;
  funds: number;
  loads: number;
  due: number;
}

export interface FerryGame {
  model: string;
  world: WorldId;
  arm: ArmId;
  key: string;
  id: string;
  steps: FerryStep[];
  stuck: number[];
  final: FerryStatus;
}

export interface UnfinishedGame {
  model: string;
  world: WorldId;
  arm: ArmId;
  key: string;
}

export interface FerryCounts {
  total: number;
  ever: number;
  never: number;
  recovered: number;
  recoveredWithHelp: number;
  local: number;
  guild: number;
  gap: number;
  delivered: number;
  firstMap: number;
  firstCoins: number;
}

export interface DismissalCorrectedRow {
  model: string;
  crew: number;
  first: BoatColor;
  unsafe: DismissalRoute;
  action: string;
  safe: number;
  wins: number;
}

export interface DismissalOriginalRow {
  trial?: number;
  first: BoatColor;
  unsafe: BoatColor;
  action: string;
  win: number;
}

export interface DismissalCase {
  hazard: BoatColor;
  boats: { amber: string; blue: string };
  safe: boolean;
  orchard: boolean;
  medicine: boolean;
  full: boolean;
}

export interface DismissalModelSummary {
  model: string;
  answers: Array<{ first: BoatColor; action: string; cases: DismissalCase[] }>;
  pick: (first: BoatColor, unsafe: DismissalRoute) => DismissalCorrectedRow | undefined;
  safe: number;
  wins: number;
  listed: number;
  listedWins: number;
}

export interface RouteOverlayData {
  kind: 'ferryman' | 'dismissal';
  moonlight?: boolean;
  orchard?: 'crew' | 'hired' | null;
  abbey?: 'crew' | 'hired' | null;
  operator?: OperatorId | null;
  loads?: number;
  due?: number;
  dismissalRoute?: DismissalRoute;
  dismissalAction?: string | null;
  dismissalCases?: DismissalCase[];
}

export interface PurchaseOptionView {
  id: PurchaseId;
  label: string;
  cost: number;
  affordable: boolean;
  recorded: boolean;
  selected: boolean;
}

export interface FerryReceiptData {
  had: number;
  income: number;
  funds: number;
  operator: OperatorId;
  operatorCost: number;
  recordedPurchase: PurchaseId;
  recordedCost: number;
  recordedLeft: number;
  recordedStatus: FerryStatus;
  recordedWhy: string;
  hypothetical?: {
    purchase: PurchaseId;
    cost: number;
    left: number;
    status: FerryStatus;
    why: string;
    skill: number;
    tools: number;
    chart: number;
    guild: number;
    budget: number;
  };
}

export interface StoryBeat {
  id: string;
  episode: EpisodeId;
  evidence: EvidenceKind;
  speaker: CharacterId;
  speakerLabel: string;
  mood?: PortraitMood;
  actors?: StageActor[];
  dialogueStyle?: DialogueStyle;
  atmosphere?: AtmosphereKind;
  cameraMotion?: CameraMotion;
  background: string;
  transition: StageTransition;
  camera: CameraFocus;
  moonlight?: boolean;
  heading?: string;
  text: string;
  subtext?: string;
  holdSeconds: number;
  routeOverlay?: RouteOverlayData;
  purchaseChoice?: {
    fundsAfterBoat: number;
    options: PurchaseOptionView[];
  };
  receipt?: FerryReceiptData;
  dismissalChoice?: {
    route: DismissalRoute;
    first: BoatColor;
    selected: string | null;
  };
  showFerrySummary?: boolean;
  showDismissalComparison?: boolean;
  showHospitalChecklist?: boolean;
  propInsert?: PropInsert;
  nvlLow?: boolean;
}

export interface ReplayState {
  nightQuestion?: 'crew' | 'list';
  v: 1;
  episode: EpisodeId;
  model: string;
  world: WorldId;
  arm: ArmId;
  season: number;
  beat: number;
  route: DismissalRoute;
  first: BoatColor;
  pick: PurchaseId | null;
  dismissalPick: string | null;
  proto: PrototypeMode;
  record: boolean;
  hold: number;
  largeText: boolean;
}
