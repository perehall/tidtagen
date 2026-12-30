/**
 * SLK Resultatarkiv: receives results from the timing app and appends them to the
 * Resultat sheet. The spreadsheet recalculates the leaderboards by itself.
 *
 * Installation: see README.md, section 1.
 * The access key is stored in the script property ACCESS_KEY, never in this file: anyone who
 * copies the spreadsheet also gets a copy of the code, but not of the script properties.
 * Error messages are shown in the app, so they are in Swedish.
 */
const SHEET_NAME = 'Resultat';
const FIRST_ROW = 2;              // row 1 holds the headings
const LAST_FORMULA_ROW = 1501;    // the formulas in columns L to W end at this row
const ID_COLUMN = 24;             // column X: which race the row belongs to
const MAX_ROWS = 200;

function doGet() {
  return respond({ ok: true, service: 'SLK Resultatarkiv', file: SpreadsheetApp.getActive().getName() });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const d = JSON.parse(e.postData.contents);
    const key = accessKey();
    if (!key) return respond({ ok: false, error: 'Arkivnyckel saknas. Lägg till skriptegenskapen ACCESS_KEY i Apps Script.' });
    if (d.token !== key) return respond({ ok: false, error: 'Fel arkivnyckel.' });
    const ss = SpreadsheetApp.getActive();
    const sheet = ss.getSheetByName(SHEET_NAME);
    if (!sheet) return respond({ ok: false, error: 'Fliken ' + SHEET_NAME + ' saknas i Kalkylen.' });
    if (d.test) return respond({ ok: true, file: ss.getName() });

    const id = String(d.id || '');
    if (!id) return respond({ ok: false, error: 'Tävlings-id saknas.' });
    if (!Array.isArray(d.rows) || !d.rows.length || d.rows.length > MAX_ROWS) {
      return respond({ ok: false, error: 'Fel antal rader.' });
    }
    const values = d.rows.map(parseRow);

    // Sending the same race again replaces its old rows. Find the position first and clear
    // afterwards, so that nothing is lost if the new rows do not fit.
    const count = LAST_FORMULA_ROW - FIRST_ROW + 1;
    const names = sheet.getRange(FIRST_ROW, 4, count, 1).getValues();
    const ids = sheet.getRange(FIRST_ROW, ID_COLUMN, count, 1).getValues();
    const oldRows = [];
    let start = FIRST_ROW; // first free row after the last name from any other race
    for (let i = 0; i < count; i++) {
      if (String(ids[i][0]) === id) oldRows.push(FIRST_ROW + i);
      else if (String(names[i][0]) !== '') start = FIRST_ROW + i + 1;
    }
    if (start + values.length - 1 > LAST_FORMULA_ROW) {
      return respond({ ok: false, error: 'Arkivet är fullt. Kopiera formlerna i kolumn L till W längre ned och höj LAST_FORMULA_ROW i skriptet.' });
    }
    oldRows.forEach(row => {
      sheet.getRange(row, 1, 1, 11).clearContent();
      sheet.getRange(row, ID_COLUMN).clearContent();
    });

    sheet.getRange(start, 1, values.length, 11).setValues(values);
    sheet.getRange(start, ID_COLUMN, values.length, 1).setNumberFormat('@').setValues(values.map(() => [id]));
    sheet.getRange(1, ID_COLUMN).setValue('Import-ID');
    SpreadsheetApp.flush();
    return respond({ ok: true, added: values.length, replaced: oldRows.length, firstRow: start });
  } catch (err) {
    return respond({ ok: false, error: 'Skriptfel: ' + err.message });
  } finally {
    try { lock.releaseLock(); } catch (x) { /* no lock to release */ }
  }
}

// Read on every request, so a new key takes effect without publishing a new version.
function accessKey() {
  return (PropertiesService.getScriptProperties().getProperty('ACCESS_KEY') || '').trim();
}

// [date, distance, place, name, swim, t1, bike, t2, run, total, status]
function parseRow(r) {
  if (!Array.isArray(r) || r.length !== 11) throw new Error('Rad med fel antal kolumner.');
  const status = String(r[10]);
  if (status !== 'Mål' && status !== 'DNF') throw new Error('Okänd status: ' + status);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(r[0]));
  if (!m) throw new Error('Ogiltigt datum: ' + r[0]);
  const date = Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000) + 25569; // spreadsheet serial date
  const name = String(r[3]).trim();
  if (!name) throw new Error('Namn saknas.');
  const place = String(r[2]) === '' ? '' : Number(r[2]);
  return [date, String(r[1]), place, name, ...r.slice(4, 10).map(parseTime), status];
}

// "0:12:34" becomes a spreadsheet time (a fraction of a day). Empty text gives an empty cell.
function parseTime(t) {
  const s = String(t == null ? '' : t);
  if (s === '') return '';
  const m = /^(\d+):(\d{2}):(\d{2})$/.exec(s);
  if (!m) throw new Error('Ogiltig tid: ' + s);
  return (+m[1] * 3600 + +m[2] * 60 + +m[3]) / 86400;
}

function respond(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
