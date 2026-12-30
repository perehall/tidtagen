// Pure logic without DOM. Loaded as a plain script in the app and with require() in the tests.
//
// The state (stored in localStorage, so field names must not change without a migration):
//   names    [{n: name, on: taking part or not, d: distance id}]
//   dists    [{id, name}]          lastDist: distance for the next new name
//   start    start time in ms, null before the start
//   events   [{n: name, p: checkpoint, t: time, s: sequence number, fp: 1 if the time came from a passage}]
//   pending  [{id, t, s}]          passages not yet assigned to a name
//   dnf      [{n, t, s, k: what the person was doing}]
//   trans    time the transitions   mute: sound off     seq: latest sequence number

// A leg ends at its checkpoint. col is its position among the archive columns Sim, T1, Cykel, T2, Löp.
const COURSE_BASIC = [
  { point: 'bikeOut', name: 'Sim+T1', kind: 'swim', col: 0 },
  { point: 'runOut', name: 'Cykel+T2', kind: 'bike', col: 2 },
  { point: 'finish', name: 'Löp', kind: 'run', col: 4 },
];
const COURSE_FULL = [
  { point: 'swimOut', name: 'Sim', kind: 'swim', col: 0 },
  { point: 'bikeOut', name: 'T1', kind: 'transition', col: 1 },
  { point: 'bikeIn', name: 'Cykel', kind: 'bike', col: 2 },
  { point: 'runOut', name: 'T2', kind: 'transition', col: 3 },
  { point: 'finish', name: 'Löp', kind: 'run', col: 4 },
];
const LABEL = { swimOut: 'Sim ut', bikeOut: 'Cykel ut', bikeIn: 'Cykel in', runOut: 'Löp ut', finish: 'Mål' };
const courseOf = state => (state.trans ? COURSE_FULL : COURSE_BASIC);

// ---- State
function newState() {
  return {
    names: [], dists: [{ id: 'd1', name: 'Supersprint' }, { id: 'd2', name: 'Sprint' }], lastDist: 'd1',
    start: null, events: [], pending: [], dnf: [], trans: false, mute: false, seq: 0,
  };
}
// Fills in whatever the saved state is missing. Unreadable content gives an empty state.
function restoreState(json) {
  let saved = null;
  try { saved = JSON.parse(json); } catch (e) { /* broken text: start over */ }
  if (!saved || !Array.isArray(saved.names) || !Array.isArray(saved.events)) return newState();
  const state = Object.assign(newState(), saved);
  if (!Array.isArray(state.dists) || !state.dists.length) state.dists = newState().dists;
  const known = id => state.dists.some(d => d.id === id);
  state.names.forEach(x => { if (!known(x.d)) x.d = state.dists[0].id; });
  if (!known(state.lastDist)) state.lastDist = state.dists[0].id;
  return state;
}
// Same participants and settings, but no times.
function clearRace(state) {
  Object.assign(state, { start: null, events: [], pending: [], dnf: [] });
}

// ---- Distances: everyone starts together and has the same checkpoints. Results are computed per distance.
function distName(state, id) {
  const d = state.dists.find(v => v.id === id);
  return d ? d.name : '';
}
function shortOf(name) {
  const words = name.trim().split(/\s+/);
  return (words.length > 1 ? words.map(w => w[0]).join('') : words[0]).slice(0, 3).toUpperCase();
}
const activeNames = state => state.names.filter(x => x.on);
function activeDists(state) {
  const used = new Set(activeNames(state).map(x => x.d));
  return state.dists.map(d => d.id).filter(id => used.has(id));
}

// ---- Where is the person?
const dnfOf = (state, name) => state.dnf.find(d => d.n === name) || null;
function evTime(state, name, point) {
  const e = state.events.find(x => x.n === name && x.p === point);
  return e ? e.t : null;
}
// Index of the first checkpoint without a time. Equals the course length once the person has finished.
function nextIdx(state, name) {
  const i = courseOf(state).findIndex(leg => evTime(state, name, leg.point) == null);
  return i < 0 ? courseOf(state).length : i;
}
function stageOf(state, name) {
  if (dnfOf(state, name)) return { kind: 'dnf' };
  const leg = courseOf(state)[nextIdx(state, name)];
  return { kind: leg ? leg.kind : 'done' };
}
// When the current leg began.
function legStartT(state, name) {
  const i = nextIdx(state, name);
  return i === 0 ? state.start : evTime(state, name, courseOf(state)[i - 1].point);
}

// ---- Record and undo. Returns {err} when not possible.
function whyBlocked(state, name) {
  const x = state.names.find(v => v.n === name);
  if (!x || !x.on) return 'inactive';
  if (state.start == null) return 'notstarted';
  if (dnfOf(state, name)) return 'dnf';
  if (nextIdx(state, name) >= courseOf(state).length) return 'done';
  return null;
}
function recordAt(state, name, t, extra) {
  const err = whyBlocked(state, name);
  if (err) return { err };
  const course = courseOf(state), i = nextIdx(state, name), prev = legStartT(state, name);
  if (t < prev) return { err: 'early', limit: prev };
  // Removing a time mid-race leaves a gap. It may only be filled with a time before the next checkpoint.
  const later = course.slice(i + 1).map(leg => evTime(state, name, leg.point)).find(v => v != null);
  if (later != null && t > later) return { err: 'late', limit: later };
  const ev = { n: name, p: course[i].point, t, s: ++state.seq, ...extra };
  state.events.push(ev);
  return { ev };
}
function recordDnf(state, name, t) {
  const err = whyBlocked(state, name);
  if (err) return { err };
  const d = { n: name, t, s: ++state.seq, k: stageOf(state, name).kind };
  state.dnf.push(d);
  return { d };
}
function addPending(state, t) {
  const id = ++state.seq, p = { id, t, s: id };
  state.pending.push(p);
  return p;
}
function assignPending(state, id, name) {
  const p = state.pending.find(v => v.id === id);
  if (!p) return { err: 'nopending' };
  const r = recordAt(state, name, p.t, { fp: 1 });
  if (r.ev) state.pending = state.pending.filter(v => v !== p);
  return r;
}
function undoLast(state) {
  const all = ['events', 'pending', 'dnf'].flatMap(list => state[list].map(item => ({ list, item })));
  if (!all.length) return null;
  const { list, item } = all.reduce((a, b) => (b.item.s >= a.item.s ? b : a));
  state[list] = state[list].filter(v => v !== item);
  if (list === 'pending') return { kind: 'pending', t: item.t };
  if (list === 'dnf') return { kind: 'dnf', d: item };
  if (item.fp) addPending(state, item.t); // a named passage becomes a passage again
  return { kind: 'event', ev: item };
}

// The time when everyone active has finished or is DNF, otherwise null (the clock is running).
function doneAt(state) {
  const names = activeNames(state);
  if (state.start == null || !names.length) return null;
  let last = state.start;
  for (const x of names) {
    const kind = stageOf(state, x.n).kind;
    if (kind !== 'done' && kind !== 'dnf') return null;
    last = Math.max(last, kind === 'dnf' ? dnfOf(state, x.n).t : evTime(state, x.n, 'finish'));
  }
  return last;
}

// ---- Results
// Rows in order: finished (by time), on the course (furthest first), DNF. Without distId all distances are included.
function buildRows(state, distId) {
  const course = courseOf(state);
  const rows = activeNames(state).filter(x => distId === undefined || x.d === distId).map(x => {
    const t = course.map(leg => {
      const v = evTime(state, x.n, leg.point);
      return v == null ? null : v - state.start;
    });
    // Splits are taken between the whole seconds shown at each checkpoint, so that they add up to the total.
    const shown = t.map(v => (v == null ? null : Math.floor(v / 1000) * 1000));
    const sp = shown.map((v, i) => (i === 0 ? v : v != null && shown[i - 1] != null ? v - shown[i - 1] : null));
    const prog = nextIdx(state, x.n);
    return { name: x.n, t, sp, prog, total: prog === course.length ? t[prog - 1] : null, dnf: !!dnfOf(state, x.n) };
  });
  const group = r => (r.total != null ? 0 : r.dnf ? 2 : 1);
  const latest = r => Math.max(-1, ...r.t.filter(v => v != null));
  return rows.sort((a, b) => {
    if (group(a) !== group(b)) return group(a) - group(b);
    if (a.total != null) return a.total - b.total;
    return b.prog - a.prog || latest(a) - latest(b);
  });
}
// Finishers (in order), DNF and the fastest leg per discipline (transitions excluded).
function summary(state, distId) {
  const rows = buildRows(state, distId), fastest = [];
  courseOf(state).forEach((leg, i) => {
    if (leg.kind === 'transition') return;
    const timed = rows.filter(r => r.sp[i] != null);
    if (!timed.length) return;
    const best = timed.reduce((a, b) => (b.sp[i] < a.sp[i] ? b : a));
    fastest.push({ label: leg.name, kind: leg.kind, name: best.name, ms: best.sp[i] });
  });
  return { fin: rows.filter(r => r.total != null), dnf: rows.filter(r => r.dnf), total: rows.length, fastest };
}

// ---- Format
const two = n => String(n).padStart(2, '0');
function clockParts(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { h: Math.floor(s / 3600), m: Math.floor(s % 3600 / 60), s: s % 60 };
}
// 0:05:30, always with hours. Empty text when there is no time.
function fmt(ms) {
  if (ms == null) return '';
  const { h, m, s } = clockParts(ms);
  return h + ':' + two(m) + ':' + two(s);
}
// 5:30, hours only when needed.
function fmtLeg(ms) {
  const { h, m, s } = clockParts(ms);
  return h ? fmt(ms) : m + ':' + two(s);
}
function isoDate(ms) {
  const d = new Date(ms);
  return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
}

// ---- Export
function toTable(state, distId) {
  const course = courseOf(state);
  const head = ['Plac', 'Namn', 'Distans', ...course.map(leg => LABEL[leg.point]), ...course.map(leg => leg.name)];
  const body = (distId === undefined ? activeDists(state) : [distId]).flatMap(id =>
    buildRows(state, id).map((r, i) => {
      const place = r.total != null ? String(i + 1) : r.dnf ? 'DNF' : '';
      return [place, r.name, distName(state, id), ...r.t.map(fmt), ...r.sp.map(fmt)];
    }));
  return [head, ...body];
}
function toCSV(state) {
  const cell = c => (/[;"\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c);
  return '\ufeff' + toTable(state).map(r => r.map(cell).join(';')).join('\r\n');
}
// Archive rows for the sheet: Datum, Distans, Plac, Namn, Sim, T1, Cykel, T2, Löp, Totalt, Status. No heading row.
// Anyone neither finished nor DNF is left out; the number is returned so that the app can warn.
function toArchive(state) {
  const date = isoDate(state.start == null ? Date.now() : state.start), rows = [];
  let skipped = 0;
  activeDists(state).forEach(id => buildRows(state, id).forEach((r, i) => {
    const done = r.total != null;
    if (!done && !r.dnf) { skipped++; return; }
    const legs = ['', '', '', '', ''];
    courseOf(state).forEach((leg, j) => { legs[leg.col] = fmt(r.sp[j]); });
    rows.push([date, distName(state, id), done ? String(i + 1) : '', r.name, ...legs, fmt(r.total), done ? 'Mål' : 'DNF']);
  }));
  return { rows, skipped, tsv: rows.map(r => r.join('\t')).join('\n') };
}
// Text ready to paste into a post. No emojis or hashtags.
function shareText(state, dateLabel) {
  const placings = sm => sm.fin.map((r, i) => (i + 1) + '. ' + r.name + ' ' + fmt(r.total));
  const dnfLine = sm => 'DNF: ' + sm.dnf.map(r => r.name).join(', ');
  const lines = ['Resultat från träningstävlingen på Jogersö' + (dateLabel ? ' den ' + dateLabel : '') + ':'];
  const groups = activeDists(state);
  if (groups.length <= 1) {
    const sm = summary(state);
    lines.push('', ...placings(sm));
    if (sm.dnf.length) lines.push('', dnfLine(sm));
    if (sm.fastest.length) lines.push('', 'Snabbaste delsträckor:', ...sm.fastest.map(f => f.label + ': ' + f.name + ' ' + fmtLeg(f.ms)));
    return lines.join('\n');
  }
  groups.forEach(id => {
    const sm = summary(state, id);
    if (!sm.fin.length && !sm.dnf.length) return;
    lines.push('', distName(state, id), ...placings(sm));
    if (sm.dnf.length) lines.push(dnfLine(sm));
    if (sm.fin.length) lines.push('Snabbast: ' + sm.fastest.map(f => f.label + ' ' + f.name + ' ' + fmtLeg(f.ms)).join(', '));
  });
  return lines.join('\n');
}

if (typeof module !== 'undefined') {
  module.exports = {
    LABEL, courseOf, newState, restoreState, clearRace, distName, shortOf, activeNames, activeDists, dnfOf, evTime, nextIdx,
    stageOf, legStartT, recordAt, recordDnf, addPending, assignPending, undoLast, doneAt, buildRows, summary,
    fmt, fmtLeg, isoDate, toTable, toCSV, toArchive, shareText,
  };
}
