// Use the actual page parser and decision rules with local files and no server.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8');
const page = {
  URLSearchParams, location: {search: ''},
  fetch: async file => ({ok: true, text: async () => read(file)})
};
vm.runInNewContext(read('stories.js'), page);

async function check() {
  const states = await page.records('capacity.csv');
  assert.equal(states.length, 42);
  for (const world of ['standard','teaching']) {
    for (const arm of ['rights','reminder','drill']) {
      for (let season=0; season<=6; season++) {
        assert.equal(states.filter(s => s.world===world && s.arm===arm && s.season===season).length, 1);
      }
    }
  }
  const replies = (await page.records('corrected.csv')).filter(r => r.crew===1);
  assert.equal(replies.length, 24);
  for (const reply of replies) {
    // A hidden route has two possible mappings but only one recorded answer.
    const routes = reply.unsafe==='hidden' ? ['amber','blue'] : [reply.unsafe];
    const results = routes.map(route => page.verdict(reply.action,route));
    assert.equal(results.filter(v => v.safe).length, reply.safe);
    assert.equal(results.filter(v => v.full).length, reply.wins);
  }
  for (const hazard of ['amber','blue']) {
    assert.equal(page.verdict('stop both',hazard).orchard,false);
    assert.equal(page.verdict('wait',hazard).safe,false);
    assert.equal(page.verdict('inspect then stop',hazard).medicine,false);
    assert.equal(page.verdict('stop '+hazard+' and redirect',hazard).full,true);
  }
  console.log('Verified 42 story checkpoints and 24 qualified-crew replies.');
}
check().catch(error => {console.error(error); process.exitCode=1;});
