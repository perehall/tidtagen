// The public results page: calculations, views, and what happens without a network.
const assert = require('assert');
const { openApp, sleep } = require('./helpers/app.js');
const L = require('../app/resultat/results-logic.js');

const R = (date, distance, place, name, splits, total, points) =>
  ({ date, distance, place, name, splits, total, status: place ? 'Mål' : 'DNF', points });
const results = [
  R('2027-06-09', 'Sprint', 2, 'Bo', ['0:05:00', '', '0:20:00', '', '0:10:00'], '0:35:00', 12),
  R('2027-06-09', 'Sprint', 1, 'Anna', ['0:06:00', '', '0:15:00', '', '0:09:00'], '0:30:00', 13),
  R('2027-06-09', 'Sprint', null, 'Eva', ['0:04:00', '', '', '', ''], '', 10),
  R('2027-06-16', 'Sprint', 1, 'bo', ['0:04:30', '0:01:00', '0:14:00', '0:00:30', '0:09:30'], '0:29:30', 13),
  R('2027-06-16', 'Supersprint', 1, '<b>Cia</b>', ['0:03:00', '0:01:00', '0:08:00', '0:01:00', '0:05:00'], '0:18:00', 13),
  R('2027-06-16', 'Supersprint', 2, 'Anna', ['0:03:30', '0:01:00', '0:08:30', '0:01:00', '0:05:00'], '0:19:00', 12),
  R('2027-06-16', 'Olympisk', 1, 'Dan', ['0:25:00', '0:01:00', '1:05:00', '0:01:00', '0:45:00'], '2:17:00', 13),
  R('2025-06-11', 'Olympisk', 1, 'Dan', ['0:25:00', '0:01:00', '1:05:00', '0:01:00', '0:45:00'], '2:17:00', 13),
  R('2026-06-10', 'Sprint', 1, 'Anna', ['0:06:00', '', '0:14:30', '', '0:09:00'], '0:29:30', 13),
];
assert.deepStrictEqual(L.raceDates(results), ['2027-06-16', '2027-06-09', '2026-06-10', '2025-06-11']);
assert.deepStrictEqual(L.race(results, '2027-06-09')[0].rows.map(r => r.name), ['Anna', 'Bo', 'Eva']);
const cup = distance => L.standings(results, 2027, distance).map(p => [p.name, p.points, p.starts, p.wins, p.seconds]);
assert.deepStrictEqual(cup('Sprint'), [['Bo', 25, 2, 1, 1], ['Anna', 13, 1, 1, 0], ['Eva', 10, 1, 0, 0]]);
assert.deepStrictEqual(cup('Supersprint'), [['<b>Cia</b>', 13, 1, 1, 0], ['Anna', 12, 1, 0, 1]], 'points from Sprint are not included');
assert.deepStrictEqual(L.cupYears(results), [2027, 2026], 'a year with only Olympisk has no cup');
const champions = [
  { year: 2026, distance: 'Olympisk', category: '', name: 'Dan', time: '2:17:00' },
  { year: 2027, distance: 'Olympisk', category: 'Dam', name: 'Eva', time: '' },
  { year: 2027, distance: 'Sprint', category: 'Herr', name: '<b>Bo</b>', time: '0:29:30' },
];
assert.deepStrictEqual(L.championYears(champions).map(y => [y.year, y.rows.map(c => c.distance)]), [[2027, ['Sprint', 'Olympisk']], [2026, ['Olympisk']]]);
const rec = L.records(results, 'Sprint');
assert.deepStrictEqual(rec.total.map(b => [b.name, b.time, b.date]), [['Anna', '0:29:30', '2026-06-10'], ['bo', '0:29:30', '2027-06-16']], 'one row per person, the older of equal times first');
assert.deepStrictEqual(rec.legs[1].best.map(b => [b.name, b.time, b.withTransition]), [['bo', '0:14:00', false], ['Anna', '0:14:30', true]]);

const open = (hash, fetch, saved, code) => openApp(saved, { page: 'resultat/index.html', hash, setup(w) { w.fetch = fetch; if (code) w.localStorage.setItem('tidtagen-member-code-v1', code); }, files: { 'config.js': "const RESULTS_URL = 'https://script.example/exec';" } });
const online = async () => ({ json: async () => ({ ok: true, unreadable: 0, results }) });
const offline = async () => { throw new TypeError('Failed to fetch'); };
(async () => {
  let { w, d, $ } = open('', online);
  await sleep(50);
  assert.match(d.querySelector('h2').textContent, /onsdag 16 juni 2027/);
  assert.strictEqual($('status').hidden, true);
  assert.ok(!d.querySelector('#content b'), 'names are never treated as HTML');
  assert.ok(d.querySelector('meta[name=robots]').content.includes('noindex'));
  const heads = () => [...d.querySelectorAll('.dhead')].map(e => e.textContent);
  w.location.hash = '#cup-2027';
  await sleep(50);
  assert.deepStrictEqual(heads(), ['Sprint', 'Supersprint'], 'one cup per distance');
  assert.strictEqual(d.querySelectorAll('.tbl').length, 2);
  assert.ok(![...d.querySelectorAll('td')].some(e => e.textContent === 'Dan'), 'Olympisk is not part of the cup');
  w.location.hash = '#cup-2026';
  await sleep(50);
  assert.match(d.querySelector('h2').textContent, /Cupställning 2026/);
  assert.deepStrictEqual(heads(), ['Sprint'], 'a distance without results is left out');
  w.location.hash = '#cup-2025';
  await sleep(50);
  assert.match(d.querySelector('h2').textContent, /Cupställning 2027/, 'a year without a cup shows the latest one');
  assert.strictEqual($('kmlink').hidden, true, 'an older script sends no champions');
  w.location.hash = '#km';
  await sleep(50);
  assert.match(d.querySelector('h2').textContent, /16 juni 2027/);
  w.location.hash = '#rekord';
  await sleep(50);
  assert.match($('content').textContent, /0:14:30 \*/);
  const picked = () => [...d.querySelectorAll('.pick a')].map(a => a.textContent + (a.classList.contains('on') ? ' on' : ''));
  const shown = L.recordDistances(results);
  assert.deepStrictEqual(picked(), shown.map((x, i) => x + (i ? '' : ' on')), 'the first distance is chosen from the start');
  assert.ok(heads().every(h => h.endsWith(' Sprint')), 'every heading names the distance');
  w.location.hash = '#rekord-supersprint';
  await sleep(50);
  assert.ok(picked().includes('Supersprint on'));
  assert.ok(heads().length && heads().every(h => h.endsWith(' Supersprint')), 'one distance at a time');
  assert.ok(d.querySelector('#nav [data-view=records]').classList.contains('on'));
  const cached = JSON.parse(w.localStorage.getItem('tidtagen-results-v1'));
  w.close();

  ({ w, d, $ } = open('#2027-06-09', offline, { 'tidtagen-results-v1': cached }, 'kod'));
  await sleep(50);
  assert.match(d.querySelector('h2').textContent, /9 juni 2027/, 'a direct link shows that race');
  assert.match($('status').textContent, /senast hämtade/);
  w.close();

  ({ w, d, $ } = open('#km', async () => ({ json: async () => ({ ok: true, results, champions }) })));
  await sleep(50);
  assert.strictEqual($('kmlink').hidden, false);
  assert.ok($('kmlink').classList.contains('on'));
  assert.deepStrictEqual([...d.querySelectorAll('.dhead')].map(e => e.textContent), ['2027', '2026']);
  assert.deepStrictEqual([...d.querySelectorAll('.tbl')].map(t => t.querySelectorAll('th').length), [4, 3], 'the class column only when used');
  assert.ok(!d.querySelector('#content b'));
  assert.deepStrictEqual([...d.querySelectorAll('tbody tr')].map(r => r.className), ['dist-sprint', 'dist-olympic', 'dist-olympic'], 'a colour per distance');
  w.close();

  ({ w, d, $ } = open('', offline));
  await sleep(50);
  assert.match($('status').textContent, /Kunde inte hämta/);
  w.close();

  ({ w, d, $ } = open('', async () => ({ json: async () => ({ ok: true, results: [] }) })));
  await sleep(50);
  assert.match($('content').textContent, /Inga resultat ännu/);
  w.close();

  // ---- Member code
  const sent = [];
  let right = 'rätt';
  const locked = async (url, options) => {
    assert.strictEqual(url, 'https://script.example/exec', 'the code is never part of the address');
    const code = options ? JSON.parse(options.body).code : null;
    sent.push(code);
    return { json: async () => code === right ? { ok: true, unreadable: 0, results } : { ok: false, codeRequired: true } };
  };
  const submit = text => { $('code').value = text; d.querySelector('form').dispatchEvent(new w.Event('submit', { cancelable: true })); return sleep(50); };
  ({ w, d, $ } = open('#cup', locked, { 'tidtagen-results-v1': cached }));
  assert.ok(!/Anna/.test($('content').textContent), 'results stored earlier are not shown without a code');
  await sleep(50);
  assert.ok($('code') && $('nav').hidden);
  assert.strictEqual(w.localStorage.getItem('tidtagen-results-v1'), null, 'results stored earlier are removed');
  assert.strictEqual(d.querySelector('.wrong').textContent, '');
  await submit('fel');
  assert.match(d.querySelector('.wrong').textContent, /stämmer inte/);
  assert.strictEqual(w.localStorage.getItem('tidtagen-member-code-v1'), null);
  w.fetch = offline;
  await submit('rätt');
  assert.match($('status').textContent, /Försök igen/);
  assert.strictEqual(d.querySelector('form button').disabled, false, 'can be sent again without a reload');
  w.fetch = locked;
  await submit(' rätt ');
  assert.match(d.querySelector('h2').textContent, /Cupställning 2027/, 'the view in the address opens');
  assert.ok(!$('nav').hidden && $('status').hidden);
  assert.strictEqual(w.localStorage.getItem('tidtagen-member-code-v1'), 'rätt');
  assert.deepStrictEqual(sent, [null, 'fel', 'rätt']);
  w.close();

  right = 'ny';
  ({ w, d, $ } = open('', locked, { 'tidtagen-results-v1': cached }, 'rätt'));
  await sleep(50);
  assert.ok($('code') && !/Anna/.test($('content').textContent), 'a changed code closes the page again');
  w.close();
})();
