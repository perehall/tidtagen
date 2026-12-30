// The user interface. Uses logic.js, archive.js, effects.js and icons.js. All visible text is in Swedish.
const STATE_KEY = 'tidtagen-race-v1';
const TAP_GUARD = 2000;   // guards against double taps on the same name
const PASS_GUARD = 600;   // guards against double taps on PASSAGE

const KIND = {
  swim: { label: 'Simmar', color: 's0' },
  transition: { label: 'Växlar', color: 's4' },
  bike: { label: 'Cyklar', color: 's1' },
  run: { label: 'Springer', color: 's2' },
  done: { label: 'I mål', color: 's5' },
  dnf: { label: 'DNF', color: 's3' },
};
const ERR = {
  inactive: 'Personen är inte med',
  notstarted: 'Racet har inte startat',
  done: 'Redan i mål',
  nopending: 'Tiden finns inte kvar',
  dnf: 'Har brutit (DNF). Ta bort DNF via DNF-knappen.',
};

const S = restoreState(readSaved());
// Screen-only state that should not survive a reload.
const view = { tab: 't', pendingId: null, dnfMode: false, kind: null, dist: null, flash: null, wasDone: false };
const lastTap = {};
let lastPass = 0;

const running = () => S.start != null;
const allDone = () => doneAt(S) != null;
const sinceStart = t => fmt(t - S.start);

function readSaved() {
  try { return localStorage.getItem(STATE_KEY); } catch (e) { return null; }
}
function save() {
  try { localStorage.setItem(STATE_KEY, JSON.stringify(S)); } catch (e) { toast('Telefonen kunde inte spara. Stäng inte appen.'); }
}
function commit() { save(); renderAll(); }

// ---- Building blocks
const $ = id => document.getElementById(id);
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function button(label, onclick, cls) {
  const b = el('button', cls, label);
  b.onclick = onclick;
  return b;
}
function icon(name, cls) {
  const e = el('span', cls);
  e.innerHTML = ICON[name]; // our own static strings
  return e;
}
function onEnter(input, action) {
  input.addEventListener('keydown', e => { if (e.key === 'Enter') action(); });
}
function field(placeholder, value = '', type = 'text') {
  const i = el('input');
  Object.assign(i, { type, placeholder, value, autocomplete: 'off' });
  return i;
}
function switchRow(label, checked) {
  const row = el('label', 'opt'), input = el('input', 'sw');
  input.type = 'checkbox';
  input.checked = checked;
  row.append(el('span', null, label), input);
  return { row, input };
}
function rowOf(cls, ...children) {
  const r = el('div', cls);
  r.append(...children);
  return r;
}

let toastTimer;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 2400);
}
// The first tap asks, a second tap within 2.5 seconds performs the action.
const armed = new WeakMap();
function confirmTap(btn, question, action) {
  const cancel = armed.get(btn);
  if (cancel) { cancel(); action(); return; }
  const label = btn.textContent;
  const reset = () => { clearTimeout(timer); armed.delete(btn); btn.textContent = label; btn.style.color = ''; };
  const timer = setTimeout(reset, 2500);
  armed.set(btn, reset);
  btn.textContent = question;
  btn.style.color = 'var(--danger)';
}

// ---- Bottom sheet
let sheetOpen = false;
function openSheet(build) {
  const body = $('sheetbody'), wrap = $('sheetwrap');
  body.textContent = '';
  build(body);
  sheetOpen = true;
  wrap.hidden = false;
  // Two frames, so that the browser has time to paint the initial position before the animation.
  requestAnimationFrame(() => requestAnimationFrame(() => { if (sheetOpen) wrap.classList.add('open'); }));
}
function closeSheet() {
  sheetOpen = false;
  $('sheetwrap').classList.remove('open');
  setTimeout(() => { if (!sheetOpen) $('sheetwrap').hidden = true; }, 300);
}
const closeButton = (label = 'Stäng') => button(label, closeSheet);

async function copyOut(text, okMsg) {
  try {
    await navigator.clipboard.writeText(text);
    toast(okMsg);
  } catch (e) { openManualCopy(text); }
}
function openManualCopy(text) {
  openSheet(b => {
    const t = el('textarea', 'manual');
    t.readOnly = true;
    t.value = text;
    b.append(el('h2', null, 'Kopiera texten'), t, closeButton());
    setTimeout(() => { t.focus(); t.select(); }, 60);
  });
}

// ---- Participant tiles
let live = [];       // status lines counting up while the leg is in progress
let shownKinds = {}; // kinds from the previous render, for the colour transition

function renderGrid() {
  const grid = $('grid'), kinds = {};
  live = [];
  grid.textContent = '';
  S.names.forEach(x => {
    kinds[x.n] = x.on ? stageOf(S, x.n).kind : null;
    if (running() && view.dist && x.d !== view.dist) return;
    if (running() && view.kind && kinds[x.n] !== view.kind) return;
    grid.append(running() ? raceTile(x, kinds[x.n]) : setupTile(x));
  });
  shownKinds = kinds;
  view.flash = null;
  if (!S.names.length) grid.append(el('p', 'hint', 'Inga namn ännu. Lägg till deltagare nedan.'));
  else if (!grid.childNodes.length) grid.append(el('p', 'hint', 'Ingen i den gruppen just nu. Tryck på Alla för att visa alla.'));
}
function tile(x, cls, iconName, status) {
  const b = button(null, () => tapName(x), 'tile ' + cls);
  b.append(icon(iconName, 'ic'), rowOf('tx', el('span', 'nm', x.n), status));
  return b;
}
function setupTile(x) {
  const status = el('span', 'st', x.on ? null : 'Inte med');
  if (x.on) {
    const pill = button(distName(S, x.d), e => { e.stopPropagation(); cycleDist(x); }, 'dpill');
    pill.setAttribute('aria-label', 'Byt distans för ' + x.n);
    status.append(pill);
  }
  const b = tile(x, x.on ? 's0' : 'off', x.on ? 'on' : 'off', status);
  const remove = button('×', e => {
    e.stopPropagation();
    confirmTap(remove, '?', () => { S.names = S.names.filter(v => v !== x); commit(); });
  }, 'x');
  remove.setAttribute('aria-label', 'Ta bort ' + x.n);
  b.append(remove);
  return b;
}
function raceTile(x, kind) {
  if (!x.on) return tile(x, 'off', 'off', el('span', 'st', 'Inte med'));
  const status = el('span', 'st', KIND[kind].label), dnf = dnfOf(S, x.n);
  if (dnf) status.textContent = 'DNF · ' + KIND[dnf.k].label + ' ' + sinceStart(dnf.t);
  else if (kind === 'done') status.textContent = 'I mål ' + sinceStart(evTime(S, x.n, 'finish'));
  else live.push({ status, name: x.n, label: KIND[kind].label });

  const b = tile(x, KIND[kind].color, kind, status);
  b.classList.toggle('dnf', kind === 'dnf');
  b.classList.toggle('dm', view.dnfMode && kind !== 'done');
  if (activeDists(S).length > 1) b.append(el('span', 'dcode', shortOf(distName(S, x.d))));
  const before = shownKinds[x.n];
  if (before && before !== kind) {
    b.classList.add('morph');
    b.style.setProperty('--from', 'var(--' + KIND[before].color + ')');
  }
  if (x.n === view.flash) {
    b.classList.add('pop');
    b.append(icon('ok', 'okb'));
  }
  return b;
}
function cycleDist(x) {
  const i = S.dists.findIndex(d => d.id === x.d);
  x.d = S.lastDist = S.dists[(i + 1) % S.dists.length].id;
  commit();
}

// ---- Tapping a name
function tapName(x) {
  if (!running()) { x.on = !x.on; commit(); Effects.select(); }
  else if (view.dnfMode) toggleDnf(x);
  else if (x.on) stamp(x);
}
function toggleDnf(x) {
  const d = dnfOf(S, x.n), r = d ? null : recordDnf(S, x.n, Date.now());
  if (r && r.err) { toast(x.n + ': ' + ERR[r.err]); return; }
  if (d) S.dnf = S.dnf.filter(v => v !== d);
  view.dnfMode = false;
  commit();
  if (d) { toast(x.n + ': DNF borttagen'); return; }
  Effects.dnf();
  toast(x.n + ' – DNF ' + sinceStart(r.d.t));
}
function stamp(x) {
  const now = Date.now(), naming = view.pendingId != null;
  if (!naming && now - (lastTap[x.n] || 0) < TAP_GUARD) return;
  const r = naming ? assignPending(S, view.pendingId, x.n) : recordAt(S, x.n, now);
  if (r.err) { toast(x.n + ': ' + stampError(r)); return; }
  if (naming) view.pendingId = null; else lastTap[x.n] = now;
  view.flash = x.n;
  commit();
  if (r.ev.p === 'finish') Effects.finish(); else Effects.tap();
  toast(x.n + ' – ' + LABEL[r.ev.p] + ' ' + sinceStart(r.ev.t));
}
function stampError(r) {
  if (r.err === 'early') return 'tiden är före förra mätpunkten (' + sinceStart(r.limit) + ')';
  if (r.err === 'late') return 'tiden är efter nästa mätpunkt (' + sinceStart(r.limit) + '). Ta bort den i loggen först.';
  return ERR[r.err];
}

// ---- Filters
// Drops selections that are no longer visible on the screen.
function pruneView() {
  const dists = activeDists(S), kinds = activeNames(S).map(x => stageOf(S, x.n).kind);
  if (!running()) view.kind = null;
  if (!running() || dists.length < 2 || !dists.includes(view.dist)) view.dist = null;
  if (view.kind === 'dnf' && !kinds.includes('dnf')) view.kind = null;
  if (!S.pending.some(p => p.id === view.pendingId)) view.pendingId = null;
}
function renderCounts() {
  const box = $('counts');
  box.textContent = '';
  if (!running()) return;
  const names = activeNames(S).filter(x => !view.dist || x.d === view.dist);
  const count = kind => names.filter(x => stageOf(S, x.n).kind === kind).length;
  const add = (label, kind) => {
    const on = view.kind === kind;
    const b = button(null, () => { view.kind = on ? null : kind; renderAll(); }, 'cnt' + (kind ? '' : ' all') + (on ? ' on' : ''));
    b.setAttribute('aria-pressed', String(on));
    if (kind) { b.append(icon(kind)); b.style.background = 'var(--' + KIND[kind].color + ')'; }
    b.append(label);
    box.append(b);
  };
  add('Alla ' + names.length, null);
  Object.keys(KIND).forEach(kind => {
    if (kind === 'transition' && !S.trans || kind === 'dnf' && !count('dnf')) return;
    add(KIND[kind].label + ' ' + count(kind), kind);
  });
}
function renderDistFilter() {
  const box = $('dist'), ids = activeDists(S);
  box.textContent = '';
  box.hidden = !running() || ids.length < 2;
  if (box.hidden) return;
  const add = (label, id) => box.append(button(label, () => { view.dist = id; renderAll(); }, 'chip' + (view.dist === id ? ' on' : '')));
  add('Alla distanser', null);
  ids.forEach(id => add(distName(S, id) + ' ' + activeNames(S).filter(x => x.d === id).length, id));
}

// ---- Unnamed passages, and the log
function renderPending() {
  const list = $('pend');
  list.textContent = '';
  $('pendbox').hidden = !running() || !S.pending.length;
  $('pendhint').textContent = view.pendingId != null ? 'Tryck nu på rätt namn nedan.' : 'Tider utan namn. Tryck Namnge och sedan på personens namn.';
  S.pending.slice().sort((a, b) => a.t - b.t).forEach(p => {
    const selected = p.id === view.pendingId;
    const name = button(selected ? 'Avbryt' : 'Namnge', () => {
      view.pendingId = selected ? null : p.id;
      view.dnfMode = false;
      renderAll();
    });
    const remove = button('Ta bort', () => confirmTap(remove, 'Säker?', () => { S.pending = S.pending.filter(v => v !== p); commit(); }));
    list.append(rowOf('trow' + (selected ? ' sel' : ''), el('span', 'tm', sinceStart(p.t)), el('span', 'who muted', 'Ej namngiven'), name, remove));
  });
}
function renderLog() {
  const log = $('log');
  log.textContent = '';
  const items = [
    ...S.events.map(e => ({ list: 'events', item: e, label: LABEL[e.p] })),
    ...S.dnf.map(d => ({ list: 'dnf', item: d, label: 'DNF' })),
  ].sort((a, b) => b.item.t - a.item.t);
  if (!items.length) log.append(el('p', 'hint', 'Inga tider ännu.'));
  items.forEach(({ list, item, label }) => {
    const remove = button('Ta bort', () => confirmTap(remove, 'Säker?', () => { S[list] = S[list].filter(v => v !== item); commit(); }));
    log.append(rowOf('trow lrow', el('span', 'tm', sinceStart(item.t)), el('span', 'who', item.n), el('span', 'pt', label), remove));
  });
}

// ---- Results
function summaryEl() {
  const box = el('div'), groups = activeDists(S);
  groups.forEach(id => {
    const sm = summary(S, id);
    if (!sm.fin.length) return;
    if (groups.length > 1) box.append(el('div', 'dhead', distName(S, id)));
    box.append(el('div', 'sumhead', sm.fin.length + ' av ' + sm.total + ' i mål' + (sm.dnf.length ? ' · ' + sm.dnf.length + ' DNF' : '')));
    const podium = [1, 0, 2].filter(i => sm.fin[i]).map(i => rowOf('pcol p' + (i + 1),
      el('div', 'pname', sm.fin[i].name), el('div', 'ptime', fmt(sm.fin[i].total)), el('div', 'pbar', i + 1)));
    const fastest = sm.fastest.map(f => rowOf('fcard',
      icon(f.kind, 'fic'), el('div', 'fn', f.name), el('div', 'ft', f.label + ' ' + fmtLeg(f.ms))));
    box.append(rowOf('podium', ...podium), el('div', 'sec', 'Snabbast per del'), rowOf('fast', ...fastest));
  });
  return box;
}
function resultTable(distId) {
  const table = el('table', 'tbl'), row = (tag, cells) => {
    const tr = el('tr');
    cells.forEach(([text, cls]) => tr.append(el(tag, cls, text)));
    table.append(tr);
  };
  row('th', [['Plac'], ['Namn'], ['Totalt', 'tot'], ...courseOf(S).map(leg => [leg.name])]);
  buildRows(S, distId).forEach((r, i) => {
    const done = r.total != null, dnf = !done && r.dnf;
    row('td', [[done ? i + 1 : dnf ? 'DNF' : ''], [r.name], [dnf ? 'DNF' : fmt(r.total), dnf ? 'tot dnf' : 'tot'], ...r.sp.map(v => [fmt(v)])]);
  });
  return rowOf('tblwrap', table);
}
function renderResults() {
  const groups = activeDists(S);
  $('summary').replaceChildren(summaryEl());
  $('restables').replaceChildren(...groups.flatMap(id =>
    (groups.length > 1 ? [el('div', 'dhead', distName(S, id))] : []).concat(resultTable(id))));
  $('reshint').textContent = S.trans ? 'Delsträckor: Sim, T1, Cykel, T2 och Löp.' : 'Delsträckorna inkluderar växlingarna: Sim+T1, Cykel+T2 och Löp.';
}
function copyPost() {
  if (!summary(S).fin.length) { toast('Ingen är i mål än'); return; }
  const date = new Date(S.start).toLocaleDateString('sv-SE', { day: 'numeric', month: 'long' });
  // The public results page lives next to the app and shows what has been archived.
  const link = new URL('resultat/#' + isoDate(S.start), location.href);
  copyOut(shareText(S, date) + (archive.isConnected() ? '\n\nAlla resultat: ' + link : ''), 'Inlägget är kopierat');
}
function copyRows() {
  const a = toArchive(S);
  if (!a.rows.length) { toast('Ingen är i mål eller DNF än'); return; }
  copyOut(a.tsv, a.skipped ? 'Kopierat. ' + a.skipped + ' saknar måltid och är inte med.' : 'Kopierat. Klistra in längst ned i fliken Resultat.');
}
function downloadCsv() {
  const url = URL.createObjectURL(new Blob([toCSV(S)], { type: 'text/csv;charset=utf-8' }));
  const a = el('a');
  a.href = url;
  a.download = 'tidtagen-' + isoDate(running() ? S.start : Date.now()) + '.csv';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// ---- Archive
const archive = createArchive({
  onChange: () => renderArchive(),
  onSaved(id, added) {
    if (String(S.start) === id) { S.arch = { id, at: Date.now(), n: added }; save(); }
    toast('Sparad i arkivet');
  },
  onLocked: toast,
});
function saveToArchive() {
  if (!archive.isConnected()) { openArchiveSettings(); return; }
  if (!running()) return;
  const a = toArchive(S);
  if (!a.rows.length) { toast('Ingen är i mål eller DNF än'); return; }
  if (a.skipped) toast(a.skipped + ' saknar måltid och är inte med');
  try { archive.save(String(S.start), a.rows); } catch (e) { toast('Telefonen kunde inte lägga resultatet i kön.'); }
}
function renderArchive() {
  const { busy, error, waiting } = archive.status(), connected = archive.isConnected();
  let text = '';
  if (!connected) text = 'Arkivet är inte kopplat. Tryck Arkivinställningar för att koppla Kalkylen.';
  else if (busy) text = 'Sparar i arkivet...';
  else if (waiting) text = 'Väntar på att sparas i arkivet.' + (error ? ' ' + error + ' Försöker igen om en stund.' : '');
  else if (running() && S.arch && S.arch.id === String(S.start)) {
    text = 'Sparad i arkivet kl. ' + new Date(S.arch.at).toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' }) + ' (' + S.arch.n + ' rader).';
  }
  $('archivestatus').textContent = text;
  $('archivebtn').textContent = !connected ? 'Koppla arkivet' : waiting && !busy ? 'Försök spara igen' : 'Spara i arkivet';
}
function openArchiveSettings() {
  openSheet(b => {
    const c = archive.config();
    const url = field('Webbadress till skriptet (https://script.google.com/...)', c.url, 'url');
    const token = field('Arkivnyckel', c.token);
    [url, token].forEach(i => i.setAttribute('autocapitalize', 'off'));
    const auto = switchRow('Spara automatiskt när alla är i mål', c.auto), msg = el('p', 'hint');
    const entered = () => ({ url: url.value.trim(), token: token.value.trim(), auto: auto.input.checked });
    const saveBtn = button('Spara', () => { archive.setConfig(entered()); closeSheet(); renderArchive(); archive.flush(); }, 'primary');
    const testBtn = button('Testa anslutningen', async () => {
      if (!archive.isValidUrl(entered().url)) { msg.textContent = 'Ange adressen först. Den ska börja med https://'; return; }
      msg.textContent = 'Testar...';
      const r = await archive.test(entered());
      msg.textContent = r.error || 'Ansluten till "' + r.file + '". Tryck Spara.';
    });
    b.append(el('h2', null, 'Arkiv'),
      el('p', 'hint', 'Adressen och nyckeln får ni när skriptet i Kalkylen är publicerat. Se README. Sparas bara på den här enheten.'),
      rowOf('srow', url), rowOf('srow', token), auto.row, msg, rowOf('sheetact', saveBtn, testBtn, closeButton()));
  });
}

// ---- Other sheets
function openFinish() {
  openSheet(b => {
    const result = summaryEl();
    b.append(el('h2', 'okh', 'Alla klara'), result);
    if (!result.childNodes.length) b.append(el('p', 'sub', 'Ingen kom i mål.'));
    b.append(rowOf('sheetact',
      button('Kopiera resultatinlägg', copyPost, 'primary'),
      button('Se alla resultat', () => { closeSheet(); setTab('r'); }),
      closeButton()));
  });
}
function openMore() {
  openSheet(b => {
    const input = field('Lägg till deltagare');
    const add = () => { const n = addName(input.value); if (n) { toast(n + ' tillagd'); input.value = ''; } };
    onEnter(input, add);
    const sound = switchRow('Ljud', !S.mute);
    sound.input.onchange = () => { S.mute = !sound.input.checked; commit(); Effects.tap(); };
    b.append(el('h2', null, 'Mer'), rowOf('srow', input, button('Lägg till', add, 'primary')), sound.row, rowOf('sheetact', closeButton()));
  });
}
function openDists() {
  openSheet(b => {
    const list = el('div'), input = field('Ny distans, t.ex. Olympisk');
    const draw = () => list.replaceChildren(...S.dists.map(d => distRow(d, draw)));
    const add = () => { if (addDist(input.value)) { input.value = ''; draw(); } };
    onEnter(input, add);
    draw();
    b.append(el('h2', null, 'Distanser'), el('p', 'sub', 'Alla startar samtidigt. Resultat, pall och placering räknas per distans.'),
      list, rowOf('srow', input, button('Lägg till', add, 'primary')), rowOf('sheetact', closeButton('Klar')));
  });
}
function distRow(d, redraw) {
  const input = field('', d.name);
  input.onchange = () => {
    d.name = input.value = input.value.trim() || d.name;
    commit();
  };
  const remove = button('Ta bort', () => confirmTap(remove, 'Säker?', () => {
    S.dists = S.dists.filter(v => v !== d);
    const first = S.dists[0].id;
    S.names.forEach(x => { if (x.d === d.id) x.d = first; });
    if (S.lastDist === d.id) S.lastDist = first;
    commit();
    redraw();
  }), 'danger');
  remove.disabled = S.dists.length < 2;
  return rowOf('srow', input, remove);
}
function addDist(value) {
  const name = value.trim();
  if (!name) return false;
  if (S.dists.some(d => d.name.toLowerCase() === name.toLowerCase())) { toast('Distansen finns redan'); return false; }
  let k = 1;
  while (S.dists.some(d => d.id === 'd' + k)) k++;
  S.dists.push({ id: 'd' + k, name });
  commit();
  return true;
}
// Returns the name if it was added, otherwise empty text.
function addName(value) {
  const n = value.trim();
  if (!n) return '';
  if (S.names.some(x => x.n.toLowerCase() === n.toLowerCase())) { toast('Namnet finns redan'); return ''; }
  S.names.push({ n, on: true, d: S.lastDist });
  commit();
  return n;
}

// ---- Header, action row, tabs
function renderHeader() {
  const run = running(), names = activeNames(S);
  $('undobtn').hidden = $('morebtn').hidden = !run;
  $('undobtn').disabled = !S.events.length && !S.pending.length && !S.dnf.length;
  $('transopt').hidden = $('distopt').hidden = $('addrow').hidden = run;
  $('trans').checked = S.trans;
  $('distsum').textContent = S.dists.map(d => d.name + ' ' + names.filter(x => x.d === d.id).length).join(' · ');

  const clear = names.filter(x => ['done', 'dnf'].includes(stageOf(S, x.n).kind)).length;
  $('clocknote').textContent = !run ? names.length + ' deltagare' : allDone() ? 'Alla klara' : clear + ' av ' + names.length + ' klara';
  $('clocknote').classList.toggle('ok', allDone());

  let hint = '';
  if (!run) hint = 'Tryck på namn för att välja vilka som är med.';
  else if (view.dnfMode) hint = 'DNF-läge: tryck på den som bryter. Tryck på någon som redan är DNF för att ta bort markeringen.';
  $('modehint').textContent = hint;
  $('modehint').hidden = !hint;
}
function renderBars() {
  const run = running(), done = allDone();
  $('actrow').hidden = view.tab !== 't';
  $('startbtn').hidden = run;
  $('passbtn').hidden = $('dnfbtn').hidden = !run || done;
  $('dnfbtn').classList.toggle('on', view.dnfMode);
  $('dnfbtn').textContent = view.dnfMode ? 'Avbryt' : 'DNF';
  $('showresbtn').hidden = !done;
}
function setTab(tab) {
  view.tab = tab;
  document.querySelectorAll('#tabs button').forEach(b => {
    b.classList.toggle('on', b.dataset.tab === tab);
    $('tab-' + b.dataset.tab).hidden = b.dataset.tab !== tab;
  });
  renderBars();
  window.scrollTo(0, 0);
}
function tick() {
  const done = doneAt(S), now = Date.now();
  $('clock').textContent = fmt(running() ? (done != null ? done : now) - S.start : 0);
  $('clock').classList.toggle('done', done != null);
  live.forEach(l => { l.status.textContent = l.label + ' ' + fmtLeg(now - legStartT(S, l.name)); });
}
function renderAll() {
  Effects.setMuted(S.mute);
  pruneView();
  renderHeader(); renderPending(); renderDistFilter(); renderCounts(); renderGrid();
  renderLog(); renderResults(); renderArchive(); renderBars(); tick();
  const justDone = allDone() && !view.wasDone;
  view.wasDone = allDone();
  if (justDone) onFinish();
}
function onFinish() {
  Effects.allDone();
  openFinish();
  if (archive.isConnected() && archive.config().auto) saveToArchive();
}

// ---- Buttons
function startRace() {
  if (!activeNames(S).length) { toast('Välj minst en deltagare först'); return; }
  clearRace(S);
  S.start = Date.now();
  commit();
  Effects.start();
}
function stampPassage() {
  const now = Date.now();
  if (now - lastPass < PASS_GUARD) return;
  lastPass = now;
  view.dnfMode = false;
  addPending(S, now);
  commit();
  Effects.tap();
  toast('Passage ' + sinceStart(now) + ' stämplad. Namnge den strax.');
}
function undo() {
  const u = undoLast(S);
  if (!u) return;
  if (u.kind === 'event') delete lastTap[u.ev.n];
  commit();
  toast(u.kind === 'pending' ? 'Ångrade passage' : u.kind === 'dnf' ? 'Ångrade DNF: ' + u.d.n : 'Ångrade: ' + u.ev.n + ' – ' + LABEL[u.ev.p]);
}
function newRace() {
  clearRace(S);
  S.names.forEach(x => { x.on = true; });
  view.dnfMode = false;
  commit();
  setTab('t');
}
function addTypedName() {
  if (addName($('newname').value)) $('newname').value = '';
}

$('addbtn').onclick = addTypedName;
onEnter($('newname'), addTypedName);
$('trans').onchange = e => { S.trans = e.target.checked; commit(); };
$('startbtn').onclick = startRace;
$('passbtn').onclick = stampPassage;
$('dnfbtn').onclick = () => { view.dnfMode = !view.dnfMode; view.pendingId = null; renderAll(); };
$('undobtn').onclick = undo;
$('showresbtn').onclick = openFinish;
$('distbtn').onclick = openDists;
$('morebtn').onclick = openMore;
$('backdrop').onclick = closeSheet;
$('archivebtn').onclick = saveToArchive;
$('archivesettings').onclick = openArchiveSettings;
$('copybtn').onclick = copyRows;
$('sharebtn').onclick = copyPost;
$('dlbtn').onclick = downloadCsv;
$('resetbtn').onclick = () => confirmTap($('resetbtn'), 'Säker? Alla tider rensas', newRace);
document.querySelectorAll('#tabs button').forEach(b => {
  b.prepend(icon(b.dataset.icon));
  b.onclick = () => setTab(b.dataset.tab);
});

// ---- Startup
view.wasDone = allDone(); // a finished race should not be celebrated again on reload
renderAll();
setInterval(tick, 100);
archive.flush();
window.addEventListener('online', archive.flush);
setInterval(archive.flush, 30000);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { /* the app still works online */ });
