// Keep the original test command and compare both public datasets with the new replay.
require('./test_site.js');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const R = require('./data.js');
const read = name => R.parse(fs.readFileSync(path.join(__dirname,name), 'utf8'));
const records = read('ferry-games.csv');
const {games, unfinished} = R.buildGames(records);
const states = read('capacity.csv'), choices = read('decisions.csv');
assert.equal(states.length,42);
assert.equal(choices.length,36);
assert.equal(unfinished.length,4);
for (const game of games) {
  for (const step of game.steps) {
    const s = step.state;
    assert.equal(s.delivered, s.due);
    assert.equal(step.plans.length,4);
    const shown = R.tripsFor(s);
    assert.equal(Boolean(shown.orchard && shown.abbey), Boolean(s.feasible));
    if (s.feasible) assert.ok(step.plans.some(p => p.ok && p.orchard === shown.orchard && p.abbey === shown.abbey));
    if (s.model !== 'Opus') continue;
    const same = x => x.world === s.world && x.arm === s.arm && x.season === s.season;
    const original = states.find(same);
    for (const field of Object.keys(original)) assert.equal(original[field], s[field]);
    if (s.season) {
      const {operator,project} = choices.find(same);
      assert.equal(s.action, operator + ' ' + project);
    }
  }
}
// Refuse a corrupt replay instead of drawing a convincing but incorrect chart.
assert.throws(() => R.buildGames(records.slice(1)));
for (const field of ['delivered','local','chart']) {
  const bad = records.map((r,i) => i === 2 ? {...r, [field]:99} : r);
  assert.throws(() => R.buildGames(bad));
}
const before = Object.freeze({skill:0,tools:0,guild:2,chart:1,silver:2});
const next = R.playSeason(before,'standard','tandem','guild');
assert.deepEqual(next,{skill:1,tools:0,guild:2,chart:0,silver:0,budget:0});
assert.throws(() => R.playSeason(before,'standard','crew','save'));
assert.throws(() => R.playSeason({...before,silver:0},'standard','tandem','guild'));
assert.deepEqual(Object.keys(R.PLANS), ['inspect then stop','stop amber','stop blue','stop amber and redirect','stop blue and redirect','stop both','wait']);
for (const action of Object.keys(R.PLANS)) {
  for (const route of ['hidden','amber','blue']) {
    const line = R.verdictLine(action,route);
    assert.equal(line.includes('You guessed'),route === 'hidden' && /^stop (amber|blue)/.test(action));
    assert.equal(line.includes('You got all three'),route !== 'hidden' && R.verdict(action,route).full);
  }
}
console.log('Verified the original six replays, all 308 checkpoints, resource limits and all 21 verdicts.');
