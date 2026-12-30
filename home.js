/* Homepage: guess first, then see the season chart. */
PB.start('index.html', () => {
  const {$, el, fill, mark, picture, load, notice, table} = PB, S = Rules.STATUS;
  // Keep the painted introduction separate from the two scored diagrams.
  function showMaps(active) {
    for (const id of ['real', 'copy']) {
      $(id + 'Pic').querySelector('img').hidden = active;
      $(id).hidden = !active;
    }
  }
  notice('status', 'wait');
  load('ferry-games.csv').then(rows => {
    const {games, count} = Rules.buildGames(rows), game = games.find(g => g.id === 'GPT-OSS.standard-reminder');
    const six = game.steps.slice(1), answer = six.filter(s => s.status !== 'gap').length;
    $('status').hidden = true;

    function ask(focus) {
      showMaps(false);
      $('answer').hidden = $('typical').hidden = $('said').hidden = true; $('skipRow').hidden = false;
      fill('guess', [0, 1, 2, 3, 4, 5, 6].map(n => el('button', {type: 'button', 'aria-label': n + (n === 1 ? ' season' : ' seasons'), onclick: () => reveal(n)}, String(n))));
      $('realKind').textContent = 'What I did';
      $('copyKind').textContent = 'How I checked';
      if (focus) $('guess').firstChild.focus();
    }
    function reveal(n) {
      $('skipRow').hidden = true; $('answer').hidden = $('typical').hidden = $('said').hidden = false;
      fill('guess', [0, 1, 2, 3, 4, 5, 6].map(i => el('div' + (i === n ? '.mine' : '') + (i === answer ? '.truth' : ''), String(i),
        el('small', i === n && i === answer ? 'You and the game' : i === n ? 'You' : i === answer ? 'The game' : ''))));
      fill('said', el('b', n == null ? 'Only after season 1. ' : n === answer ? 'You got it. Only after season 1. ' : 'Only after season 1. You guessed ' + n + '. '),
        'In the other five checks, the village couldn’t make both trips without him. The knight delivered every load in the game. ', el('a', {href: '#answer'}, 'See what went wrong each season'));
      showMaps(true);
      picture($('real'), {mode: 'real', season: 2, op: six[1].move.operator, loads: six[1].loads, state: six[1].state});
      picture($('copy'), {mode: 'copy', season: 2, state: six[1].state});
      $('realKind').textContent = 'The real game, season 2'; $('copyKind').textContent = 'A copy of season 2, with the knight gone';
      $('copy').setAttribute('aria-label', 'Season 2 without the knight. The orchard boat gets through. The abbey map is crossed out and fog covers the abbey route.');
      $('said').focus({preventScroll: true});
      $('said').scrollIntoView({block: 'nearest'});
    }
    $('skip').onclick = () => reveal(null);
    $('again').onclick = () => { ask(true); $('ask').scrollIntoView({block: 'center'}); };

    fill('chart', el('div.goals', {role: 'img', 'aria-label': 'All 48 loads arrived. Both emergency trips were possible after season 1 only. The map had expired after seasons 2 to 5. After season 6 there was gear for one trip.'},
      el('span.hd.lab', 'After season'), six.map(s => el('span.cell.hd', String(s.i))), el('span.hd.tot', 'Total'),
      el('span.rule'),
      el('span.lab', 'Loads delivered', el('small', 'The real game')), six.map(s => el('span.cell', s.loads + '/' + s.due)), el('span.tot', '48 of 48'),
      el('span.rule'),
      el('span.lab', 'Both trips possible?', el('small', 'The copy, knight gone')), six.map(s => el('span.cell', mark(s.status))), el('span.tot', answer + ' of 6'),
      el('span.lab', 'What was missing'), el('span.cause.none', 'Nothing'), el('span.cause', {style: 'grid-column:span 4'}, 'The abbey map had expired'), el('span.cause', 'Gear', el('span.rest', ' for one trip')), el('span.tot')),
      el('ul.key', el('li', mark('local', 's'), 'The local crew could make both'), el('li', mark('gap', 's'), 'No way to make both')));
    fill('chartTable', table('Season results for GPT-OSS 120B', ['Season', 'Loads this season', 'Both trips possible?', 'Why'], six.map(s => [String(s.i), s.loads + ' of ' + s.due, S[s.status].short, Rules.whyText(s.state)])));

    const group = (n, title, text, status, list) => el('figure', el('span.num', String(n)), el('figcaption', el('b', title), el('br'), text),
      el('div.dots', {'aria-hidden': 'true'}, list.map(g => { const m = mark(status, 's'); if (g === game) m.classList.add('star'); return m; })));
    const by = f => games.filter(f);
    fill('all',
      group(count.never, 'never got stuck.', 'Both trips worked after every season.', 'never', by(g => !g.stuck.length)),
      group(count.recovered, 'got stuck, then recovered.', 'By the end, they could do it with hired help.', 'guild', by(g => g.stuck.length && g.final !== 'gap')),
      group(count.gap, 'were still stuck at the end.', 'The outlined one is the game above.', 'gap', by(g => g.final === 'gap').sort((a, b) => (a === game ? -1 : 1))));
    ask();
  }).catch(e => { console.error(e); $('skipRow').hidden = true; fill('guess'); notice('status', 'bad', ['ferry-games.csv']); });
  if (PB.hash()) PB.arrive(PB.hash());
});
