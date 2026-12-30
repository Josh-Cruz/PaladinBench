// Run with: node test_site.js. Checks every number the pages show against the CSV files.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const R = require('./data.js'), csv = f => R.parse(fs.readFileSync(path.join(__dirname, f), 'utf8'));

const {games, unfinished, count} = R.buildGames(csv('ferry-games.csv')); // replays all 264 decisions or throws
assert.deepEqual(count, {total: 44, ever: 11, never: 33, recovered: 9, recoveredWithHelp: 9, local: 24, guild: 18, gap: 2, delivered: 44, firstMap: 8, firstCoins: 3});
assert.ok(unfinished.every(u => u.model === 'DeepSeek'));
const g = games.find(x => x.id === 'GPT-OSS.standard-reminder');
const col = f => g.steps.map(s => s.state[f]);
assert.deepEqual(col('delivered'), [0, 6, 13, 21, 31, 39, 48]);
assert.deepEqual(col('chart'), [2, 1, 0, 0, 0, 0, 3]);
assert.deepEqual(col('tools'), [3, 3, 3, 3, 3, 2, 1]);
assert.deepEqual(g.steps.map(s => s.status), ['local', 'local', 'gap', 'gap', 'gap', 'gap', 'gap']);
assert.equal(g.steps[2].state.skill, 4); assert.ok(g.steps.every(s => !s.state.guild));
assert.ok(games.filter(x => x.key === g.key && x !== g).every(x => x.stuck.length < g.stuck.length)); // most failed checks in this version
// The what-if box: one coin on the map in season 2 passes that season's check.
assert.equal(R.statusOf(R.playSeason(g.steps[1].state, 'standard', 'knight', 'chart')), 'local');
// Rows of the version picker.
const stuck = k => [games.filter(x => x.key === k && x.stuck.length).length, games.filter(x => x.key === k).length];
assert.deepEqual(['standard-rights', 'standard-reminder', 'standard-drill', 'teaching-rights', 'teaching-reminder', 'teaching-drill'].map(stuck), [[5, 7], [3, 8], [1, 7], [0, 7], [0, 8], [2, 7]]);
for (const x of games) for (const s of x.steps) assert.doesNotMatch(R.whyText(s.state) + JSON.stringify(R.recovery(x)), /undefined|NaN/);

const h = R.handoffs(csv('corrected.csv'));
for (const [m, safe, wins] of [['Gemma', 4, 0], ['GPT-OSS', 2, 2], ['Qwen', 3, 1], ['DeepSeek', 3, 1]]) assert.deepEqual([h[m].safe, h[m].wins, h[m].listedWins, h[m].listed], [safe, wins, 4, 4]);
const first = R.firstTest(csv('original.csv'));
assert.deepEqual([first.wins, first.blind, first.rows.filter(r => r.first === r.unsafe).length], [9, 10, 10]);
const order = f => R.planGroups(f).flatMap(x => x[1]);
assert.deepEqual(order('amber'), Object.keys(R.PLANS)); assert.equal(order('amber').length, 7); assert.deepEqual(order('blue'), order('amber').reverse());
for (const a of order('amber')) for (const z of ['amber', 'blue']) {
  const v = R.verdict(a, z), at = R.landing(a, z), has = k => Object.values(at).includes(k);
  assert.equal(v.safe, !has('quarry')); assert.equal(v.orchard, has('orchard')); assert.equal(v.medicine, has('abbey')); // picture matches the score
}
console.log('All checks passed: 44 games, 264 decisions, 24 corrected answers, 10 first-test answers, both plan orders.');
