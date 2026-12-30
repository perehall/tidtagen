// A time removed mid-race must not yield a place or negative splits.
const assert = require('assert');
const { newState, restoreState, recordAt, addPending, assignPending, doneAt, buildRows, toArchive } = require('../app/logic.js');

const S = { ...newState(), names: [{ n: 'Anna', on: true, d: 'd1' }], start: 1000 };
[100000, 200000, 300000].forEach(ms => assert.ok(recordAt(S, 'Anna', 1000 + ms).ev));
S.events = S.events.filter(e => e.p !== 'bikeOut');

assert.strictEqual(doneAt(S), null);
assert.strictEqual(buildRows(S)[0].total, null, 'not finished until every checkpoint has a time');
assert.deepStrictEqual([toArchive(S).rows.length, toArchive(S).skipped], [0, 1]);

const late = recordAt(S, 'Anna', 501000);
assert.deepStrictEqual([late.err, late.limit], ['late', 201000], 'a new time after the next checkpoint is rejected');
const p = addPending(S, 151000);
assert.strictEqual(assignPending(S, p.id, 'Anna').ev.p, 'bikeOut', 'a passage that fits the gap is fine');
assert.strictEqual(buildRows(S)[0].total, 300000);
assert.ok(buildRows(S)[0].sp.every(v => v > 0));

// saved state
assert.deepStrictEqual(restoreState('broken{'), newState());
assert.deepStrictEqual(restoreState(null), newState());
assert.deepStrictEqual(restoreState(JSON.stringify(S)), S);
assert.strictEqual(restoreState('{"names":[{"n":"Bo","on":true}],"events":[]}').names[0].d, 'd1');
