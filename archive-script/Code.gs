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
const CHAMPIONS_SHEET = 'Klubbmästare'; // columns: year, distance, class, name, time. Filled in by hand
const FIRST_ROW = 2;              // row 1 holds the headings
const LAST_FORMULA_ROW = 1501;    // the formulas in columns L to W end at this row
const ID_COLUMN = 24;             // column X: which race the row belongs to
const MAX_ROWS = 200;
const EDITED = ' rättad';         // added to the race id of rows edited by hand

// Everything returned here is shown on the results page. A member code is sent with doPost, so that it never ends up in an address.
function doGet() {
  return respond(readResults(''));
}
// The results are open to everyone when the script property MEMBER_CODE is missing or empty.
function readResults(code) {
  const required = memberCode();
  if (required && normalizeCode(code) !== required) return { ok: false, codeRequired: true, error: 'Medlemskod krävs.' };
  const sheet = SpreadsheetApp.getActive().getSheetByName(SHEET_NAME);
  if (!sheet) return { ok: false, error: 'Fliken ' + SHEET_NAME + ' saknas i Kalkylen.' };
  // Display values, because times and dates otherwise arrive as Date objects in the script's time zone.
  const rows = sheet.getRange(FIRST_ROW, 1, LAST_FORMULA_ROW - FIRST_ROW + 1, 13).getDisplayValues().filter(r => r[3].trim());
  const valid = rows.filter(r => /^\d{4}-\d{2}-\d{2}$/.test(r[0]));
  return { ok: true, service: 'SLK Resultatarkiv', unreadable: rows.length - valid.length, results: valid.map(publicRow), champions: readChampions() };
}
// The sheet is optional. Rows without a year or a name are skipped.
function readChampions() {
  const sheet = SpreadsheetApp.getActive().getSheetByName(CHAMPIONS_SHEET);
  if (!sheet || sheet.getLastRow() < 2) return [];
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, 5).getDisplayValues().map(r => r.map(v => v.trim()))
    .filter(r => /^\d{4}$/.test(r[0]) && r[3])
    .map(r => ({ year: Number(r[0]), distance: r[1], category: r[2], name: r[3], time: r[4] }));
}
function publicRow(r) {
  return {
    date: r[0], distance: r[1].trim(), place: Number(r[2]) || null, name: r[3].trim(),
    splits: r.slice(4, 9), total: r[9], status: r[10], points: Number(r[12].replace(',', '.')) || 0,
  };
}

// Runs by itself when someone edits the spreadsheet by hand (not when the app saves).
function onEdit(e) {
  const sheet = e.range.getSheet(), column = e.range.getColumn();
  if (sheet.getName() !== SHEET_NAME || column > 11) return;
  const first = Math.max(e.range.getRow(), FIRST_ROW), last = Math.min(e.range.getLastRow(), LAST_FORMULA_ROW);
  if (last < first) return;
  markEdited(sheet, first, last);
  updatePlaces(sheet);
}
// A marked race is never overwritten by the app. Removing the mark in the ID column allows it again.
function markEdited(sheet, first, last) {
  const range = sheet.getRange(first, ID_COLUMN, last - first + 1, 1);
  range.setValues(range.getDisplayValues().map(([id]) => [id && !id.endsWith(EDITED) ? id + EDITED : id]));
}
// Places follow the total time per date and distance, so that a corrected time also corrects the points.
function updatePlaces(sheet) {
  const rows = sheet.getRange(FIRST_ROW, 1, LAST_FORMULA_ROW - FIRST_ROW + 1, 11).getDisplayValues();
  const groups = {};
  rows.forEach((r, i) => {
    const m = /^(\d+):(\d{2}):(\d{2})$/.exec(r[9]);
    if (!r[3].trim()) return;
    const key = r[0] + '|' + r[1].trim();
    groups[key] = groups[key] || [];
    groups[key].push({ i, old: r[2], seconds: r[10] === 'Mål' && m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : null });
  });
  Object.keys(groups).forEach(key => {
    const finished = groups[key].filter(x => x.seconds != null);
    // The app ranks on fractions of a second that the sheet does not have, so equal times keep their order.
    finished.sort((a, b) => a.seconds - b.seconds || (Number(a.old) || Infinity) - (Number(b.old) || Infinity) || a.i - b.i);
    groups[key].forEach(x => {
      const place = x.seconds == null ? '' : finished.indexOf(x) + 1;
      if (String(place) !== x.old) sheet.getRange(FIRST_ROW + x.i, 3).setValue(place);
    });
  });
}

function doPost(e) {
  let request = null;
  try { request = JSON.parse(e.postData.contents); } catch (err) { /* reported below */ }
  if (request && request.action === 'results') return respond(readResults(request.code)); // reading needs no lock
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
    if (ids.some(([v]) => String(v) === id + EDITED)) {
      return respond({ ok: false, locked: true, error: 'Tävlingen är rättad i Kalkylen och skrivs inte över.' });
    }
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

// Shared by the members. Capital letters and surrounding spaces do not matter, since phones add them.
function memberCode() {
  return normalizeCode(PropertiesService.getScriptProperties().getProperty('MEMBER_CODE'));
}
function normalizeCode(code) {
  return String(code == null ? '' : code).trim().toLowerCase();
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
