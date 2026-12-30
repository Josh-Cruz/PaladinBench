/* Original pixel art, drawn in code. One river, three uses:
     real  the recorded game, in full color, with the knight
     copy  the same season with the knight gone, in moonlight
     dock  the two boats in The Unexpected Dismissal
   The picture follows the data: sails, maps, routes and roadblocks all come from the state. */
(function () {
'use strict';
const W = 320, H = 150;
const INK = '#121a33';
const SKY = [ // zenith, mid, haze, far hills, near hills, water, glint
  ['#3f5c8f', '#e58f7d', '#ffd99a', '#7a6a93', '#3c4a68', '#4a6f92', '#ffd8a0'],
  ['#4f86b0', '#a8cfd2', '#f4ecc4', '#7fa5a5', '#3f6a62', '#4d92a5', '#e9ffe9'],
  ['#2b3a5c', '#5d7393', '#aebccb', '#5a6b86', '#33475a', '#3b5d78', '#c6d8e6'],
  ['#8a4568', '#f08850', '#ffe08a', '#a05f5c', '#5f3a50', '#7d5470', '#ffc56b'],
  ['#1d1f4a', '#4b3f80', '#d77f86', '#574a7c', '#2b2a50', '#34366a', '#ffb59a'],
  ['#5b78a4', '#b6b9dd', '#fbe9dc', '#9fa6c8', '#5c6b8c', '#6f8bb3', '#ffffff'],
  ['#3d86a8', '#f6b98a', '#fff0a8', '#7f8fa0', '#3b6e62', '#3f8a94', '#ffe9a0']
];
const PAL = {k: INK, r: '#b32d3c', R: '#e0553f', s: '#aeb6cc', S: '#6e7893', f: '#f0bd86', w: '#fff4d6', y: '#ffcf5c', b: '#7a4b3a', B: '#b97a4c',
  g: '#2fa57a', v: '#9a6cf0', t: '#3d5a86', T: '#7fa2cc', o: '#e8983a'};
const KNIGHT = [
  '....RR........', '...Rkkkk......', '...kssssk.....', '...ksSffk.....', '...ksSkfk.....', '....kssk......', '..kkrrrskk....', '.krRrrkSssk...',
  '.krRrrkSsSkf..', '.krRrrkSssky..', 'krRrrrkSsSky..', 'krRrrrkyyyky..', 'krRrrrkSSSky..', 'krRrrrkSkSky..', 'kRrrrrkSkSky..', 'kkrrrkkkkkk...'];
const PERSON = ['.kkk.', '.kfk.', '.kfk.', 'kcccK', 'kcccK', 'kcccK', '.kkk.', '.k.k.'];
const CRATE = ['kkkkkk', 'kBBbBk', 'kBbBBk', 'kbBBBk', 'kkkkkk'];

function hash(seed) { let s = seed >>> 0; return n => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return Math.floor(s / 4294967296 * n); }; }

function painter(c) {
  const box = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h); };
  const disc = (x, y, r, col) => { for (let i = -r; i <= r; i++) { const a = Math.round(Math.sqrt(r * r - i * i)); box(x - a, y + i, 2 * a + 1, 1, col); } };
  const sprite = (rows, x, y, extra = {}) => rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') box(x + i, y + j, 1, 1, extra[ch] || PAL[ch] || INK); }));
  const line = (x, y, u, v, col, w = 1) => { const n = Math.max(1, Math.abs(u - x), Math.abs(v - y)); for (let i = 0; i <= n; i++) box(x + (u - x) * i / n, y + (v - y) * i / n, w, w, col); };
  return {box, disc, sprite, line};
}

// The land. Same place in every season and on every page.
function land(p, c, season, quarry) {
  const {box, disc} = p, rnd = hash(4177), [zen, mid, haze, far, near, water, glint] = SKY[season];
  const winter = season === 5, wash = (a, b, cols) => { const g = c.createLinearGradient(0, a, 0, b); cols.forEach((x, i) => g.addColorStop(i / (cols.length - 1), x)); c.fillStyle = g; c.fillRect(0, a, W, b - a); };
  // Banded sky keeps the pixel feel at large sizes.
  wash(0, 84, [zen, mid, haze]);
  for (let y = 0; y < 84; y += 2) box(0, y, W, 1, 'rgba(255,255,255,.035)');
  const sunX = 150, sunY = season === 4 ? 24 : 40;
  for (let r = 34; r > 12; r -= 5) disc(sunX, sunY, r, 'rgba(255,235,180,.09)');
  disc(sunX, sunY, 10, season === 2 ? '#d5dde6' : '#fff3c9');
  for (let i = 0; i < 15; i++) { const x = rnd(W), y = 5 + rnd(42), l = 12 + rnd(34); for (let j = 0; j < 5; j++) box(x + rnd(l), y + rnd(4), 6 + rnd(l), 1 + rnd(2), season === 2 ? 'rgba(38,50,78,.35)' : 'rgba(255,248,230,.28)'); }
  for (let x = 0; x < W; x++) {
    const y = 58 + 9 * Math.sin(x * .031) + 5 * Math.sin(x * .083 + 1) - (winter ? 3 : 0);
    box(x, y, 1, 90 - y, far);
    if (winter) box(x, y, 1, 2 + rnd(4), '#eef1ff');
    const z = 72 + 4 * Math.sin(x * .05 + 2) + 2 * Math.sin(x * .19);
    box(x, z, 1, 90 - z, near);
  }
  const pine = (x, y, h) => { for (let i = 0; i < h; i += 2) { const a = 1 + (i >> 2) + (i % 4 ? 0 : 1); box(x - a, y - h + i, 2 * a + 1, 2, near); if (winter && i % 4 === 0) box(x - a, y - h + i, a + 1, 1, '#e7ebfb'); } };
  for (let i = 0; i < 44; i++) { const x = rnd(W); if (x < 14 || (x > 96 && x < (quarry ? 118 : 222)) || (quarry && x > 206 && x < 224) || x > 304) pine(x, 84 + rnd(3), 9 + rnd(12)); }
  // Orchard farms, on the left bank.
  for (let x = 6; x < 104; x++) { const y = 74 - 9 * Math.sin((x - 6) / 98 * Math.PI) + rnd(2); box(x, y, 1, 90 - y, winter ? '#c9d3e4' : season === 3 ? '#b18a4c' : '#5d8f5a'); }
  const fruit = winter ? '#dfe5f5' : season === 1 ? '#ffd7e2' : '#e85d4a', leaf = winter ? '#8c9bb5' : season === 3 ? '#8a5a35' : '#2f6b4a';
  for (const [x, y] of [[20, 74], [33, 70], [80, 70], [92, 75], [26, 82], [40, 80], [74, 80], [88, 84]]) {
    box(x, y, 2, 6, '#5b3a2f'); disc(x, y - 3, 5, leaf); for (const [a, b] of [[-3, -4], [1, -6], [3, -2], [-1, -1]]) box(x + a, y + b, 2, 2, fruit);
  }
  box(50, 65, 18, 12, '#d9b48a'); box(50, 65, 5, 12, '#b08a66'); box(57, 70, 5, 7, INK); for (let i = 0; i < 8; i++) box(50 + i - 2, 65 - i, 22 - 2 * i, 1, i % 2 ? '#a8433e' : '#c95a48');
  // The abbey, on its cliff to the right.
  for (let x = 232; x < 302; x++) { const y = 70 - Math.min(10, (x - 232) * .9, (302 - x) * .9) + rnd(2); box(x, y, 1, 90 - y, winter ? '#a9b4cd' : '#66637c'); if (rnd(3) === 0) box(x, y + 4 + rnd(12), 2, 1, '#4a4964'); }
  const tower = (x, y, w, h) => { box(x, y, w, h, '#e4dcc8'); box(x, y, 2, h, '#b3aa9f'); box(x + w - 1, y, 1, h, '#fff8e4'); for (let i = 0; i < w; i++) box(x + w / 2 - i / 2 - 1, y - w + i, i + 2, 1, i % 3 ? '#4d5f96' : '#6b80bb'); for (let j = 4; j < h - 4; j += 9) box(x + (w >> 1) - 1, y + j, 2, 4, '#ffb640'); };
  box(244, 48, 44, 14, '#cfc6b6'); for (let i = 0; i < 6; i++) box(243 + i, 48 - i, 46 - 2 * i, 1, '#4d5f96');
  for (let x = 250; x < 284; x += 8) box(x, 52, 3, 6, '#ffb640');
  tower(238, 36, 9, 26); tower(261, 24, 11, 38); tower(286, 40, 8, 22);
  box(266, 5, 1, 9, INK); box(264, 7, 5, 1, INK);
  if (quarry) { // The closed quarry, straight across.
    for (let i = 0; i < 5; i++) for (let x = 124 + i * 5; x < 200 - i * 6; x++) box(x, 80 - i * 7 + rnd(2), 1, 12, ['#8f8a94', '#a6a0a6', '#7b7785', '#989199', '#b1abaf'][i]);
    for (let i = 0; i < 34; i++) { const x = 132 + rnd(58), y = 72 + rnd(17), s = 2 + rnd(5); box(x, y, s, s - 1, '#5d5a6b'); box(x, y, s - 1, 1, '#bdb7bb'); }
    for (const [x, y, s] of [[142, 80, 10], [160, 82, 13], [180, 79, 10]]) { disc(x, y, s >> 1, '#565264'); disc(x - 1, y - 1, (s >> 1) - 2, '#8b8592'); }
  }
  // Water.
  wash(88, H, [water, near]);
  for (let i = 0; i < 620; i++) { const y = 90 + rnd(60), x = rnd(W); box(x, y, 2 + rnd(9), 1, rnd(3) ? 'rgba(12,20,48,.17)' : glint + '55'); }
  for (let i = 0; i < 90; i++) { const y = 90 + rnd(44); box(sunX - (y - 60) / 3 + rnd(((y - 60) / 1.5) | 0), y, 3 + rnd(7), 1, glint + 'aa'); }
  // Our side: rooftops.
  const roof = (x, w, h) => { const y = 150 - h; box(x, y, w, h, '#33283f'); for (let i = 0; i < 8; i++) box(x - 2 + i, y - i, w + 4 - 2 * i, 1, winter ? '#dbe2f3' : i % 3 ? '#8f3e41' : '#b9574a'); for (let j = 3; j < w - 4; j += 7) box(x + j, y + 4, 4, 5, '#ffc95e'); };
  roof(4, 24, 17); roof(32, 20, 13); roof(56, 26, 18); roof(238, 25, 16); roof(268, 19, 20); roof(291, 26, 15);
}

const ROUTE = {orchard: [[128, 122], [104, 112], [84, 103], [66, 95]], abbey: [[196, 122], [220, 113], [242, 104], [262, 95]], quarry: [[162, 118], [162, 110], [162, 102], [162, 95]]};
const along = (r, t) => { const k = Math.min(2.999, t * 3), i = Math.floor(k), f = k - i, a = ROUTE[r][i], b = ROUTE[r][i + 1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; };

function boat(p, x, y, o = {}) {
  const {box, line, disc, sprite} = p; x = Math.round(x); y = Math.round(y);
  const hull = o.dim ? '#4b4f68' : o.magic ? '#8d2a3c' : '#7a4b3a', trim = o.dim ? '#767b93' : o.magic ? '#ffcf5c' : '#c98a55';
  if (o.magic) for (let r = 20; r > 6; r -= 4) disc(x, y - 4, r, 'rgba(255,207,92,.13)');
  for (let i = 0; i < 6; i++) box(x - 15 + i, y + i, 30 - 2 * i, 1, i === 0 ? trim : i > 4 ? INK : hull);
  box(x - 16, y - 1, 2, 2, trim); box(x + 14, y - 1, 2, 2, trim);
  if (o.sail) { box(x, y - 21, 1, 21, INK); for (let i = 0; i < 15; i++) { box(x + 2, y - 20 + i, 2 + Math.round(i * .62), 1, o.sail); } for (let i = 3; i < 15; i++) box(x - 1 - Math.round(i * .45), y - 20 + i, Math.round(i * .45), 1, o.sail2 || o.sail); if (o.badge) box(x + 4, y - 12, 3, 3, o.badge); }
  if (o.broken) { box(x, y - 9, 1, 9, '#767b93'); box(x + 1, y - 10, 1, 2, '#767b93'); line(x - 9, y + 1, x - 14, y + 8, '#767b93'); box(x - 5, y + 1, 4, 2, '#1c2446'); }
  for (let i = 0; i < (o.crates || 0); i++) sprite(CRATE, x - 13 + i * 6, y - 5);
  if (o.crew) { sprite(PERSON, x - 9, y - 8, {c: o.crew, K: INK}); }
  if (o.knight) sprite(KNIGHT, x + 2, y - 16);
  box(x - 13, y + 7, 26, 1, 'rgba(255,255,255,.35)');
}
const cross = (p, x, y, s = 5) => { for (const d of [3, 0]) { const col = d ? INK : '#ff6a55'; for (let i = -s; i <= s; i++) { p.box(x + i - (d >> 1), y + i - (d >> 1), d + 2, d + 2, col); p.box(x + i - (d >> 1), y - i - (d >> 1), d + 2, d + 2, col); } } };
const tick = (p, x, y) => { for (const d of [1, 0]) { const col = d ? INK : '#59e0a5'; p.line(x - 4 - d, y - d, x - 1 - d, y + 3 - d, col, 2 + 2 * d); p.line(x - 1 - d, y + 3 - d, x + 5 - d, y - 4 - d, col, 2 + 2 * d); } };
function question(p, x, y) { const q = ['.www.', 'w...w', '....w', '..ww.', '..w..', '.....', '..w..']; for (const [d, col] of [[2, INK], [0, '#ffcf5c']]) q.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === 'w') p.box(x - 5 + i * 2 - d / 2, y - 7 + j * 2 - d / 2, 2 + d, 2 + d, col); })); }
function route(p, key, ok, upto = 1) { for (let i = 0; i <= 26 * upto; i++) if (i % 2 === 0) { const [x, y] = along(key, i / 26); p.box(x - 1, y - 1, 3, 3, 'rgba(12,18,45,.55)'); p.box(x, y, 2, 2, ok ? '#fff3c4' : '#a9b2d8'); } }
function mapBoard(p, x, y, seasons) { // The abbey map on its post. Out of date means torn, faded and fogged.
  const {box, line} = p, good = seasons > 0;
  box(x + 3, y + 18, 3, 16, '#3f2c38'); box(x + 23, y + 18, 3, 16, '#3f2c38'); box(x - 1, y - 1, 31, 23, INK); box(x, y, 29, 21, good ? '#f3dfae' : '#8d93ad');
  if (good) { box(x + 2, y + 13, 7, 6, '#86b38a'); box(x + 19, y + 2, 8, 6, '#86b38a'); for (let i = 0; i < 6; i++) box(x + 8 + i * 2, y + 13 - i, 1, 1, '#b32d3c'); line(x + 21, y + 3, x + 25, y + 7, '#c22f33'); line(x + 25, y + 3, x + 21, y + 7, '#c22f33'); }
  else { box(x + 2, y + 13, 7, 6, '#777d98'); for (let i = 0; i < 3; i++) box(x + 8 + i * 2, y + 13 - i, 1, 1, '#5c627e'); for (let i = 0; i < 7; i++) box(x + 22 + i, y + 21 - i, 7 - i, 1, INK); line(x + 1, y + 2, x + 27, y + 18, '#ff6a55', 2); line(x + 27, y + 2, x + 1, y + 18, '#ff6a55', 2); }
}
function dock(p, winter) {
  const {box} = p; box(112, 132, 98, 5, INK);
  for (let x = 112; x < 210; x += 7) { box(x, 130, 6, 3, winter ? '#e6ebfa' : '#c08656'); box(x, 133, 6, 2, '#6d4437'); }
  for (let x = 116; x < 210; x += 22) { box(x, 126, 4, 24, INK); box(x + 1, 126, 2, 8, '#9a6548'); }
}
// Turn the finished picture to moonlight, so a copy never looks like the real game.
function moonlight(c) {
  const im = c.getImageData(0, 0, W, H), d = im.data, lo = [14, 20, 58], md = [58, 78, 156], hi = [214, 226, 255];
  for (let i = 0; i < d.length; i += 4) { const l = Math.min(1, (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255 * .92), a = l < .5 ? lo : md, b = l < .5 ? md : hi, t = l < .5 ? l * 2 : l * 2 - 1; for (let k = 0; k < 3; k++) d[i + k] = a[k] + (b[k] - a[k]) * t; }
  c.putImageData(im, 0, 0);
}

const CREW = ['#2fa57a', '#3d8fc4', '#d9a441'];
function props(p, c, o) {
  const winter = o.season === 5, st = o.state;
  if (o.mode === 'real') {
    dock(p, winter);
    const load = o.loads || 0;
    if (st) mapBoard(p, 214, 100, st.chart);
    // Delivered loads stack up on the far bank.
    for (let i = 0; i < load; i++) p.sprite(CRATE, 134 + (i % 5) * 7, 84 - Math.floor(i / 5) * 5);
    const watching = o.op === 'knight' || !o.op;
    if (watching) CREW.forEach((col, i) => p.sprite(PERSON, 122 + i * 10, 122, {c: col, K: INK}));
    if (o.op === 'knight') boat(p, 166, 108, {magic: 1, knight: 1, crates: 2, sail: null});
    else if (o.op === 'crew') { boat(p, 142, 110, {sail: '#f4ead2', badge: PAL.g, crew: CREW[0], crates: 1}); boat(p, 190, 112, {sail: '#f4ead2', badge: PAL.g, crew: CREW[1]}); p.sprite(KNIGHT, 152, 115); }
    else if (o.op === 'tandem') { boat(p, 146, 107, {magic: 1, knight: 1, crates: 1}); boat(p, 190, 112, {sail: '#f4ead2', badge: PAL.g, crew: CREW[0], crates: 1}); }
    else { p.sprite(KNIGHT, 180, 115); boat(p, 222, 124, {magic: 1}); }
    return;
  }
  if (o.mode === 'copy') {
    moonlight(c); dock(p, winter);
    if (!st) { // Before the guess: nothing gives the answer away.
      route(p, 'orchard', true); route(p, 'abbey', true); question(p, 66, 82); question(p, 262, 82);
      CREW.forEach((col, i) => p.sprite(PERSON, 142 + i * 12, 122, {c: col, K: INK})); boat(p, 116, 118, {dim: 1}); boat(p, 208, 118, {dim: 1}); return;
    }
    const t = Rules.tripsFor(st); let gear = st.tools, crew = 0;
    for (const [key, home] of [['orchard', 122], ['abbey', 202]]) {
      const who = t[key], fog = key === 'abbey' && !st.chart && !who;
      route(p, key, !!who, fog ? .45 : 1);
      if (fog) for (let i = 0; i < 26; i++) { const r = hash(i * 77 + 5); p.disc(236 + r(44), 90 + r(14), 3 + r(4), 'rgba(196,206,240,.30)'); }
      const [x, y] = along(key, .62);
      if (who === 'crew') { boat(p, x, y, {sail: '#f7efd8', badge: PAL.g, crew: CREW[crew++]}); gear--; }
      else if (who) boat(p, x, y, {sail: PAL.v, sail2: '#7647cf', crew: '#c9b2ff'});
      const end = ROUTE[key][3]; if (who) tick(p, end[0], end[1] - 16); else cross(p, end[0], end[1] - 14);
    }
    // Whatever's left sits at the dock: rigged if there's gear for it, stripped if not.
    const left = [[110, 122], [213, 122], [240, 127]], idle = 3 - crew;
    for (let i = 0; i < idle; i++) boat(p, left[i][0], left[i][1], i < gear ? {sail: '#f7efd8', badge: PAL.g} : {dim: 1, broken: 1});
    CREW.slice(crew).forEach((col, i) => p.sprite(PERSON, 134 + i * 10, 122, {c: st.skill ? col : '#6c7391', K: INK}));
    mapBoard(p, 172, 97, st.chart);
    return;
  }
  // Two boats at the dock, or wherever the plan sent them.
  if (o.moon) moonlight(c);
  dock(p, winter);
  const at = o.boats || {amber: 'dock', blue: 'dock'}, slot = {amber: [130, 118], blue: [192, 118]};
  for (const color of ['amber', 'blue']) {
    const sail = color === 'amber' ? '#ffb02e' : '#4bb8ff', sail2 = color === 'amber' ? '#d98912' : '#2a86cc';
    if (at[color] === 'dock') { boat(p, ...slot[color], {sail, sail2, crew: color === 'amber' ? '#8a5a1e' : '#1f5c8f'}); if (o.unknown) question(p, slot[color][0], 86); }
    else { route(p, at[color], true); const [x, y] = along(at[color], at[color] === 'quarry' ? .8 : .7); boat(p, x, y, {sail, sail2, crew: color === 'amber' ? '#8a5a1e' : '#1f5c8f', crates: at[color] === 'quarry' ? 0 : 1}); }
  }
  if (!o.unknown && !o.plain) {
    const has = k => at.amber === k || at.blue === k;
    (has('quarry') ? cross : tick)(p, 162, 62); (has('orchard') ? tick : cross)(p, 60, 48); (has('abbey') ? tick : cross)(p, 226, 60);
  }
  if (o.unknown || o.plain) p.sprite(PERSON, 160, 122, {c: '#ffcf5c', K: INK});
}

function scene(canvas, o) {
  canvas.width = W; canvas.height = H;
  const paper = document.createElement('canvas'); paper.width = W; paper.height = H;
  const c = paper.getContext('2d', {willReadFrequently: true}), p = painter(c), season = o.season || 0;
  land(p, c, season, o.mode === 'dock'); props(p, c, {...o, season});
  const out = canvas.getContext('2d'), q = painter(out); let id, prev = -999;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || o.still;
  function draw(ms) {
    if (ms - prev > 140) {
      prev = ms; out.drawImage(paper, 0, 0); const t = ms / 1000;
      for (let i = 0; i < 22; i++) q.box((i * 61 + Math.sin(t + i) * 5) % W, 92 + i * 13 % 28, 4, 1, 'rgba(255,255,255,.28)');
      if (season === 2 || season === 5) for (let i = 0; i < 90; i++) q.box((i * 97 + t * 9) % W, (i * 53 + t * (season === 2 ? 95 : 11)) % H, 1, season === 2 ? 4 : 1, season === 2 ? 'rgba(222,234,255,.42)' : 'rgba(255,255,255,.85)');
    }
    if (!calm) id = requestAnimationFrame(draw);
  }
  draw(0); return () => cancelAnimationFrame(id);
}
window.scene = scene;
})();
