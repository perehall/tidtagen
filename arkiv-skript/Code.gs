/**
 * SLK Resultatarkiv: tar emot resultat från tidtagningsappen och lägger dem
 * längst ned i fliken Resultat. Topplistorna räknas om av Kalkylen själv.
 *
 * Installation: se README.md, avsnitt 1.
 * Ändra NYCKEL till något eget innan ni publicerar skriptet.
 */
const NYCKEL = 'byt-mig';          // samma värde skrivs in i appen under Arkivinställningar
const FLIK = 'Resultat';
const FORSTA_RAD = 2;              // rad 1 är rubriker
const SISTA_RAD_MED_FORMLER = 1501; // formlerna i kolumn L till W finns till och med denna rad
const ID_KOLUMN = 24;              // kolumn X: vilken tävling raden hör till
const MAX_RADER = 200;

function doGet() {
  return ut({ ok: true, tjanst: 'SLK Resultatarkiv', fil: SpreadsheetApp.getActive().getName() });
}

function doPost(e) {
  const las = LockService.getScriptLock();
  try {
    las.waitLock(20000);
    const d = JSON.parse(e.postData.contents);
    if (!NYCKEL || d.token !== NYCKEL) return ut({ ok: false, error: 'Fel arkivnyckel.' });
    const ss = SpreadsheetApp.getActive();
    const blad = ss.getSheetByName(FLIK);
    if (!blad) return ut({ ok: false, error: 'Fliken ' + FLIK + ' saknas i Kalkylen.' });
    if (d.test) return ut({ ok: true, fil: ss.getName() });

    const id = String(d.id || '');
    if (!id) return ut({ ok: false, error: 'Tävlings-id saknas.' });
    const rader = d.rows;
    if (!Array.isArray(rader) || !rader.length || rader.length > MAX_RADER) {
      return ut({ ok: false, error: 'Fel antal rader.' });
    }
    const varden = rader.map(tolkaRad);

    // Rensa tidigare rader från samma tävling, så att ett nytt försök ersätter det gamla.
    const antal = SISTA_RAD_MED_FORMLER - FORSTA_RAD + 1;
    const namn = blad.getRange(FORSTA_RAD, 4, antal, 1).getValues();
    const ids = blad.getRange(FORSTA_RAD, ID_KOLUMN, antal, 1).getValues();
    let ersatta = 0;
    for (let i = 0; i < antal; i++) {
      if (String(ids[i][0]) === id) {
        blad.getRange(FORSTA_RAD + i, 1, 1, 11).clearContent();
        blad.getRange(FORSTA_RAD + i, ID_KOLUMN).clearContent();
        namn[i][0] = '';
        ersatta++;
      }
    }

    // Första lediga rad efter sista ifyllda namnet.
    let sista = 0;
    for (let i = 0; i < antal; i++) if (String(namn[i][0]) !== '') sista = i + 1;
    const start = FORSTA_RAD + sista;
    const slut = start + varden.length - 1;
    if (slut > SISTA_RAD_MED_FORMLER) {
      return ut({ ok: false, error: 'Arkivet är fullt. Kopiera formlerna i kolumn L till W längre ned och höj SISTA_RAD_MED_FORMLER.' });
    }

    blad.getRange(start, 1, varden.length, 11).setValues(varden);
    blad.getRange(start, ID_KOLUMN, varden.length, 1).setNumberFormat('@').setValues(varden.map(() => [id]));
    blad.getRange(1, ID_KOLUMN).setValue('Import-ID');
    SpreadsheetApp.flush();
    return ut({ ok: true, added: varden.length, replaced: ersatta, firstRow: start });
  } catch (err) {
    return ut({ ok: false, error: 'Skriptfel: ' + err.message });
  } finally {
    try { las.releaseLock(); } catch (x) { /* ingen lås att släppa */ }
  }
}

// [datum, distans, plac, namn, sim, t1, cykel, t2, löp, totalt, status]
function tolkaRad(r) {
  if (!Array.isArray(r) || r.length !== 11) throw new Error('Rad med fel antal kolumner.');
  const status = String(r[10]);
  if (status !== 'Mål' && status !== 'DNF') throw new Error('Okänd status: ' + status);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(r[0]));
  if (!m) throw new Error('Ogiltigt datum: ' + r[0]);
  const datum = Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000) + 25569; // Kalkylens datumnummer
  const namn = String(r[3]).trim();
  if (!namn) throw new Error('Namn saknas.');
  const plac = String(r[2]) === '' ? '' : Number(r[2]);
  return [datum, String(r[1]), plac, namn, tid(r[4]), tid(r[5]), tid(r[6]), tid(r[7]), tid(r[8]), tid(r[9]), status];
}

// "0:12:34" blir en tid i Kalkylen (andel av ett dygn). Tom text blir en tom cell.
function tid(t) {
  const s = String(t == null ? '' : t);
  if (s === '') return '';
  const m = /^(\d+):(\d{2}):(\d{2})$/.exec(s);
  if (!m) throw new Error('Ogiltig tid: ' + s);
  return (+m[1] * 3600 + +m[2] * 60 + +m[3]) / 86400;
}

function ut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
