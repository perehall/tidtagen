// Sends results to the club's Google Sheet through Apps Script (see README). Knows nothing about the UI.
// Everything to be saved first goes into a queue in localStorage and stays there until the sheet has confirmed it.
// The same race id replaces earlier rows, both in the queue and in the sheet.
const ARCHIVE_CONFIG_KEY = 'tidtagen-archive-v1';
const ARCHIVE_QUEUE_KEY = 'tidtagen-archive-queue-v1';
const ARCHIVE_TIMEOUT = 20000;

function createArchive({ onChange, onSaved, onLocked }) {
  let busy = false, error = '';

  function read(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; }
  }
  const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));

  const config = () => ({ url: '', token: '', auto: true, ...read(ARCHIVE_CONFIG_KEY, {}) });
  const setConfig = c => write(ARCHIVE_CONFIG_KEY, c);
  const queue = () => read(ARCHIVE_QUEUE_KEY, []);
  const setQueue = q => write(ARCHIVE_QUEUE_KEY, q);
  const isValidUrl = url => /^https:\/\//.test(url);

  // The sheet answered but refused, so the network is not to blame.
  class Rejected extends Error {}
  // The race has been corrected by hand in the sheet. Sending it again will never help.
  class Locked extends Rejected {}

  async function post(cfg, body) {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), ARCHIVE_TIMEOUT);
    try {
      // Without a Content-Type this is text/plain, which Apps Script accepts without a CORS preflight.
      const res = await fetch(cfg.url, { method: 'POST', body: JSON.stringify({ token: cfg.token, ...body }), signal: ctl.signal });
      const answer = await res.json();
      if (answer && answer.locked) throw new Locked(answer.error);
      if (!answer || !answer.ok) throw new Rejected((answer && answer.error) || 'Arkivet svarade inte som väntat.');
      return answer;
    } finally { clearTimeout(timer); }
  }
  function explain(e) {
    if (e instanceof Rejected) return e.message;
    if (e.name === 'AbortError') return 'Ingen kontakt med arkivet.';
    if (e.name === 'SyntaxError') return 'Arkivet svarade inte. Kontrollera adressen och att skriptet är publicerat för alla.';
    return 'Ingen uppkoppling.';
  }

  async function flush() {
    if (busy || !isValidUrl(config().url) || !queue().length) return;
    busy = true; error = ''; onChange();
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const refused = [];
    // The queue is re-read every round, so that anything added meanwhile is sent too.
    for (;;) {
      const item = queue().find(x => !refused.some(r => same(r, x)));
      if (!item) break;
      try {
        const answer = await post(config(), { id: item.id, rows: item.rows });
        setQueue(queue().filter(x => !same(x, item)));
        onSaved(item.id, answer.added);
      } catch (e) {
        if (e instanceof Locked) { setQueue(queue().filter(x => !same(x, item))); onLocked(e.message); continue; }
        error = explain(e);
        if (!(e instanceof Rejected)) break;
        refused.push(item); // a refused race must not block the others
      }
    }
    busy = false; onChange();
  }

  return {
    config, setConfig, isValidUrl, flush,
    isConnected: () => isValidUrl(config().url),
    status: () => ({ busy, error, waiting: queue().length }),
    // Resolves to {file} or {error}. Does not save any settings.
    async test(cfg) {
      try { return { file: (await post(cfg, { test: true })).file }; } catch (e) { return { error: explain(e) }; }
    },
    save(id, rows) {
      setQueue(queue().filter(x => x.id !== id).concat([{ id, rows }]));
      return flush();
    },
  };
}
