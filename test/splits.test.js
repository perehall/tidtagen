// Splits must add up to the total shown, whatever the fractions of a second.
const assert = require('assert');
const { newState, recordAt, toArchive } = require('../app/logic.js');
const sec = t => t.split(':').reduce((a, b) => a * 60 + +b, 0);
for (const trans of [false, true]) {
  const S = { ...newState(), names: [{ n: 'Anna', on: true, d: 'd1' }], start: 1000, trans };
  for (let i = 1; i <= (trans ? 5 : 3); i++) recordAt(S, 'Anna', 1000 + i * 28900);
  const row = toArchive(S).rows[0];
  assert.strictEqual(row.slice(4, 9).filter(Boolean).reduce((a, t) => a + sec(t), 0), sec(row[9]));
}
