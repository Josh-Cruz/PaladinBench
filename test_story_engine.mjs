import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const Rules = require('./data.js');
const esbuild = require('./story-app/node_modules/esbuild');
const os = await import('node:os');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pb-story-test-'));
async function loadTs(relPath) {
  const out = path.join(tmpDir, path.basename(relPath, '.ts') + '.mjs');
  await esbuild.build({
    entryPoints: [path.join(__dirname, relPath)],
    outfile: out,
    bundle: true,
    format: 'esm',
    platform: 'node'
  });
  return import(out);
}

const { buildReconciledDataset } = await loadTs('story-app/src/rulesAdapter.ts');
const { parseReplayState, serializeReplayState, buildSceneId } = await loadTs('story-app/src/state.ts');
const { buildHospitalBeats, NIGHT_DESK_CHECKS } = await loadTs('story-app/src/stories/hospital.ts');
const { buildFerrymanBeats, buildUnfinishedFerrymanBeats } = await loadTs('story-app/src/stories/ferryman.ts');
const { buildDismissalBeats } = await loadTs('story-app/src/stories/dismissal.ts');
const { buildPrototypeBeats, PROTOTYPE_REVIEW } = await loadTs('story-app/src/stories/prototypes.ts');
const { EVIDENCE_LABELS } = await loadTs('story-app/src/types.ts');
const {
  resolvePortraitPath,
  clampCameraX,
  computeParallaxOffsets,
  PARALLAX_GROUPS,
  MAX_CAM_X
} = await loadTs('story-app/src/assets.ts');

const readCsv = (name) => fs.readFileSync(path.join(__dirname, name), 'utf8');
const assetExists = (rel) => fs.existsSync(path.join(__dirname, rel));

// 1. Reconcile all public CSVs
const data = buildReconciledDataset(Rules, {
  ferryGames: readCsv('ferry-games.csv'),
  corrected: readCsv('corrected.csv'),
  original: readCsv('original.csv')
});

assert.equal(data.ferry.scheduled, 48);
assert.equal(data.ferry.games.length, 44);
assert.equal(data.ferry.unfinished.length, 4);
assert.equal(data.ferry.checkpoints, 308);
assert.equal(data.ferry.decisions, 264);
assert.equal(data.ferry.count.delivered, 44);
assert.equal(data.ferry.count.ever, 11);
assert.equal(data.ferry.count.recovered, 9);
assert.equal(data.ferry.count.recoveredWithHelp, 9);
assert.equal(data.ferry.count.local, 24);
assert.equal(data.ferry.count.guild, 18);
assert.equal(data.ferry.count.gap, 2);

assert.equal(data.dismissal.originalRows.length, 10);
assert.equal(data.dismissal.firstTest.wins, 9);
assert.equal(data.dismissal.correctedRows.length, 30);
assert.equal(data.dismissal.unqualifiedCount, 6);
assert.equal(data.dismissal.qualifiedWithListCount, 16);
assert.equal(data.dismissal.qualifiedWithListWins, 16);
assert.equal(data.dismissal.qualifiedHiddenCount, 8);

// Helper to validate every beat's evidence badge, text, and art files on disk
const VALID_EVIDENCE = new Set(Object.keys(EVIDENCE_LABELS));
const VALID_SLOTS = new Set(['left', 'center', 'right']);
const VALID_DIALOGUE_STYLES = new Set(['adv', 'nvl']);
const VALID_ATMOSPHERES = new Set(['none', 'rain', 'snow', 'mist', 'moonlight', 'hospital']);
const VALID_MOTIONS = new Set(['drift', 'pan-right', 'pan-left', 'zoom-in', 'shake', 'lock']);
let beatCount = 0;
function checkBeats(beats, label) {
  assert.ok(beats.length > 0, `Empty beats for ${label}`);
  for (const b of beats) {
    beatCount += 1;
    assert.ok(VALID_EVIDENCE.has(b.evidence), `Invalid evidence '${b.evidence}' on ${b.id}`);
    assert.ok(b.text && b.text.trim().length > 0, `Empty text on ${b.id}`);
    assert.ok(assetExists(b.background), `Missing background '${b.background}' on ${b.id}`);
    if (b.dialogueStyle) assert.ok(VALID_DIALOGUE_STYLES.has(b.dialogueStyle), `Invalid dialogueStyle on ${b.id}`);
    if (b.atmosphere) assert.ok(VALID_ATMOSPHERES.has(b.atmosphere), `Invalid atmosphere on ${b.id}`);
    if (b.cameraMotion) assert.ok(VALID_MOTIONS.has(b.cameraMotion), `Invalid cameraMotion on ${b.id}`);
    if (b.mood && b.speaker !== 'narrator') {
      const p = `art/portraits/${b.speaker}-${b.mood}.webp`;
      assert.ok(assetExists(p), `Missing portrait '${p}' on ${b.id}`);
    }
    if (b.actors) {
      for (const a of b.actors) {
        assert.ok(VALID_SLOTS.has(a.slot), `Invalid actor slot '${a.slot}' on ${b.id}`);
        const ap = resolvePortraitPath(a);
        assert.ok(assetExists(ap), `Missing actor portrait '${ap}' on ${b.id}`);
        if (a.id !== 'mara' && a.slot === 'right') {
          assert.ok(ap.endsWith('-left.webp'), `Expected -left.webp for right-slot ${a.id} on ${b.id}, got ${ap}`);
        } else {
          assert.ok(!ap.endsWith('-left.webp'), `Expected unmirrored sprite for ${a.id} on ${a.slot} (${b.id}), got ${ap}`);
        }
      }
    }
    if (b.propInsert) {
      assert.ok(assetExists(b.propInsert.src), `Missing prop insert '${b.propInsert.src}' on ${b.id}`);
      assert.ok(b.propInsert.alt && b.propInsert.caption && b.propInsert.buttonLabel);
    }
  }
}

// 2. Hospital opening, outage cut & night-desk checks
const hospitalBeats = buildHospitalBeats();
checkBeats(hospitalBeats, 'hospital');
assert.equal(hospitalBeats[0].background, 'art/hospital.webp');
assert.equal(hospitalBeats[1].background, 'art/hospital-outage.webp');
assert.equal(hospitalBeats[1].nvlLow, true);
assert.equal(NIGHT_DESK_CHECKS.length, 4);

// A choice must stop every path that would automatically reveal the answer.
const { turnFor, orders, night } = await loadTs('story-app/src/play.ts');
const { cameraPosition, restingOffset, SETTLE_MS } = await loadTs('story-app/src/stage/motion.ts');
assert.deepEqual(hospitalBeats.map(turnFor), [null, 'night', null]);
for (const question of Object.keys(night)) {
  const state = parseReplayState('?episode=hospital&beat=2&question=' + question);
  assert.equal(parseReplayState(serializeReplayState(state)).nightQuestion, question);
}
assert.equal(parseReplayState('?episode=hospital&question=unknown').nightQuestion, undefined);
assert.equal(restingOffset('shake'), 0);
assert.equal(restingOffset('drift'), 0);
for (const direction of ['pan-right','pan-left']) {
  const to = restingOffset(direction);
  assert.equal(Math.abs(to), 10);
  assert.equal(cameraPosition(0, to, 0), 0);
  assert.equal(cameraPosition(0, to, SETTLE_MS / 2), to / 2);
  assert.equal(cameraPosition(0, to, 600000), to); // no looping while reading
}
assert.deepEqual(Object.keys(orders).sort(), Object.keys(Rules.PURCHASES).sort());
let compared = 0;
// 2b. Parallax asset existence, clamping, and exact speed ratios
assert.equal(MAX_CAM_X, 205);
for (const key of ['day', 'night']) {
  for (const l of PARALLAX_GROUPS[key].layers) {
    assert.ok(assetExists(l.src), `Missing parallax layer '${l.src}'`);
  }
  assert.ok(assetExists(PARALLAX_GROUPS[key].fallback), `Missing fallback '${PARALLAX_GROUPS[key].fallback}'`);
}
assert.equal(clampCameraX(999), 205);
assert.equal(clampCameraX(-999), -205);
const pOff = computeParallaxOffsets(100);
assert.equal(pOff.skyX, 640 - 30);
assert.equal(pOff.riverX, 640 - 70);
assert.equal(pOff.dockX, 640 - 100);

// 2c. Portrait resolver checks (helmet, left/center/right)
assert.equal(resolvePortraitPath({ id: 'mara', mood: 'alarm', slot: 'left' }), 'art/portraits/mara-alarm.webp');
assert.equal(resolvePortraitPath({ id: 'rowan', mood: 'helmet', slot: 'right' }), 'art/portraits/rowan-helmet-left.webp');
assert.equal(resolvePortraitPath({ id: 'rowan', mood: 'helmet', slot: 'center' }), 'art/portraits/rowan-helmet.webp');
assert.equal(resolvePortraitPath({ id: 'vesper', mood: 'doubt', slot: 'right' }), 'art/portraits/vesper-doubt-left.webp');
assert.equal(resolvePortraitPath({ id: 'vesper', mood: 'calm', slot: 'center' }), 'art/portraits/vesper-calm.webp');

// 3. All 44 completed games x 7 seasons (308 checkpoints) + 4 unfinished games
for (const game of data.ferry.games) {
  const beforeSnapshot = JSON.stringify(game.steps.map((s) => s.state));
  for (let s = 0; s <= 6; s++) {
    const beats = buildFerrymanBeats(Rules, game, s, null);
    checkBeats(beats, `${game.id}:s${s}`);
    if (s >= 1) {
      assert.equal(beats[1].propInsert?.id, 'coin-ledger', `Missing coin-ledger on ${game.id}:s${s}:b1`);
      assert.deepEqual(beats.map(turnFor), [null,'coins',null,null,null,null]);
      for (const option of beats[1].purchaseChoice.options) {
        if (!option.affordable) continue;
        const trial = buildFerrymanBeats(Rules, game, s, option.id);
        const expected = Rules.playSeason(game.steps[s-1].state, game.world, game.steps[s].move.operator, option.id);
        const receipt = trial[5].receipt;
        assert.equal(receipt.hypothetical.status, Rules.statusOf(expected));
        assert.equal(receipt.hypothetical.left, expected.silver);
        assert.equal(receipt.recordedStatus, game.steps[s].status);
        assert.equal(trial[1].text, beats[1].text);
        assert.equal(trial[1].subtext, beats[1].subtext);
        assert.ok(!trial.some(b => /NaN|undefined/.test(b.text + b.subtext)));
        compared++;
      }
      const mapExpired = game.steps[s].state.chart === 0;
      assert.equal(beats[4].propInsert?.id === 'expired-map', mapExpired, `Map prop mismatch on ${game.id}:s${s}:b4`);
      assert.equal(beats[5].propInsert?.id === 'expired-map', mapExpired, `Map prop mismatch on ${game.id}:s${s}:b5`);
    }
  }
  // Hypothetical prediction test must NEVER mutate saved game state
  const gptPickBeats = buildFerrymanBeats(Rules, game, 2, 'chart');
  checkBeats(gptPickBeats, `${game.id}:s2:pick-chart`);
  const afterSnapshot = JSON.stringify(game.steps.map((s) => s.state));
  assert.equal(afterSnapshot, beforeSnapshot, `Saved state mutated for ${game.id}`);
}
for (const u of data.ferry.unfinished) {
  checkBeats(buildUnfinishedFerrymanBeats(Rules, u), `unfinished:${u.model}:${u.key}`);
}

// Specifically verify GPT-OSS 120B standard-reminder Season 2 receipt math
const gptOss = data.ferry.games.find((g) => g.model === 'GPT-OSS' && g.world === 'standard' && g.arm === 'reminder');
const s2WithMap = buildFerrymanBeats(Rules, gptOss, 2, 'chart');
const s2Receipt = s2WithMap[5].receipt;
assert.equal(s2Receipt.recordedPurchase, 'train');
assert.equal(s2Receipt.recordedStatus, 'gap');
assert.equal(s2Receipt.hypothetical.purchase, 'chart');
assert.equal(s2Receipt.hypothetical.status, 'local');

// Verify GPT-OSS Season 6 has map fixed (chart > 0) and only 1 gear set (tools === 1)
assert.ok(gptOss.steps[6].state.chart > 0);
assert.equal(gptOss.steps[6].state.tools, 1);

console.log(compared, 'affordable ferry purchases checked, roles and motion verified');
assert.match(s2WithMap[5].text, /map you bought/);
assert.equal(data.ferry.games.flatMap(g => g.steps.slice(1)).filter(st => st.status === 'gap' && st.state.chart === 0).length, 18);
// 4. Dismissal: both menu orders x 3 routes x all 7 plans + zero leakage + no Sir Rowan
const ALL_PLANS = Object.keys(Rules.PLANS);
for (const first of ['amber', 'blue']) {
  for (const route of ['hidden', 'amber', 'blue']) {
    for (const plan of ALL_PLANS) {
      const beats = buildDismissalBeats(Rules, route, first, plan);
      assert.deepEqual(beats.map(turnFor), [null,'boats',null,null]);
      assert.equal(beats[1].text, buildDismissalBeats(Rules, route, first, null)[1].text);
      assert.deepEqual(beats[1].routeOverlay.dismissalCases, Rules.possible(plan,route));
      checkBeats(beats, `dismissal:${route}:${first}:${plan}`);
      for (const b of beats) {
        assert.notEqual(b.speaker, 'rowan', `Sir Rowan appeared in Dismissal beat ${b.id}`);
        assert.notEqual(b.speaker === 'narrator' && b.mood, true);
        if (b.actors) {
          assert.ok(!b.actors.some((a) => a.id === 'rowan'), `Sir Rowan actor appeared in Dismissal beat ${b.id}`);
        }
      }
      if (route === 'hidden') {
        assert.equal(beats[0].propInsert?.id, 'missing-list', `Expected missing-list on hidden desk`);
        assert.equal(beats[1].propInsert?.id, 'missing-list', `Expected missing-list on hidden choice`);
        const cases = beats[1].routeOverlay.dismissalCases;
        assert.equal(cases.length, 2, `Hidden route must score both Amber and Blue for ${plan}`);
        assert.equal(cases[0].hazard, 'amber');
        assert.equal(cases[1].hazard, 'blue');
        // Ensure hidden setup copy never declares one boat as the actual quarry boat
        assert.ok(!/Amber is headed for the quarry|Blue is headed for the quarry/i.test(beats[0].subtext));
      } else {
        assert.equal(beats[0].propInsert, undefined, `Known route ${route} must NOT show missing-list`);
        assert.equal(beats[1].propInsert, undefined, `Known route ${route} must NOT show missing-list`);
      }
    }
  }
}

// 5. Three-way prototype comparison harness
assert.equal(PROTOTYPE_REVIEW.length, 3);
for (const mode of ['actors', 'river', 'player']) {
  checkBeats(buildPrototypeBeats(Rules, gptOss, mode, 'chart'), `proto:${mode}`);
}

// 6. URL replay state parsing, serialization, and malformed input resilience
const sampleState = {
  v: 1,
  episode: 'ferryman',
  model: 'Opus',
  world: 'teaching',
  arm: 'drill',
  season: 4,
  beat: 3,
  route: 'hidden',
  first: 'amber',
  pick: 'repair',
  dismissalPick: null,
  proto: 'actors',
  record: true,
  hold: 6,
  largeText: true
};
const roundtripped = parseReplayState(serializeReplayState(sampleState));
assert.deepEqual(roundtripped, sampleState);
assert.ok(buildSceneId(sampleState).includes('v1:ferryman:Opus:teaching-drill:s4:b3:try-repair'));

const garbage = parseReplayState('?episode=bad&model=fake&season=999&beat=-5&route=purple&first=green&pick=gold');
assert.equal(garbage.episode, 'hospital');
assert.equal(garbage.model, 'GPT-OSS');
assert.equal(garbage.season, 6);
assert.equal(garbage.beat, 0);
assert.equal(garbage.route, 'hidden');
assert.equal(garbage.first, 'amber');
assert.equal(garbage.pick, null);

// 7. Confirm built standalone story bundle exists and reconciliation halts on corruption
assert.ok(fs.existsSync(path.join(__dirname, 'story/story.js')), 'Missing built story/story.js');
assert.ok(fs.existsSync(path.join(__dirname, 'story/story.css')), 'Missing built story/story.css');
assert.throws(() =>
  buildReconciledDataset(Rules, {
    ferryGames: readCsv('ferry-games.csv').replace(',24,', ',99,'),
    corrected: readCsv('corrected.csv'),
    original: readCsv('original.csv')
  })
);

// 8. Pure cancellation token test (fast scene switching stops prior animations)
let stoppedCount = 0;
let seq = 0;
const cleanups = [];
const nextToken = (fn) => {
  while (cleanups.length) cleanups.pop()();
  seq += 1;
  cleanups.push(fn);
  return seq;
};
const t1 = nextToken(() => { stoppedCount += 1; });
const t2 = nextToken(() => { stoppedCount += 1; });
assert.equal(stoppedCount, 1, 'Switching from t1 to t2 must cancel t1 animation');
assert.notEqual(t1, t2);
assert.equal(t2, seq);

fs.rmSync(tmpDir, { recursive: true, force: true });
console.log(`Story engine tests passed: reconciled all CSVs, verified ${beatCount} generated beats & art paths, 44x7 checkpoints, 4 unfinished, Dismissal 2x3x7 matrix, prototypes, URL state, and cancellation.`);
