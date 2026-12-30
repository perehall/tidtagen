# Tidtagen

Tidtagen är en tidtagningsapp för SLK Oxelösunds öppna träningstävlingar (triathlon, senare swimrun) på Jogersö, onsdagar. En tidtagare, masstart, namn istället för nummerlappar, 10-15 deltagare.

## Regler
- Svenska i allt användarvänt (gränssnitt, README, commit-meddelanden får vara på svenska). Rätt svensk terminologi, inga onödiga anglicismer.
- Inga emojis och inga hashtags, heller inte i genererad delningstext.
- Appen ska förbli fristående: inga beroenden till Claude/Anthropic, inga externa tjänster utöver klubbens eget Google Kalkyl via Apps Script. Inga CDN-beroenden, allt offline.
- Enkelhet först. Gränssnittet följer iOS-känsla, stora tryckytor, en tidtagare med en hand.

## Arkitektur
- `app/index.html`: hela appen i en fil. Tillstånd i localStorage (`slk-tid-triathlon-v1`). Ren logik i `<script id="logic">` (buildRows, toTable, summary, shareText, toCSV, toArchive), UI i `<script id="ui">`.
- Arkivmodul i appen: nyckel `slk-arkiv-v1` (url, token, auto), kö `slk-arkiv-ko-v1`. POST text/plain JSON till Apps Script, kö med omförsök (online-händelse och var 30:e sekund). Idempotent per tävlings-id (start-tid).
- `app/sw.js`: offline-cache. Höj `VERSION` vid varje ändring i appfilerna, annars får telefonerna inte uppdateringen.
- `arkiv-skript/Code.gs`: Apps Script bundet till kalkylarket SLK Resultatarkiv. Delad nyckel `NYCKEL` (aldrig i git i skarpt läge, committa bara platshållaren `byt-mig`). Rader 2-1501, id i kolumn X.
- `arkiv-skript/bygg_arkiv.py`: openpyxl-generator för arkivets flikar (Topplistor, Resultat, Regler). Endast klassiska formler (COUNTIFS, SUMIFS, LARGE, INDEX/MATCH), inte QUERY/UNIQUE/FILTER, för att de inte klarar xlsx-import.
- Cup: 10 poäng för start (inkl. DNF), +3/+2/+1 för plats 1/2/3 per distans.

## Test
`npm install && npm test` (jsdom och en Apps Script-mock, ingen nätverksåtkomst). Alla tester ska vara gröna före push; Pages-workflowen kör dem och publicerar `app/`.

## Ej verifierat än
Riktig Apps Script-distribution, installation på riktig telefon, offlinekö ute vid banan, ljud/vibration.

## Idéer framåt
Swimrun-version (lag), vågstart per distans, delat läsläge för resultat.
