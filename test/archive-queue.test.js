// The queue: a refused race does not block the others, and testing the connection saves nothing.
const assert = require('assert');
const { openApp, sleep } = require('./helpers/app.js');
const cfg = { url: 'https://script.example/exec', token: 'x', auto: true };
const { w, d, $ } = openApp({ 'tidtagen-archive-v1': cfg });
const queue = () => JSON.parse(w.localStorage.getItem('tidtagen-archive-queue-v1'));
const sent = [];
w.fetch = async (url, opt) => {
  const b = JSON.parse(opt.body);
  sent.push(b.id);
  if (b.id === 'old') w.localStorage.setItem('tidtagen-archive-queue-v1', JSON.stringify([...queue(), { id: 'new', rows: [[3]] }]));
  return { json: async () => (b.id === 'refused' ? { ok: false, error: 'Refused.' } : b.id === 'locked' ? { ok: false, locked: true, error: 'Locked.' } : { ok: true, added: 1, file: 'Sheet' }) };
};
(async () => {
  w.localStorage.setItem('tidtagen-archive-queue-v1', JSON.stringify([{ id: 'refused', rows: [[1]] }, { id: 'locked', rows: [[4]] }, { id: 'old', rows: [[2]] }]));
  w.dispatchEvent(new w.Event('online'));
  await sleep(50);
  assert.deepStrictEqual(sent, ['refused', 'locked', 'old', 'new'], 'anything queued while sending is sent too');
  assert.deepStrictEqual(queue().map(x => x.id), ['refused'], 'a race corrected in the sheet leaves the queue');
  assert.match($('archivestatus').textContent, /Refused\./);

  $('archivesettings').click();
  const [url] = d.querySelectorAll('#sheetbody input');
  url.value = 'https://other.example/exec';
  [...d.querySelectorAll('#sheetbody button')].find(b => b.textContent === 'Testa anslutningen').click();
  await sleep(20);
  assert.match(d.querySelector('#sheetbody').textContent, /Ansluten till "Sheet"/);
  assert.deepStrictEqual(JSON.parse(w.localStorage.getItem('tidtagen-archive-v1')), cfg);
  w.close();
})();
