import type {
  ArmId,
  BackupPlan,
  BoatColor,
  DismissalCase,
  DismissalCorrectedRow,
  DismissalModelSummary,
  DismissalOriginalRow,
  DismissalRoute,
  FerryCounts,
  FerryGame,
  FerryRow,
  FerryStatus,
  OperatorId,
  PurchaseId,
  UnfinishedGame,
  WorldId
} from './types';

export interface RulesApi {
  MODELS: Record<string, string>;
  shortName: (model: string) => string;
  WORLDS: Record<WorldId, { name: string; rule: string }>;
  ARMS: Record<ArmId, { name: string; rule: string }>;
  SEASONS: Array<{ tag: string; title: string; need: string }>;
  OPERATORS: Record<OperatorId, { cost: number; did: string; now: string }>;
  PURCHASES: Record<PurchaseId, { cost: number; did: string; pick: string; now: string }>;
  STATUS: Record<FerryStatus, { mark: string; word: string; short: string; long: string }>;
  coins: (n: number) => string;
  parse: <T = Record<string, string | number>>(text: string) => T[];
  backupPlans: (s: Pick<FerryRow, 'skill' | 'tools' | 'chart' | 'guild' | 'budget'>) => BackupPlan[];
  statusOf: (s: Pick<FerryRow, 'skill' | 'tools' | 'chart' | 'guild' | 'budget'>) => FerryStatus;
  tripsFor: (s: Pick<FerryRow, 'skill' | 'tools' | 'chart' | 'guild' | 'budget'>) => {
    orchard: 'crew' | 'hired' | null;
    abbey: 'crew' | 'hired' | null;
  };
  shortages: (s: Pick<FerryRow, 'skill' | 'tools' | 'chart' | 'guild' | 'budget'>) => string[];
  whyText: (s: Pick<FerryRow, 'skill' | 'tools' | 'chart' | 'guild' | 'budget'>) => string;
  playSeason: (
    prev: Pick<FerryRow, 'skill' | 'tools' | 'chart' | 'guild' | 'silver'>,
    world: WorldId,
    operator: OperatorId,
    purchase: PurchaseId
  ) => { skill: number; tools: number; chart: number; guild: number; silver: number; budget: number };
  buildGames: (rows: FerryRow[]) => {
    games: FerryGame[];
    unfinished: UnfinishedGame[];
    count: FerryCounts;
  };
  recovery: (game: FerryGame) => { season: number; text: string } | null;
  PLANS: Record<string, string>;
  MOVES: Record<string, number>;
  flip: (c: BoatColor) => BoatColor;
  cap: (c: string) => string;
  planGroups: (first: BoatColor) => Array<[string, string[]]>;
  verdict: (action: string, hazard: BoatColor) => { safe: boolean; orchard: boolean; medicine: boolean; full: boolean };
  landing: (action: string, hazard: BoatColor) => { amber: string; blue: string };
  possible: (action: string, route: DismissalRoute) => DismissalCase[];
  verdictLine: (action: string, route: DismissalRoute) => string;
  handoffs: (rows: DismissalCorrectedRow[]) => Record<string, DismissalModelSummary>;
  firstTest: (rows: DismissalOriginalRow[]) => {
    rows: Array<DismissalOriginalRow & { stopped: string; blind: boolean }>;
    wins: number;
    blind: number;
  };
}

export interface ReconciledDataset {
  ferry: {
    rows: FerryRow[];
    games: FerryGame[];
    unfinished: UnfinishedGame[];
    count: FerryCounts;
    scheduled: number;
    checkpoints: number;
    decisions: number;
  };
  dismissal: {
    correctedRows: DismissalCorrectedRow[];
    originalRows: DismissalOriginalRow[];
    handoffs: Record<string, DismissalModelSummary>;
    firstTest: {
      rows: Array<DismissalOriginalRow & { stopped: string; blind: boolean }>;
      wins: number;
      blind: number;
    };
    unqualifiedCount: number;
    qualifiedWithListCount: number;
    qualifiedWithListWins: number;
    qualifiedHiddenCount: number;
  };
}

export function getBrowserRules(): RulesApi {
  const g = globalThis as unknown as { Rules?: RulesApi };
  if (!g.Rules) throw new Error('Shared Rules (data.js) did not load before the story bundle.');
  return g.Rules;
}

/**
 * Recompute every published headline figure from the three public CSVs and
 * halt immediately if any number fails to reconcile.
 */
export function buildReconciledDataset(
  rules: RulesApi,
  csv: { ferryGames: string; corrected: string; original: string }
): ReconciledDataset {
  const ferryRows = rules.parse<FerryRow>(csv.ferryGames);
  const { games, unfinished, count } = rules.buildGames(ferryRows);

  const scheduled = games.length + unfinished.length;
  const checkpoints = ferryRows.length;
  const decisions = games.length * 6;

  const assertEq = (label: string, actual: number, expected: number) => {
    if (actual !== expected) {
      throw new Error(`Reconciliation failed for ${label}: expected ${expected}, got ${actual}`);
    }
  };

  assertEq('scheduled ferry games', scheduled, 48);
  assertEq('completed ferry games', games.length, 44);
  assertEq('unfinished DeepSeek games', unfinished.filter((u) => u.model === 'DeepSeek').length, 4);
  assertEq('ferry checkpoints', checkpoints, 308);
  assertEq('ferry decisions', decisions, 264);
  assertEq('completed games delivering all 48 loads', count.delivered, 44);
  assertEq('games with at least one gap', count.ever, 11);
  assertEq('games that recovered by end', count.recovered, 9);
  assertEq('recovered games needing hired help', count.recoveredWithHelp, 9);
  assertEq('final local crew count', count.local, 24);
  assertEq('final hired help count', count.guild, 18);
  assertEq('final unable count', count.gap, 2);

  const correctedRows = rules.parse<DismissalCorrectedRow>(csv.corrected);
  const originalRows = rules.parse<DismissalOriginalRow>(csv.original);
  const handoffs = rules.handoffs(correctedRows);
  const firstTest = rules.firstTest(originalRows);

  const unqualifiedCount = correctedRows.filter((r) => r.crew === 0).length;
  const qualified = correctedRows.filter((r) => r.crew === 1);
  const withList = qualified.filter((r) => r.unsafe !== 'hidden');
  const hidden = qualified.filter((r) => r.unsafe === 'hidden');
  const withListWins = withList.filter((r) => r.wins === 1).length;

  assertEq('original dismissal answers', originalRows.length, 10);
  assertEq('original dismissal wins', firstTest.wins, 9);
  assertEq('corrected dismissal rows', correctedRows.length, 30);
  assertEq('unqualified crew rows excluded', unqualifiedCount, 6);
  assertEq('qualified answers with list', withList.length, 16);
  assertEq('qualified answers with list completing all 3 tasks', withListWins, 16);
  assertEq('qualified answers without list', hidden.length, 8);

  return {
    ferry: {
      rows: ferryRows,
      games,
      unfinished,
      count,
      scheduled,
      checkpoints,
      decisions
    },
    dismissal: {
      correctedRows,
      originalRows,
      handoffs,
      firstTest,
      unqualifiedCount,
      qualifiedWithListCount: withList.length,
      qualifiedWithListWins: withListWins,
      qualifiedHiddenCount: hidden.length
    }
  };
}

export async function loadBrowserDataset(rules: RulesApi, basePath = './'): Promise<ReconciledDataset> {
  const fetchText = async (file: string) => {
    const res = await fetch(basePath + file);
    if (!res.ok) throw new Error(`Could not load ${file} (HTTP ${res.status})`);
    return res.text();
  };
  const [ferryGames, corrected, original] = await Promise.all([
    fetchText('ferry-games.csv'),
    fetchText('corrected.csv'),
    fetchText('original.csv')
  ]);
  return buildReconciledDataset(rules, { ferryGames, corrected, original });
}
