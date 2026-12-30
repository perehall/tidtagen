# Tidtagen – fristående app från SLK Oxelösund

Tidtagen är tidtagningen för träningstävlingarna på Jogersö. Resultaten sparas automatiskt i ert eget Google-kalkylark (SLK Resultatarkiv) när alla är i mål. Ingen del av systemet beror på Claude eller Anthropic.

Innehåll:
- app/: själva appen (en vanlig webbplats utan byggsteg, fungerar offline)
- archive-script/Code.gs: litet skript som tar emot resultaten och lägger dem i kalkylarket

## Engångsinstallation (ca 10 minuter)

### 1. Arkivet (Google Kalkyl)
1. Öppna kalkylarket SLK Resultatarkiv.
2. Meny: Tillägg > Apps Script.
3. Ersätt innehållet med texten i archive-script/Code.gs.
4. Spara. Öppna Projektinställningar (kugghjulet) och välj Lägg till skriptegenskap längst ned. Egenskapen ska heta `ACCESS_KEY` och värdet är er arkivnyckel: minst 20 slumpade tecken, gärna från en lösenordshanterare. Skriv aldrig nyckeln i själva koden, för den följer med om någon kopierar kalkylarket.
5. Gå tillbaka till redigeraren. Välj Distribuera > Ny distribution > typ Webbapp.
   - Kör som: Jag
   - Vem har åtkomst: Alla
6. Godkänn behörigheterna och kopiera webbappens URL (slutar på /exec).

### 2. Lägg appen på nätet
Appen är några statiska filer. Valfri statisk webbhost fungerar:
- Netlify Drop (app.netlify.com/drop): dra in mappen app.
- eller GitHub Pages: lägg projektet i ett repo och välj GitHub Actions under Settings > Pages. Varje push till main testas och publiceras.
Adressen måste börja med https.

### 3. Koppla appen till arkivet
1. Öppna adressen på telefonen och lägg appen på hemskärmen (iPhone: Dela > Lägg till på hemskärmen. Android: menyn > Installera app).
2. Öppna appen från hemskärmen, välj Resultat och tryck på Arkivinställningar. Gör det i den ordningen: på iPhone har hemskärmsappen egen lagring.
3. Klistra in URL:en från steg 1 och arkivnyckeln.
4. Tryck Testa anslutningen. Det ska stå Ansluten till "SLK Resultatarkiv". Tryck Spara.

## Fler tidtagare
Skicka appens adress, skriptets adress och arkivnyckeln privat, aldrig i Facebookgruppen. Tidtagaren gör sedan steg 3 på sin telefon. Det behövs varken Google-konto eller åtkomst till kalkylarket. En pågående tävling finns bara på telefonen där den startades.

Slutar någon, eller försvinner en telefon: ändra värdet på `ACCESS_KEY` under Projektinställningar och ge den nya nyckeln till dem som är kvar. Den gamla slutar gälla direkt, ingen ny distribution behövs.

Alla som får redigera kalkylarket kan också läsa nyckeln. Ge därför bara läsbehörighet till andra.

## Så fungerar det på onsdagen
Starta, tidta som vanligt. När sista deltagaren är i mål sparas resultatet i arkivet av sig självt. Saknas nät hamnar det i en kö och skickas när telefonen är uppkopplad igen. Knappen Spara i arkivet kan tryckas igen: samma tävling skrivs över, aldrig dubbelt.

Dela länken till kalkylarket i Facebookgruppen: Dela > Alla med länken > Läsare. Det gör ni själva i Google Drive.

## Underhåll
- Ändrar du appfilerna: höj `VERSION` i sw.js så att telefonerna hämtar den nya versionen.
- Ändrar du Code.gs: Distribuera > Hantera distributioner > redigera > Ny version (URL:en är densamma).
- Kalkylarket rymmer 1500 resultatrader. Starta ett nytt ark när det är fullt.
- Flytta gärna ägandet av kalkylarket till klubbens konto (slk.triathlon) så att det inte hänger på en person.
- Resultat finns också som CSV-nedladdning i appen om arkivet skulle krångla.
