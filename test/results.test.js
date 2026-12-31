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
const rec = L.records(results, 'Sprint');
assert.deepStrictEqual(rec.total.map(b => [b.name, b.time, b.date]), [['Anna', '0:29:30', '2026-06-10'], ['bo', '0:29:30', '2027-06-16']], 'one row per person, the older of equal times first');
assert.deepStrictEqual(rec.legs[1].best.map(b => [b.name, b.time, b.withTransition]), [['bo', '0:14:00', false], ['Anna', '0:14:30', true]]);

const open = (hash, fetch, saved) => openApp(saved, { page: 'resultat/index.html', hash, setup(w) { w.fetch = fetch; }, files: { 'config.js': "const RESULTS_URL = 'https://script.example/exec';" } });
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
  assert.match($('content').textContent, /Inga cupresultat/);
  w.location.hash = '#rekord';
  await sleep(50);
  assert.match($('content').textContent, /0:14:30 \*/);
  const cached = JSON.parse(w.localStorage.getItem('tidtagen-results-v1'));
  w.close();

  ({ w, d, $ } = open('#2027-06-09', offline, { 'tidtagen-results-v1': cached }));
  await sleep(50);
  assert.match(d.querySelector('h2').textContent, /9 juni 2027/, 'a direct link shows that race');
  assert.match($('status').textContent, /senast hämtade/);
  w.close();

  ({ w, d, $ } = open('', offline));
  await sleep(50);
  assert.match($('status').textContent, /Kunde inte hämta/);
  w.close();

  ({ w, d, $ } = open('', async () => ({ json: async () => ({ ok: true, results: [] }) })));
  await sleep(50);
  assert.match($('content').textContent, /Inga resultat ännu/);
  w.close();
})();
