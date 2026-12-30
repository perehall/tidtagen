# Tidtagen – fristående app från SLK Oxelösund

Tidtagen är tidtagningen för träningstävlingarna på Jogersö. Resultaten sparas automatiskt i ert eget Google-kalkylark (SLK Resultatarkiv) när alla är i mål. Ingen del av systemet beror på Claude eller Anthropic.

Innehåll:
- index.html, sw.js, manifest.webmanifest, icon*.png/svg: själva appen (en vanlig webbplats, fungerar offline)
- arkiv-skript/Code.gs: litet skript som tar emot resultaten och lägger dem i kalkylarket

## Engångsinstallation (ca 10 minuter)

### 1. Arkivet (Google Kalkyl)
1. Öppna kalkylarket SLK Resultatarkiv.
2. Meny: Tillägg > Apps Script.
3. Ersätt innehållet med texten i arkiv-skript/Code.gs.
4. Ändra raden `const NYCKEL='byt-mig'` till ett eget lösenord (det är arkivnyckeln).
5. Spara. Välj Distribuera > Ny distribution > typ Webbapp.
   - Kör som: Jag
   - Vem har åtkomst: Alla
6. Godkänn behörigheterna och kopiera webbappens URL (slutar på /exec).

### 2. Lägg appen på nätet
Appen är några statiska filer. Valfri statisk webbhost fungerar:
- Netlify Drop (app.netlify.com/drop): dra in hela mappen (utan arkiv-skript om du vill).
- eller GitHub Pages: ladda upp filerna i en repo och slå på Pages.
Adressen måste börja med https.

### 3. Koppla appen till arkivet
1. Öppna adressen på telefonen. Tryck på Arkivinställningar.
2. Klistra in URL:en från steg 1 och arkivnyckeln.
3. Tryck Testa anslutningen. Det ska stå Ansluten till "SLK Resultatarkiv". Tryck Spara.
4. Lägg appen på hemskärmen (iPhone: Dela > Lägg till på hemskärmen. Android: menyn > Installera app).

## Så fungerar det på onsdagen
Starta, tidta som vanligt. När sista deltagaren är i mål sparas resultatet i arkivet av sig självt. Saknas nät hamnar det i en kö och skickas när telefonen är uppkopplad igen. Knappen Spara i arkivet kan tryckas igen: samma tävling skrivs över, aldrig dubbelt.

Dela länken till kalkylarket i Facebookgruppen: Dela > Alla med länken > Läsare. Det gör ni själva i Google Drive.

## Underhåll
- Ändrar du appfilerna: höj `VERSION` i sw.js så att telefonerna hämtar den nya versionen.
- Ändrar du Code.gs: Distribuera > Hantera distributioner > redigera > Ny version (URL:en är densamma).
- Kalkylarket rymmer 1500 resultatrader. Starta ett nytt ark när det är fullt.
- Flytta gärna ägandet av kalkylarket till klubbens konto (slk.triathlon) så att det inte hänger på en person.
- Resultat finns också som CSV-nedladdning i appen om arkivet skulle krångla.
