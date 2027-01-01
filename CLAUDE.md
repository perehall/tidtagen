# Tidtagen

Tidtagen är en tidtagningsapp för SLK Oxelösunds öppna träningstävlingar (triathlon, senare swimrun) på Jogersö, onsdagar. En tidtagare, masstart, namn istället för nummerlappar, 10-15 deltagare.

## Regler
- Svenska i allt användarvänt (gränssnitt, README, commit-meddelanden får vara på svenska). Rätt svensk terminologi, inga onödiga anglicismer.
- Engelska i all kod: filnamn, variabler, kommentarer, testtexter och interna värden. Undantag är det användaren ser, även felmeddelanden från `Code.gs` samt kalkylarkets flikar och rubriker.
- Inga emojis och inga hashtags, heller inte i genererad delningstext.
- Appen ska förbli fristående: inga beroenden till Claude/Anthropic, inga externa tjänster utöver klubbens eget Google Kalkyl via Apps Script. Inga CDN-beroenden, allt offline.
- Enkelhet först. Gränssnittet följer iOS-känsla, stora tryckytor, en tidtagare med en hand.

## Arkitektur
- Appen är vanliga statiska filer i `app/` utan byggsteg eller moduler. Skripten laddas i ordning från `index.html` och delar globala namn.
  - `logic.js`: ren logik utan DOM (tillstånd, registrering, resultat, export). Tillståndets fält är beskrivna överst. Benen definieras i `COURSE_BASIC`/`COURSE_FULL`. Testas direkt med `require`.
  - `archive.js`: sändning till Apps Script. Nyckel `tidtagen-archive-v1` (url, token, auto), kö `tidtagen-archive-queue-v1`. POST text/plain JSON, omförsök vid online-händelse och var 30:e sekund. Idempotent per tävlings-id (starttid).
  - `effects.js` (ljud, vibration, konfetti), `icons.js` (SVG), `style.css`.
  - `ui.js`: allt gränssnitt. Tävlingen ligger i `S` (localStorage `tidtagen-race-v1`), skärmens tillfälliga val i `view`. Ändra `S` och anropa `commit()`, som sparar och ritar om.
- `app/resultat/`: den gamla publika resultatsidan. Den publicerade sidan ligger sedan 2027-01-01 i hemsidans projekt (`slktriathlon.github.io/resultat/`), och `index.html` här skickar besökare dit. Ändringar görs där. Beskrivning av koden (egen sida, inte offline-cachad). `config.js` har skriptets adress, `results-logic.js` ren logik, `results.js` vyerna (`#datum`, `#cup-år`, `#km`, `#rekord-distans`). Varje distans har en egen färg på hela sidan (`.dist-*` i `results.css`). Återanvänder `../style.css`. Kalkylarket är källan, sidan räknar inte om placering eller poäng.
- `app/sw.js`: offline-cache. Filerna hämtas bara ur den egna versionen, så höj `VERSION` vid varje ändring i appfilerna, annars får telefonerna aldrig uppdateringen. Nya filer ska in i `FILES` (testas).
- `archive-script/Code.gs`: Apps Script bundet till kalkylarket SLK Resultatarkiv. Delad nyckel i skriptegenskapen `ACCESS_KEY`, aldrig i koden: den som kopierar kalkylarket får med sig koden men inte egenskaperna. Rader 2-1501, id i kolumn X. `readResults` driver resultatsidan: lämna aldrig ut mer än det som ska synas där. Har skriptegenskapen `MEMBER_CODE` ett värde krävs medlemskoden, som sidan skickar med POST (`action: 'results'`). Kontrollen sker i skriptet, aldrig bara på sidan. `onEdit` räknar om placeringar när någon rättar för hand och märker id:t med ` rättad`, så att appen inte skriver över.
- `archive-script/build_archive.py`: openpyxl-generator för arkivets flikar (Topplistor, Resultat, Regler). Endast klassiska formler (COUNTIFS, SUMIFS, LARGE, INDEX/MATCH), inte QUERY/UNIQUE/FILTER, för att de inte klarar xlsx-import.
- Cup: en ställning per distans, Sprint och Supersprint var för sig (`CUP_DISTANCES`). Andra distanser, som Olympisk, räknas inte. 10 poäng för start (inkl. DNF), +3/+2/+1 för plats 1/2/3.

- Klubbmästare: fliken Klubbmästare (År, Distans, Klass, Namn, Tid) fylls i för hand, eftersom klass och medlemskap inte går att räkna fram ur resultaten. Länken KM visas bara när fliken har rader.

## Test
`npm install && npm test` (Nodes testkörare, jsdom och en Apps Script-mock, ingen nätverksåtkomst). UI-testerna startar appen via `test/helpers/app.js`; spola klockan med `forward(ms)` i stället för att vänta. Alla tester ska vara gröna före push; Pages-workflowen kör dem och publicerar `app/`.

## Ej verifierat än
Riktig Apps Script-distribution, installation på riktig telefon, offlinekö ute vid banan, ljud/vibration.

## Idéer framåt
Swimrun-version (lag), vågstart per distans, liveresultat på resultatsidan (appen skickar mellantider under loppet, utan att tidtagningen väntar på nätet).
