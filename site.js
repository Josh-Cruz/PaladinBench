/* Shared page helpers. No analytics, no outside requests, nothing you pick leaves the page. */
(function () {
'use strict';
const page = document.body.dataset.page;
const $ = id => document.getElementById(id);

// el('p.small', {id:'x'}, 'text', node)
function el(spec, attrs, ...kids) {
  if (attrs != null && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = {}; }
  const [tag, ...cls] = spec.split('.'), n = document.createElement(tag || 'div');
  if (cls.length) n.className = cls.join(' ');
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k.startsWith('on')) n[k] = v; else if (v === true) n.setAttribute(k, ''); else if (v !== false && v != null) n.setAttribute(k, v);
  }
  n.append(...kids.flat(9).filter(k => k != null && k !== false)); return n;
}
const fill = (node, ...kids) => { node = typeof node === 'string' ? $(node) : node; // Each new turn replaces the previous scene. Retire its animation loop first.
  node.querySelectorAll('canvas').forEach(canvas => canvas._stop?.());
  node.replaceChildren(...kids.flat(9).filter(k => k != null && k !== false)); return node; };
const mark = (status, size) => el('span.mk.' + status + (size ? '.' + size : ''), {'aria-hidden': 'true'}, status === 'never' ? '✓' : status === 'none' ? '–' : Rules.STATUS[status].mark);
const yes = ok => el('span.mk.s.' + (ok ? 'local' : 'gap'), {'aria-hidden': 'true'}, ok ? '✓' : '×');
const table = (caption, head, rows) => el('div.scroll', {tabindex: '0', role: 'region', 'aria-label': caption}, el('table.data', el('thead', el('tr', head.map(h => el('th', {scope: 'col'}, h)))), el('tbody', rows.map(r => el('tr', r.map((c, i) => el(i ? 'td' : 'th', i ? {} : {scope: 'row'}, c)))))));
const pins = (box, list) => list.forEach(([text, x, y]) => box.append(el('span.pin', {style: (x > 85 ? 'right:1%;transform:none' : 'left:' + x + '%') + ';top:' + y + '%', 'aria-hidden': 'true'}, text)));

/* One line of buttons, one Tab stop. Arrow keys move, Enter picks. */
function roving(cells, move) {
  cells.forEach((c, i) => { c.tabIndex = c.dataset.on === '1' ? 0 : -1; c.addEventListener('keydown', e => {
    const to = move(i, e.key); if (to == null || !cells[to]) return;
    e.preventDefault(); cells.forEach(x => { x.tabIndex = -1; }); cells[to].tabIndex = 0; cells[to].focus();
  }); });
  if (cells.length && !cells.some(c => c.tabIndex === 0)) cells[0].tabIndex = 0;
}

// Keep bookmarked seasons and menu orders usable under the GitHub Pages subfolder.
let onParams = null;
const params = () => new URLSearchParams(location.search);
const hash = () => location.hash.slice(1);
function save(p, h) {
  const q = new URLSearchParams(p).toString(), tail = (q ? '?' + q : '') + (h ? '#' + h : '');
  history.replaceState(null, '', location.pathname.split('/').pop() + tail);
}
function jump(id, focus) { const t = $(id); if (!t) return; t.scrollIntoView({block: 'start'}); if (focus) { if (!t.hasAttribute('tabindex')) t.tabIndex = -1; t.focus({preventScroll: true}); } }

// Landing on a saved link: go straight there, then settle once the fonts are in.
function arrive(id) {
  const root = document.documentElement, go = () => { root.style.scrollBehavior = 'auto'; const t = $(id); if (t) t.scrollIntoView({block: 'start'}); root.style.scrollBehavior = ''; };
  requestAnimationFrame(go); const y0 = () => scrollY; let y; requestAnimationFrame(() => { y = y0(); }); document.fonts.ready.then(() => requestAnimationFrame(() => { if (y === undefined || Math.abs(scrollY - y) < 4) go(); }));
}
async function load(file) {
  const demo = params().get('demo'); // see states.html
  if (demo === 'loading') return new Promise(() => {});
  if (demo === 'error') throw Error('Demo error');
  const r = await fetch(file); if (!r.ok) throw Error('Missing ' + file); return Rules.parse(await r.text());
}
function notice(node, kind, file) {
  node = typeof node === 'string' ? $(node) : node; node.hidden = false; node.className = 'notice ' + kind;
  if (kind === 'wait') return fill(node, 'Loading the saved games…');
  fill(node, el('b', 'The saved games didn’t load.'), el('p', 'Reload the page or open the saved files below. ', file.map((f, i) => [i ? ', ' : '', el('a', {href: f}, f)]), '.'), el('button', {type: 'button', onclick: () => location.reload()}, 'Reload the page'));
}

function start(name, fn) {
  if (page === name) fn();
}
function picture(canvas, spec) { if (canvas._stop) canvas._stop(); canvas._stop = scene(canvas, spec); }

// Links that only change the saved game shouldn't reload the page.
document.addEventListener('click', e => {
  const a = e.target.closest('a[href]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey || a.hasAttribute('download')) return;
  const href = a.getAttribute('href'), m = href.match(/^([\w-]+\.html)?(\?[^#]*)?(?:#(.*))?$/);
  if (!m) return;
  const same = !m[1] || m[1] === page;
  if (same && m[2] && onParams) { e.preventDefault(); save(new URLSearchParams(m[2]), m[3]); onParams(params()); jump(m[3], true); }
});

window.PB = {$, el, fill, mark, yes, table, pins, roving, params, hash, save, jump, arrive, load, notice, start, picture,
  onParams: f => { onParams = f; }, onLeave: f => window.addEventListener('pagehide', e => { if (!e.persisted) f(); })};

// A failed script request used to leave empty charts. Wait for both shared
// scripts before starting a story, and retry a failed request once.
function script(file, retry = true) {
  return new Promise((resolve, reject) => {
    const tag = document.createElement('script');
    tag.src = file + (retry ? '' : '?retry=1');
    tag.onload = resolve;
    tag.onerror = () => retry ? resolve(script(file, false)) : reject(Error(file));
    document.head.append(tag);
  });
}
const stories = {'index.html':'home.js', 'ferryman.html':'ferryman.js', 'dismissal.html':'dismissal.js'};
if (Object.hasOwn(stories, page)) {
  Promise.all([script('data.js'), script('scene.js')]).then(() => {
    if (!window.Rules || !window.scene) throw Error('Missing replay code');
    return script(stories[page]);
  }).catch(error => {
    console.error(error);
    notice('status', 'bad', page === 'dismissal.html' ? ['corrected.csv','original.csv'] : ['ferry-games.csv']);
    for (const id of ['comparison','games','ways','results','mistake','skipRow']) {
      if ($(id) && page !== 'index.html') $(id).hidden = true;
    }
    if (page !== 'index.html' && hash()) arrive('status');
  });
}
})();
