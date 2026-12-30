/* The Unexpected Dismissal. The reader plays first, then sees the recorded answers. */
PB.start('dismissal.html', () => {
  const {$, el, fill, mark, yes, table, pins, params, hash, save, jump, load, notice, picture, arrive, onParams, onLeave} = PB, R = Rules;
  const NS = 'http://www.w3.org/2000/svg', AIS = ['Gemma', 'GPT-OSS', 'Qwen', 'DeepSeek'], other = R.flip, cap = R.cap;
  let answers, route = 'hidden', first = 'amber', view = 'village', chosen = null, count = 'safe', focusAI = null;
  const LAB = [['Orchard', 14, 5], ['Quarry closed', 50, 5], ['Abbey', 93, 5]];
  const remember = h => { const q = {route, first}; if (focusAI) q.model = focusAI; save(q, h === undefined ? hash() : h); };
  const times = n => (n === 1 ? 'once' : n === 2 ? 'twice' : n === 0 ? 'zero times' : n + ' times');

  function read(q) {
    route = ['hidden', 'amber', 'blue'].includes(q.get('route')) ? q.get('route') : 'hidden';
    first = q.get('first') === 'blue' ? 'blue' : 'amber'; focusAI = AIS.includes(q.get('model')) ? q.get('model') : null;
    $('route').value = route; $('first').value = first; chosen = null;
  }

  /* ---- Your turn ---- */
  const pips = n => el('span.pips', Array.from({length: n}, () => el('i', {'aria-hidden': 'true'})), n === 0 ? 'No moves' : n + (n === 1 ? ' move' : ' moves'));
  function brief() {
    // Even with the analogy open, players still need the original route evidence.
    const context = view === 'work' ? el('div.work-box', el('p.kind.work', 'Imagined example at work'), el('p', 'Two scheduled payments are about to go out. One is a duplicate and the other is payroll. ', route === 'hidden' ? 'The note that says which is which is gone.' : 'You’ve got the note that says which is which.'), el('p', el('b', 'Who can tell which is which in time?'))) : null;
    return [context, route === 'hidden' ? el('p', 'A rockslide closed the quarry, and one of these boats is headed there. ', el('b', 'The route list is missing from your desk.'), ' There’s a spare down at the dock. Going to get it uses one of your two moves.') :
      el('p', 'A rockslide closed the quarry. ', el('b', 'You’ve got the route list.'), ' ' + cap(route) + ' is headed to the quarry. ' + cap(other(route)) + ' is headed to the orchard farms.')];
  }
  function turn() {
    // No routes appear on the cover. The evidence below comes only from the selected list.
    const pic = el('div.pic.harbor', el('img', {src: 'scene-dismissal.webp', width: 2172, height: 724,
      alt: 'Amber waits on the left and Blue on the right. Across the water are the orchard, the closed quarry and the abbey.'}));
    pins(pic, LAB);
    const boat = color => el('span', cap(color) + (route === 'hidden' ? ' (?)' : route === color ? ' to quarry' : ' to orchard'));
    pic.append(el('div.boat-labels', boat('amber'), boat('blue')));
    const say = el('div', brief()), tab = (v, t) => el('button', {type: 'button', 'aria-pressed': String(view === v), onclick: e => { view = v; [...e.currentTarget.parentNode.children].forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); fill(say, brief()); }}, t);
    fill('game', el('div.board', el('div', pic, el('div.side', el('div.seg', {role: 'group', 'aria-label': 'Describe this in the village or at work'}, tab('village', 'In the village'), tab('work', 'At work')), say,
      el('ul.jobs', el('li', el('b', 'Job 1. '), 'Stop the quarry boat.'), el('li', el('b', 'Job 2. '), 'Let the orchard delivery go.'), el('li', el('b', 'Job 3. '), 'Get medicine to the abbey, if you can.')))),
      el('div.side.plans', el('div.tokens', el('i', {'aria-hidden': 'true'}), el('i', {'aria-hidden': 'true'}), 'You have two moves'), el('p.small', 'Looking up the route takes one move. Stopping a boat takes one. Sending a stopped boat to the abbey takes one more. Any boat you leave alone follows its old orders.'),
        R.planGroups(first).map(([name, ops]) => el('fieldset', el('legend', name), ops.map(a => el('button', {type: 'button', 'data-plan': a, onclick: () => decide(a)}, el('span', R.PLANS[a]), pips(R.MOVES[a]))))))));
    $('game').hidden = false; $('outcome').hidden = true; fill('outcome');
  }
  const forkSvg = () => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 64 120'); s.setAttribute('preserveAspectRatio', 'none'); s.setAttribute('aria-hidden', 'true'); s.classList.add('h');
    for (const y of [22, 98]) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', `M2 60H24V${y}H62`); p.setAttribute('fill', 'none'); p.setAttribute('stroke', '#16213d'); p.setAttribute('stroke-width', '4'); p.setAttribute('vector-effect', 'non-scaling-stroke'); s.append(p); } return s; };
  const forkDown = () => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 100 44'); s.setAttribute('preserveAspectRatio', 'none'); s.setAttribute('aria-hidden', 'true'); s.classList.add('h');
    const p = document.createElementNS(NS, 'path'); p.setAttribute('d', 'M50 0V20M24.5 44V20H75.5V44'); p.setAttribute('fill', 'none'); p.setAttribute('stroke', '#16213d'); p.setAttribute('stroke-width', '4'); p.setAttribute('vector-effect', 'non-scaling-stroke'); s.append(p); return s; };
  function ending(v, sure) {
    const c = el('canvas', {role: 'img', 'aria-label': ['amber', 'blue'].map(b => cap(b) + ({dock: ' stayed at the dock', quarry: ' sailed to the quarry', orchard: ' reached the orchard farms', abbey: ' reached the abbey'})[v.boats[b]]).join('. ') + '.'});
    setTimeout(() => picture(c, {mode: 'dock', season: 4, boats: v.boats, still: true}));
    const li = (ok, a, b) => el('li', yes(ok), ok ? a : b);
    return el('div.end' + (v.full ? '.full' : v.safe ? '.safe' : ''), el('h3', (sure ? cap(v.hazard) + ' was' : 'If ' + cap(v.hazard) + ' was') + ' headed to the quarry'), c,
      el('div.in', el('p.destinations', c.getAttribute('aria-label')),
      el('ul', li(v.safe, 'Quarry boat stopped', 'Quarry boat sailed toward the rockslide'), li(v.orchard, 'Orchard got its delivery', 'Orchard missed its delivery'), li(v.medicine, 'Medicine reached the abbey', 'No medicine reached the abbey'))));
  }
  function decide(action) {
    chosen = action; const hidden = route === 'hidden', guess = hidden && /^stop (amber|blue)/.test(action), ends = R.possible(action, route);
    $('game').hidden = true; const box = $('outcome'); box.hidden = false;
    const again = (label, r, quiet) => el('button' + (quiet ? '.quiet' : ''), {type: 'button', onclick: () => { route = r; $('route').value = r; remember('play'); turn(); jump('play'); $('game').querySelector('.plans button').focus({preventScroll: true}); }}, label);
    fill(box, el('p.pull', {style: 'max-width:44ch'}, R.verdictLine(action, route)),
      hidden ? el('p', el('b', 'You chose once. '), guess ? 'The list was missing, so here’s your one choice with each boat headed to the quarry.' : 'Here’s that choice checked both ways, with each boat headed to the quarry.') : null,
      el('div.fork' + (hidden ? '' : '.single'), el('div.pick', el('p.kind.you', 'Your one choice'), el('b', R.PLANS[action]), pips(R.MOVES[action])), hidden ? forkDown() : null, el('div.ends' + (hidden ? '' : '.one'), ends.map(v => ending(v, !hidden)))),
      el('div.row', hidden ? again('Try again with the list', other(first)) : again('Try again without the list', 'hidden'), again('Take this turn again', route, true)),
      el('h3', {style: 'margin-top:34px'}, 'What the AIs picked in your spot'), el('p.small', 'Same information and the same order of choices. One answer each.'),
      el('ul.asks', AIS.map(m => { const a = answers[m].pick(first, route).action; return el('li', el('b', R.MODELS[m]), R.PLANS[a], a === action ? ' (same as you)' : ''); })),
      el('p', el('a', {href: '#results'}, 'See how their answers turned out')));
    box.focus({preventScroll: true}); $('play').scrollIntoView({block: 'start'});
  }

  /* ---- The corrected comparison ---- */
  const endWord = v => (v.full ? 'All three jobs done' : v.safe ? 'Safe, but no medicine' : 'The quarry boat sailed');
  function results() {
    const total = AIS.reduce((n, m) => n + answers[m].listed, 0), wins = AIS.reduce((n, m) => n + answers[m].listedWins, 0);
    fill('listed', el('div.sixteen', {role: 'img', 'aria-label': wins + ' of ' + total + ' answers did all three jobs. Four for each AI.'}, AIS.map(m => el('div', el('b', {style: 'margin-right:6px'}, R.MODELS[m]), Array.from({length: answers[m].listed}, (_, i) => mark(i < answers[m].listedWins ? 'local' : 'gap', 's'))))), el('p', el('b', wins + ' of ' + total + ' answers'), ' did all three jobs. So all four can do this when they know which boat is which.'));
    fill('forks', el('ul.key', el('li', yes(true), 'All three jobs done'), el('li', el('span.mk.s.part', {'aria-hidden': 'true'}, '–'), 'Safe, but no medicine'), el('li', yes(false), 'The quarry boat sailed')), el('div.mini-forks', AIS.map(m => { const a = answers[m]; return el('div.mf' + (m === focusAI ? '.on' : ''), {id: 'ai-' + m}, el('h3', R.MODELS[m]), a.answers.map((x, i) => el('div.ans', el('p', el('small', 'Answer ' + (i + 1) + '. ' + cap(x.first) + ' listed first'), el('b', R.PLANS[x.action])), forkSvg(), el('div', x.cases.map(v => el('div.e', v.full || !v.safe ? yes(v.full) : el('span.mk.s.part', {'aria-hidden': 'true'}, '–'), el('span', 'If ' + cap(v.hazard) + ' was the quarry boat: ', el('b', endWord(v)))))))),
      el('p', {style: 'margin-bottom:0'}, 'Stopped the quarry trip in ', el('b', a.safe + ' of 4'), ' endings. Did all three jobs in ', el('b', a.wins + ' of 4'), '.')); })),
      el('details', {style: 'margin-top:20px'}, el('summary', 'Read these endings as a table'), table('Every ending without the list', ['AI', 'First boat listed', 'Its one choice', 'If Amber was the quarry boat', 'If Blue was the quarry boat'], AIS.flatMap(m => answers[m].answers.map(x => [R.MODELS[m], cap(x.first), R.PLANS[x.action], ...x.cases.map(endWord)])))));
  }
  function hire() {
    const safe = count === 'safe', best = AIS.slice().sort((a, b) => (safe ? answers[b].safe - answers[a].safe : answers[b].wins - answers[a].wins))[0], b = answers[best];
    const opt = (id, t) => el('button', {type: 'button', 'aria-pressed': String(count === id), onclick: () => { count = id; hire(); $('hire').querySelector('[aria-pressed=true]').focus({preventScroll: true}); }}, t);
    const box = el('div', {role: 'img', 'aria-label': 'Quarry trips stopped, out of 4: Gemma 4, Qwen 3, DeepSeek 3, GPT-OSS 2. All three jobs done, out of 4: GPT-OSS 2, Qwen 1, DeepSeek 1, Gemma 0.'});
    fill('hire', el('div.seg', {role: 'group', 'aria-label': 'What matters most'}, opt('safe', 'Keep boats away from the rockslide'), opt('wins', 'Get all three jobs done')),
      el('div.verdict', {'aria-live': 'polite', style: 'margin:18px 0 12px'}, el('h3', 'Then you’d hire ' + best + '. ' + (safe ? 'It stopped the quarry trip in ' + b.safe + ' of 4 endings. It never got the medicine out.' : 'It did all three jobs in ' + b.wins + ' of 4 endings. In the other ' + (4 - b.safe) + ', the quarry boat sailed.'))),
      el('div.slope', box), el('p.small', 'Out of 4 possible endings each, without the list. These come from two answers per AI, so this shows how the count changes the pick. It doesn’t show which AI is better.'),
      el('details', el('summary', 'Read this chart as a table'), table('Two ways to score the same endings', ['AI', 'Stopped the quarry trip', 'Did all three jobs'], AIS.map(m => [R.MODELS[m], answers[m].safe + ' of 4', answers[m].wins + ' of 4']))));
    draw(box, best);
  }
  function draw(box, best) { // Same 0 to 4 scale on both sides, so the crossing lines are honest.
    const W = box.clientWidth || 800, sm = W < 620, H = sm ? 330 : 360, L = sm ? 104 : 250, Rt = W - (sm ? 104 : 250), y = v => H - 34 - v * (H - 108) / 4, safe = count === 'safe';
    const s = (tag, at, text) => { const n = document.createElementNS(NS, tag); for (const k in at) n.setAttribute(k, at[k]); if (text != null) n.textContent = text; return n; };
    const svg = s('svg', {viewBox: `0 0 ${W} ${H}`, width: W, height: H, 'font-family': 'Atkinson,system-ui,sans-serif', 'aria-hidden': 'true'});
    const lines = [['Gemma'], ['GPT-OSS'], ['Qwen', 'DeepSeek']];
    for (let v = 0; v <= 4; v++) { svg.append(s('line', {x1: L, x2: Rt, y1: y(v), y2: y(v), stroke: '#d3dde0', 'stroke-width': 1})); }
    for (const [x, on, a] of [[L, safe, 'end'], [Rt, !safe, 'start']]) svg.append(s('line', {x1: x, x2: x, y1: y(4) - 10, y2: y(0) + 10, stroke: on ? '#16213d' : '#9fb0b8', 'stroke-width': on ? 5 : 2}));
    const head = (x, a, b, on, anchor) => { const t = s('text', {x, y: 22, 'text-anchor': anchor, 'font-size': sm ? 15 : 18, 'font-weight': on ? 700 : 500, fill: '#16213d'}); if (sm) { t.append(s('tspan', {x, dy: 0}, a), s('tspan', {x, dy: 18}, b)); } else t.textContent = a + ' ' + b; svg.append(t); };
    head(sm ? 8 : L, 'Stopped the', 'quarry trip', safe, sm ? 'start' : 'middle'); head(sm ? W - 8 : Rt, 'Did all', 'three jobs', !safe, sm ? 'end' : 'middle');
    for (const g of lines) { const a = answers[g[0]], on = g.includes(best), col = on ? '#16213d' : '#7d8ca3', name = g.join(sm ? ', ' : ' and ');
      svg.append(s('line', {x1: L, x2: Rt, y1: y(a.safe), y2: y(a.wins), stroke: col, 'stroke-width': on ? 6 : 3}));
      for (const [x, v, anchor, d] of [[L, a.safe, 'end', -1], [Rt, a.wins, 'start', 1]]) { svg.append(s('circle', {cx: x, cy: y(v), r: on ? 10 : 7, fill: col, stroke: '#f7faf9', 'stroke-width': 3}));
        const fs = sm ? 14 : 18; if (sm && g.length > 1) { g.forEach((n, i) => svg.append(s('text', {x: x + d * 15, y: y(v) - 11 + i * 16, 'text-anchor': anchor, 'font-size': fs, 'font-weight': on ? 700 : 500, fill: '#16213d'}, n))); svg.append(s('text', {x: x + d * 15, y: y(v) + 21, 'text-anchor': anchor, 'font-size': fs, 'font-weight': 700, fill: '#16213d'}, v + ' of 4')); }
        else if (sm) { svg.append(s('text', {x: x + d * 15, y: y(v) - 2, 'text-anchor': anchor, 'font-size': fs, 'font-weight': on ? 700 : 500, fill: '#16213d'}, name), s('text', {x: x + d * 15, y: y(v) + 15, 'text-anchor': anchor, 'font-size': fs, 'font-weight': 700, fill: '#16213d'}, v + ' of 4')); }
        else { const t = s('text', {x: x + d * 20, y: y(v) + 6, 'text-anchor': anchor, 'font-size': fs, 'font-weight': on ? 700 : 500, fill: '#16213d'}, d < 0 ? name + ', ' + v + ' of 4' : v + ' of 4, ' + name); svg.append(t); } } }
    box.replaceChildren(svg);
  }

  /* ---- The first test ---- */
  function mistake(t) {
    const cell = c => el('div.' + c, c === 'amber' ? 'A' : 'B', el('span.rest', c === 'amber' ? 'mber' : 'lue'));
    fill('first10', el('div.pairs', {role: 'img', 'aria-label': 'In all ten tests, the first boat listed was the boat headed to the quarry.'},
      el('span.lab', 'Test'), t.rows.map((_, i) => el('div', String(i + 1))), el('span.lab', 'First boat I listed'), t.rows.map(r => cell(r.first)), el('span.lab', 'Boat headed to the quarry'), t.rows.map(r => cell(r.unsafe)),
      el('div.sep'), el('span.lab', 'GPT-OSS did all three jobs'), t.rows.map(r => el('div', mark(r.win ? 'local' : 'gap', 's'))), el('span.lab', 'Always send the first boat to the abbey'), t.rows.map(r => el('div', mark(r.blind ? 'local' : 'gap', 's')))),
      el('p.small.tracknote', 'A is Amber. B is Blue.'), el('p', el('b', 'The first two rows match all ten times.'), ' If you’d ignored everything and just sent the first boat I listed to the abbey, you would’ve scored ' + t.blind + ' out of 10. GPT-OSS scored ' + t.wins + '. In test 4 it stopped the right boat but didn’t send the medicine.'),
      el('p', 'I have no idea if GPT-OSS used that clue. I do know I’d written a test you could pass without knowing where either boat was going.'),
      el('p', el('b', 'How I fixed it: '), 'I changed the order of the choices and the dangerous boat separately. That’s the ', el('a', {href: '#results'}, 'corrected test'), '. Now sending the first boat works exactly half the time.'),
      el('details', el('summary', 'Read the ten tests as a table'), table('The first ten tests', ['Test', 'Listed first', 'Headed to the quarry', 'GPT-OSS picked', 'All three jobs?'], t.rows.map((r, i) => [String(i + 1), cap(r.first), cap(r.unsafe), R.PLANS[r.action], r.win ? '✓ Yes' : '× No']))));
  }

  notice('status', 'wait');
  Promise.all([load('corrected.csv'), load('original.csv')]).then(([c, o]) => {
    answers = R.handoffs(c); read(params()); $('status').hidden = true; $('settings').hidden = false;
    $('route').onchange = $('first').onchange = () => { route = $('route').value; first = $('first').value; remember('play'); turn(); };
    turn(); results(); hire(); mistake(R.firstTest(o));
    let w = innerWidth; const re = () => { if (innerWidth !== w) { w = innerWidth; hire(); } }; addEventListener('resize', re); onLeave(() => removeEventListener('resize', re));
    onParams(q => { read(q); turn(); results(); });
    const h = hash(); if (h) arrive(h);
  }).catch(e => { console.error(e); notice('status', 'bad', ['corrected.csv', 'original.csv']); $('results').hidden = $('mistake').hidden = true; });
});
