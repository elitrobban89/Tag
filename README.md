# MiniPrisTåget

[![Build & Test](https://github.com/elitrobban89/Tag/actions/workflows/maven.yml/badge.svg)](https://github.com/elitrobban89/Tag/actions/workflows/maven.yml)

Tågsökningsapp med MiniPris-deals inbyggd via iframe på [elitrobban.se/minipristaget](https://elitrobban.se/minipristaget/).

## Funktioner

### Sökning & avgångar
- **Avgångar** – riktiga kommande avgångar från Trafikverket Open Data, passerade tåg filtreras bort
- **Stationsautocomplete** – skriv "Göt" → Göteborg, "Sto" → Stockholm, "Mal" → Malmö. Debounced fetch mot `/api/stations`, tangentbordsnavigation (↑/↓/Enter/Escape)
- **GPS** – hittar automatiskt närmaste tågstation (hoppar över GPS om från-fältet redan är ifyllt)
- **Auto-imorgon** – om inga fler tåg kvar idag byter appen automatiskt till morgondagens avgångar med gul notis
- **Svensk tidszon** – servern kör UTC men all tidslogik använder `Europe/Stockholm`

- **Restid när ankomsten saknas** (2026-12-19) – ibland saknar Trafikverket tågets ankomst vid målet. Då räknas restiden till tågets sista kända stopp, och bara resten uppskattas. En ankomst ett dygn bort hör till nästa dags tåg och används aldrig (tåg 2026 visade 27 h 34 min)
- **Resekartan över midnatt** (2026-12-19) – samma tågnummer går varje dag, och hämtningen får med slutet av gårdagens tur. Koden delar upp raderna per tur och väljer den som går från påstigningen den sökta dagen. Saknas ankomsten vid målet ritas målet ändå, utan tid

### Priser & klasser
- **MiniPris** – kraftigt rabatterade flash-priser med överstruket ordinariepris och rött MiniPris-badge
- **Reseklasser** – expanderbart val av 2 klass, 2 klass Lugn eller 1 klass med SJ:s förmåner och prislogik
- **Klasslåsning** – vald klass låses när man går vidare till platskarta, kan inte ändras i efterhand

### Vagnsskisser & platsval
- **Planskiss ovanifrån** – platsvalet är en ritning av vagnen: sätena i 2+2 kring mittgången, radnummer, dörrar i ändarna och klickbara platser
- **Toalett & bistro inritade** – faciliteterna sitter på sin faktiska radposition i skissen, inte som en fotnot
- **Fönster, gång och bord** – ytterkolumnerna markeras som fönsterplatser, kolumnerna mot gången som gångplatser, och bordsgrupper (fyrsits mot varandra) ritas ut; tooltipen säger vilken typ platsen är
- **Tågsilhuett** – hela tågsättet ovanför platskartan, ritat ur samma skiss: vagnslängderna är proportionella mot antalet rader, vald vagn lyser och en prick visar var i tåget din plats sitter
- **Avstånd som siffror** – när du valt plats står det "1 rad till närmaste toalett · 4 rader till bistron"; avståndet räknas i en global radkoordinat som korsar vagnsgränser
- **En källa** – `TrainLayoutService` är enda stället vagnsuppsättningen bor. Platskartan, silhuetten, chattens skiss och AI:ns systemprompt läser samma data, så de kan inte säga emot varandra. Hämtas som JSON via `GET /api/train-layout?layout=<id>`, och `&format=text` ger exakt den skisstext AI:n får se (`vagnskiss://<id>`)
- **Fem tågtyper** – X2000 (3 vagnar), SJ 3000 / X55 (4 vagnar med bistrovagn), X74, Snälltåget och MTR Express
- **Klassbaserad vagn** – automatiskt rätt vagn baserat på vald klass (1 klass → Vagn 3 på X2000)
- **Regionaltåg** – visar "Öppen placering" istället för platskarta för lokaltåg
- **Platsbeläggning** – deterministisk men realistisk: färre platser kvar = mer fullsatt karta
- **Swish-betalning** – demo-flöde med `swish://` deep link, spinner och bokningsbekräftelse
- **Platser räknas ned** – efter betalning minskar antalet platser kvar i realtid

### Vilken tågtyp går egentligen?
Trafikverkets öppna API anger **aldrig** fordonstyp — bara tågnummer, tider, destination och (ibland) operatör. `resolveModel` avgör därför i sex lager:

1. **Bekräftat tågnummer** – t.ex. 442 och 452 Göteborg C → Stockholm C körs med SJ 3000, övriga direkttåg med X2000
2. **Bekräftad avgång** – från/till/avgångstid, för tåg där numret inte är känt
3. **Produktnamn** – `ProductInformation` skiljer "SJ Snabbtåg" från "SJ Regional"
4. **Destination** – SJ mot Sundsvall/Östersund/Oslo/Umeå = SJ 3000
5. **Operatörstabellen** – operatören (`TrainOwner`) till tågtyp, inventerad 2026-09-27 över 38 stationer ett helt dygn
6. **Tågnummerserie** – när operatörsfältet saknas helt: 1xxx och 20xxx Öresundståg, 3xxx och 13xxx Västtrafik, 6xxxx SJ Regional, 4xx SJ snabbtåg

Lager 1–2 och 6 är kurerad kunskap avläst ur verklig data, **inte officiella regler** — de behöver ses över vid tidtabellsskifte.

### Trafikverkets API-omläggning 2026-09-02

Datamängden `TrainAnnouncement` flyttades till namespace **`rail.trafficinfo`**, och frågan är omlagd i förväg (2026-08-19) så att skiftet inte märks i drift. Tjänsten frågar nu med `namespace="rail.trafficinfo"` och **schemaversion 2.0** — den senare kräver namespace och gick alltså inte att använda tidigare.

Frågor upp till schemaversion 1.9 dirigeras om automatiskt av Trafikverket, så den gamla frågan hade fortsatt fungera. Ändringen gjordes ändå: omdirigeringen är en övergångslösning, och natten 1–2 september väntas avbrott under själva skiftet.

**Den nya datamängden sorterar inte som den gamla, och det står inte i Trafikverkets notis.** Uppmätt mot skarpt API för Göteborg C med identiskt filter och limit:

| Fråga | Första träffarna |
|---|---|
| utan namespace | 18:04 · 18:05 · 18:10 · 18:11 · 18:15 |
| med namespace | **21:00 · 22:20 · 23:20** · 18:04 · 18:05 |

Eftersom `limit` kapar listan på API-sidan och avgångarna aldrig sorteras om i Java hade ett ensamt namespace-tillägg tyst visat kvällens sista tåg i stället för de närmaste — inget hade kastat, inget test hade fallit (de kör mot fixturer). Därför bär frågan **`orderby="AdvertisedTimeAtLocation"`**, och de två attributen hör ihop: tas orderby bort återkommer felet utan att något larmar.

Bytet till 2.0 gjordes efter att svaren jämförts fält för fält mot 1.8 på skarpt API, både för tåg i tid och för 25 försenade: `AdvertisedTrainIdent`, `AdvertisedTimeAtLocation`, `EstimatedTimeAtLocation`, `ToLocation`, `TrainOwner`, `Canceled` och `ProductInformation` var identiska. Nya fält i 2.0 påverkar inte tjänsten — `INCLUDE`-listan styr vad som hämtas.

`TrainStation`-frågan (schemaversion 1) berörs inte av omläggningen; det är en annan datamängd.

### Återresa & kombinerad bokning
- **Spara utresa** – väljer man "Lägg till återresa" istället för att betala direkt sparas utresans vagn och platsnummer automatiskt
- **Kombinerad checkout** – när man sedan valt sittplats på återresan visas en gemensam Swish-kassa med båda resorna och ett totalpris
- **En Swish-betalning** – utresa + återresa betalas i en enda transaktion; båda platserna bokas och räknas ned i samma steg
- **Återresemodul** – omvänd rutt med datumväljare (default nästa dag), eget sök och platskarta

### Mina bokningar
- **Bokningshistorik** – knapp i headern med badge-räknare efter varje genomförd betalning
- **Bokningskort** – visar bokningsref, rutt, datum, avgångstid, plats, klass och pris
- **Demo-reset** – listan återställs automatiskt efter 5 minuter (demo-läge)

### AI-chatt
- **Kontextkänslig chatbot** – läser automatiskt av din sökning och vet exakt vilka avgångar som visas: operatör, avgångstid, pris, restid och platser kvar. Söker du Göteborg C → Stockholm C ser AI:n alla avgångar och kan direkt svara "avgång 07:45 MTRX är snabbast men har inga platser — nästa med MiniPris är 09:15"
- **Avgångsfokuserad kontext** – klickar du på ett avgångskort för att expandera det fokuseras chatboten automatiskt på just den avgången. Kontextbaren uppdateras till t.ex. "🚂 15:05 – 19:15 · 4h 10min · Göteborg → Stockholm", snabbchipsen byts till avgångsspecifika (🪑 Vilken klass?, 🛜 WiFi & 5G, 🧳 Bagage, 🗺 Till centrum) och en intro-bubbla visas med tider, pris och platser kvar. Väljer du ett annat kort uppdateras kontexten direkt.
- **Snabbast och billigast räknas av koden** (2026-12-19) – hela avgångslistan följer med även när en avgång är vald, med snabbaste och billigaste tåget uträknat. Förut såg AI:n bara det valda tåget och kallade det snabbast
- **Tågassistent** – hjälper med billigaste biljett, snabbaste avgång och var det finns platser kvar just nu
- **Glassmorphism-design** – blå/mörkblå panel med `backdrop-filter: blur(24px)`
- **Chattikonen är ett Rc-ellok i 3D** – Tågabs Rm 1261 i silver och rött (Bo'Bo', hytt i båda ändar, strömavtagare). Hjulen snurrar, strömavtagaren slår gnistor mot kontaktledningen, loket vrider sig i perspektiv och hela knappen svävar. Knappen sitter **uppe till höger**: bredvid appkortet på bred skärm och i sidhuvudets hörn när skärmen är smalare än kortet. Förut satt den i underkanten, som i den 850 px höga iframen på elitrobban.se hamnade under vikkanten
- **"4 stopp · inget byte" i stället för "direkt"** – ordet direkt lästes som non-stop på en X2000 som stannar fyra gånger. Avgångskorten hämtar antalet stopp på vägen för hela listan med EN Trafikverket-fråga (`/api/stop-counts`, `IN` på tågnumren) och skriver "inget byte" tills svaret kommit. Chatten får samma tal
- **Resekartan följer tågets verkliga stopp** – för ett direkttåg hämtas tågets alla annonserade stopp ur Trafikverket (`/api/train-stops`). Linjen ritas genom dem, mellanstationerna blir prickar med namn och tid, och under kartan finns "Visa alla stopp". AI:n får också stopplistan och kan svara på "stannar tåget i Skövde?". Exempel: SJ Regional 177 Stockholm–Göteborg, 5 h 16 min, stannar på 18 stationer via Västerås och Örebro och står en halvtimme i Örebro C
- **Snabbknappar** – 💰 Billigast, ⚡ Snabbast, 🎫 Platser kvar, 🤖 Ge råd (byts till avgångsspecifika vid expanderat kort)
- **Kontext-bar** – visar aktuell rutt + antal avgångar vid sökning, eller specifik avgångstid vid fokuserat kort
- **Markdown** – svarar med **fetstil** och `- listor` som renderas till HTML
- **Rensa** – knapp för att starta ett nytt samtal och återställa avgångsfokus
- **Expandera-läge** – chevron-knapp i chattens header växlar mellan normalt bottenkort och stort läge: helskärmsark på mobil (FAB:en döljs), 560 px bred panel med full höjd på desktop. Bra för långa svar, vagnsskisser och tågbilder. Läget sparas i `localStorage` (`tc-chat-max`) och överlever omladdning. Att FAB:en döljs bara när panelen både är expanderad och öppen är en ren CSS-regel — se nästa punkt
- **Klassbaserat chattillstånd** – chattens tillstånd bor i klasser, aldrig i inline `style.display`. Öppet/stängt är `body.tc-chat-open`, expanderat är `body.tc-chat-max`, och snabbknappsraden döljs med `.tc-quick-off` när samtalet börjat. Poängen är att CSS då kan uttrycka villkor som JS annars måste hålla synkade: `body.tc-chat-open.tc-chat-max .tc-fab-wrap { display: none }` döljer flytknappen exakt när panelen är både expanderad och öppen, och `body.tc-chat-max .tc-quick:not(.tc-quick-off)` tar tillbaka snabbknapparna i liggande expanderat läge utan att krocka med JS-tillståndet. Inline `display` vinner över hela cascaden, så varje CSS-regel på samma element hade blivit tyst verkningslös — det var den buggen som gjorde att snabbknapparna dök upp igen i liggande läge efter en rensning. Enda vägen in i öppet-läget är `tcIsOpen()` / `tcSetOpen()`
- **Mobilanpassad panel** – chatten är ett bottenkort som lämnar sidan bakom synlig, inte en fullskärmsöverlagring: höjdtaket är `min(440px, 58dvh)` (`dvh` så att mobilens adressfält inte spräcker höjden) och panelen spänner `left/right: 10px` i stället för fast bredd. Medvetet val — chatten highlightar avgångskort och väljer platser i sidan bakom sig, och fullskärm hade dolt exakt det. I liggande läge sänks taket till `min(300px, 70dvh)` och snabbknapparna döljs
- **Tåginformation** – AI:n känner till tågtyper (X2000, SJ 3000/X55, MTRX, Öresundståg m.fl.), WiFi/5G och satellituppkoppling ombord, vilka tåg som går var, och restider för topp 5-rutter
- **Tågbilder** – när AI:n nämner en tågtyp (X2000, SJ 3000, MTRX X74, Öresundståg, Snälltåget, MTR Express, Västtåg X61) visas motsvarande tågfoto automatiskt under svaret. SJ Regional visar X40-dubbeldäckaren och SJ InterCity Rc6 med vagnar, riktiga foton från Wikimedia Commons med fotokredit under bilden. Väljer man en avgång visar chatten samma bild som avgångskortet
- **Var finns toaletten?** – frågor om toalett, bistro eller närmaste plats besvaras med vagn och radnummer ur vagnsskissen, och skissen ritas upp under svaret med källhänvisning (`vagnskiss://<id>`). Har du valt plats är avstånden redan uträknade: "närmaste toalett i vagn 2, ≈1 rad bort; bistron i vagn 3, ≈4 rader"
- **Föreslår ledig plats** – "föreslå en ledig fönsterplats närmast bistron" ger ett konkret förslag plus klickbara knappar som öppnar platskartan och väljer platsen direkt. Filter finns för fönster-, gång- och bordsplats. Beläggningen bor i platskartan och skickas med frågan, så servern aldrig gissar vilka platser som är bokade — och prompten får bara rekommendera ur den listan
- **Streaming-svar** – svaret strömmar direkt token för token från Groq till chatbubblan utan att vänta på hela svaret, via `/api/chat/stream` (SSE); automatisk fallback till `/api/chat` om webbläsaren saknar ReadableStream-stöd
- **Dynamiska follow-up chips** – efter varje svar visas 2–3 kontextuella snabbknappar baserade på vad AI:n svarade (tågtyp, pris, WiFi, restid)
- **Avgångshighlighting** – om AI:n nämner en avgångstid (t.ex. "07:45") scrollas och highlightas det avgångskortet automatiskt i listan
- **Rate limiting** – chatboten begränsad till 10 meddelanden per IP per minut (glidande fönster)
- **Historiktrimning** – max 8 meddelanden skickas till Groq per anrop, äldre meddelanden klipps bort för att hålla token-användningen i schack
- **Cache** – destinationsförslag (`/suggest`) cachas 2 h per (from+kategori); nåbara destinationer per startstation cachas 30 min; avgångssvar cachas 2 min per from+till+datum

### Övrigt
- **Skeleton loader** – animerade shimmer-platshållare visas omedelbart när sökning startar, ersätts av riktiga avgångskort när svaret kommer
- **Favoritresor** – hjärtknapp i sökresultatet sparar aktuell rutt (Från → Till) i webbläsaren; sparade rutter syns som snabbknappar under sökformuläret; max 5 favoriter, enkelt att ta bort
- **Dela avgång** – 🔗-knapp på varje avgångskort genererar en delbar länk med från/till/datum som URL-parametrar; `navigator.share` på mobil, kopierar till urklipp på desktop; sidan auto-söker direkt om URL-parametrar finns vid sidladdning
- **Uppstartsskärm** – glaskort framför tåget i soluppgångsscenen med tekniken och live-trafiken: Java- och Spring Boot-versionen ur den körande JVM:en, Groq-modellen, antal stationer, tåg i trafik just nu, avgångar kommande timmen och punktlighet (`/api/splash`, Trafikverket, cachat en minut). Foten visar autodeployens branch och commit från Render. En uppgradering till Java 28 syns av sig själv. CarAdvice nattrutin kontrollerar varje natt att uppgifterna stämmer (splash-vakten)
- **Linjekartan** – stationsnamn vid prickarna (knutpunkter alltid, övriga vid inzoomning) och klickbara linjer som listar sina stationer i ordning. SJ Regional Stockholm–Västerås–Örebro–Göteborg har tågets riktiga stopp
- **Linjerna följer rälsen** (2026-12-20) – linjekartan och chattens resekarta ritar tågen längs järnvägens verkliga dragning i stället för raka streck. `static/rals.json` (144 kB) är Sveriges persontågsnät: 1 005 stationer och 13 200 km räls ur OpenStreetMap, förenklat till 12 meters noggrannhet. `linjekarta.js` söker den snabbaste vägen i nätet mellan stationerna (`vagMellan`). Där flera bolag delar räls läggs färgerna sida vid sida, några bildpunkter isär. Linjernas stopp är kontrollerade mot Trafikverket. Bygg om nätet med `node karta/hamta-osm.js` och sedan `node karta/bygg-rals.js`
- **Linjekartan i 3D** (2026-12-20) – kartan ritas med MapLibre GL och går att luta och vrida. Linjerna är upphöjda band med skugga, sida vid sida där flera bolag delar räls. Ett tryck visar alla linjer på platsen med deras stationer, och den valda lyser medan resten tonas ned. Namn som skulle krocka visas först när man zoomar in. Chattens resekarta använder fortfarande Leaflet
- **Fler linjer på kartan** (2026-12-20) – 60 linjer i stället för 24, varje linje jämförd med ett riktigt tåg i Trafikverkets data. Krösatågen har egen färg och knapp med tolv linjer, bland annat Emmaboda–Karlskrona. Nya är också Kust till kust Göteborg–Kalmar, Tåg i Bergslagen, Pågatågen och SL:s pendeltåg
- **Välj resan på kartan** (2026-12-20) – tryck på två stationer i 3D-kartan: den första blir Från, den andra Till. Resan lyser vit längs rälsen, fälten fylls i och "Visa avgångar" söker direkt (`valjStation`, `visaResa` i `linjekarta.js`). Knappen under Sök resa visar de riktiga linjerna med tåg som rullar; bilden `linjer.svg` ritas av `node karta/bygg-bild.js` och görs om av veckojobbet när rälsnätet ändras
- **3D-karta i chatten** (2026-12-20) – den valda resan ritas i samma 3D-stil med ett tåg som kör sträckan (`mptRuttkarta`). Skriv "visa kartan" så kommer den direkt, utan AI-anrop. De tre senaste kartorna är levande, äldre blir stillbilder eftersom webbläsaren bara klarar ett visst antal. Leaflet används inte längre
- **Rätt bilder på Krösatågen** (2026-12-20) – X11 på banor med kontaktledning och Itino på dieselbanorna (`arDieselbana` i `TrainModelService`). Trafikverket anger inte fordonet, så det är den vanligaste tågtypen på banan. De nya tågen från CAF väntas 2027
- **Nytt utseende** (2026-12-20) – appen är en tjock platta med luft ovanför, upphöjda knappar, ett tåg längs sidhuvudet, Groq-märket i högra hörnet och tätare avgångskort med fotot till vänster. Demolappen ligger under chattknappen
- **Hela resan med tider** (2026-12-20) – ett utfällt avgångskort visar varje tåg, alla stationer på vägen med tider och en gul rad med var man byter och hur länge. Samma förlopp står i chatten, stoppen ritas på chattens karta och AI:n får tiderna (`static/forlopp.js`, `/api/train-stops`). Klasserna är tre små knappar, och vad som ingår ligger bakom "Vad ingår?".
- **Egen kalender** (2026-12-20) – datum väljs i en månadsvy i appens stil, med pilar för dagen före och efter, snabbval och båda datumen i samma steg vid tur och retur (`static/datumval.js`). I resultatlistan byter ‹ › dag utan ny sökning i formuläret.
- **Ny chattikon** (2026-12-20) – ett snabbtåg med vagnar, snett framifrån i stil med X2000, i stället för ett lok från sidan.
- **Veckokoll av tågnätet** (2026-12-20) – varje måndag hämtar `.github/workflows/tagnat.yml` rälsen på nytt och jämför linjernas stopp med Trafikverkets tåg (`karta/kolla-linjer.js`). Ett nytt nät läggs ut av sig självt om alla linjer fortfarande hittar räls. Har en linje ändrats öppnas ärendet "Veckokoll: tågkartan"; linjelistan ändras aldrig automatiskt
- **AI-förslag** – tre kategoriknappar (Storstad / Natur / Strand) via Groq AI
- **CO2-besparing** – visar kg CO2 sparat jämfört med bilresa
- **Mobilanpassad** – responsiv layout med media queries för smala skärmar; chattpanelens brytpunkt ligger på 640 px så att även bredare telefoner (Pixel 412 px, iPhone Pro Max 430 px) träffas, plus en egen regel för liggande läge (`max-height: 480px`)
- **UptimeRobot** – övervakar tjänsten, men håller den inte vaken
- **PWA-stöd** – `manifest.json` gör appen installerbar på Android/iOS via "Lägg till på startskärm"

## Bildkällor

| Bild | Källa | Licens |
|---|---|---|
| `train-sj-3000.jpg` | [SJ X55 på Wikimedia Commons](https://commons.wikimedia.org/wiki/File:SJ_X55.jpg) (foto: SJ AB) | CC BY 3.0 |
| `train-sj-x40.jpg` | [SJ X40 på Örebro C, Wikimedia Commons](https://commons.wikimedia.org/wiki/File:SJ_X40,_%C3%96rebro_Central_-_20260411_-_25.jpg) (foto: AleWi) | CC BY-SA 4.0 |
| `train-sj-rc6-regional.jpg` | [SJ Rc6 1407 i Göteborg, Wikimedia Commons](https://commons.wikimedia.org/wiki/File:2011-06-23_0283_SJ_Rc6_1407_i_G%C3%B6teborg.jpg) (foto: G och J) | CC BY 4.0 |
| `train-krosatag-x11.jpg` | [X11 Krösatåg på Älmhults station, Wikimedia Commons](https://commons.wikimedia.org/wiki/File:X11_Kr%C3%B6sat%C3%A5g_p%C3%A5_%C3%84lmhults_station_februari_2020.jpg) (foto: Pellesvensson), beskuren | Public domain |
| `train-krosatag-itino.jpg` | [JLT Y31 1405 i Värnamo, Wikimedia Commons](https://commons.wikimedia.org/wiki/File:JLT_Y31_1405_in_V%C3%A4rnamo.jpg) (foto: Rasmus 28), beskuren | CC BY-SA 4.0 |

Krediten visas i appen: som hovertext på avgångskortets miniatyr och som rad under bilden i platsväljaren.

## Teknikstack

| Lager | Teknik |
|---|---|
| Backend | Java 27, Spring Boot 4.2.0, Thymeleaf |
| Avgångsdata | Trafikverket Open Data API — `TrainAnnouncement` i namespace `rail.trafficinfo`, schemaversion 2.0 |
| AI-chatbot | Groq API (`openai/gpt-oss-120b`, `reasoning_effort: low`), avgångskontextuell, max 8 meddelanden historik |
| AI-förslag | Groq API (`openai/gpt-oss-120b`, `reasoning_effort: low`), cache 2 h per (from+kategori) |
| Deploy | Render (Docker, free tier), autodeploy från `main`. **Startcache sedan 2026-12-19:** när imagen byggs startas appen en gång, och Javas startcache (`app.aot`, JEP 514) sparas i den. Där ligger klasserna redan inlästa och länkade, ett arbete som Java annars gör om vid varje start. Tjänsten vaknar då på 19 sekunder i stället för 68, uppmätt lokalt med 0,1 processorkärna. JVM-flaggorna i Dockerfilen måste vara desamma när cachen spelas in och när appen körs. Statiska filer skickas med `Cache-Control: no-cache`, så att besökare får ny JavaScript direkt efter en deploy. |
| Frontend | Inbyggd via `<iframe>` i WordPress/Gutenberg |

> **Java 27 sedan 2026-09-22** (GA 15 september). Provat på riktigt innan det byttes: ren ombyggnad på JDK 27+35, klassfilsversion **71** och gröna tester — varken Mockito eller Byte Buddy behövde röras.
>
> Bygget kör på **Eclipse Temurin 27**: `eclipse-temurin:27-jdk` bygger, `eclipse-temurin:27-jre` kör och CI använder `distribution: 'temurin'`. Mellan 2026-09-22 och 2026-10-05 gick bygget på BellSoft Liberica, eftersom Temurin ännu inte hade publicerat några 27-avbildningar. Maven kommer fortfarande från **Maven-wrappern i repot** (3.9.16): `maven:3.9-eclipse-temurin-27` finns inte än, och wrappern hämtar Maven själv med wget, curl **eller bara java**.
## Tester & CI

122 tester i tre lager — ren logik, HTTP-felvägar och controller-lagret (MockMvc, tjänsterna mockas):

| Testklass | Täcker |
|-----------|--------|
| `TrainModelServiceTest` (49) | Prislogiken (MiniPris slutar på 9, klassordning, determinism), operatörsmappning, SJ 3000-valet på tågnummer, bekräftad avgång, produktnamn och destination, tågnummerserier när operatör saknas, platser kvar, restid |
| `TrainLayoutServiceTest` (11) | Vagnsskisserna: alla layouter har vagnar/toalett/bistro, SJ 3000:s fyra vagnar, avstånd till bistro och närmaste toalett över vagnsgräns, platsfakta och promptbeskrivningen, fönster-/gångplatser och bordsgrupper |
| `TrafikverketServiceTest` (31) | Avgångarnas restid och byten (2026-09-27): restiden räknas ur tågets **riktiga ankomst** vid målet, inte ur en snabbtågsgissning — ankomst efter midnatt ger rätt restid, ankomst FÖRE avgången (samma tågnummer åt fel håll, eller gårdagens tur) räknas inte, och saknad ankomst betyder att tåget inte stannar där. Byten: tåget som är framme först väljs, direkttåg och samma tågnummer blir inget byte, resor som slås av en senare avgång med samma ankomst sorteras bort, och bytesstationen måste ligga på vägen. Stationsuppslaget: stadsnamn ger centralstationen, alias (Kastrup/København), "Trollhättan C" provas utan suffix. Chattens resekarta klipper ut resenärens delsträcka |
| `GroqChatServiceTest` (5) | Meddelandelistan: systemprompt, avgångskontext, historiktrimning till 8, konfigurationskoll |
| `GroqChatServiceHttpTest` (5) | HTTP-felvägar mot lokal stubbserver: 429/401/5xx ger begripliga fel, svar utan content ger standardtext |
| `WebControllerTest` (17) | Autocomplete-sortering (prefix först), valideringsfel 400, auto-imorgon-logiken, chattens rate limit → 429, `/api/train-layout` (JSON + 404) och att skiss + platsfakta hamnar i chattkontexten |
| `SuggestControllerTest` (4) | Kategorivalidering 400, health, rate limit → 429 |

```bash
cd backend
mvn test
```

GitHub Actions ([maven.yml](.github/workflows/maven.yml)) kör testerna på varje push — badgen överst visar status.

## Projektstruktur

```
backend/
├── Dockerfile
├── pom.xml
└── src/main/
    ├── java/com/minipristaget/
    │   ├── Application.java
    │   ├── WebController.java          # GET /, POST /api/search, /api/chat, /api/chat/stream, GET /nearest-station
    │   ├── GroqChatService.java        # Avgångskontextuell AI-chatt via Groq
    │   ├── SuggestController.java      # POST /suggest (Groq AI + rate limiting)
    │   ├── TrafikverketService.java    # Hämtar stationer + avgångar (Swedish timezone)
    │   ├── TrainModelService.java      # Tågmodell-DB, prisberäkning, platsbegränsning
    │   ├── TrainDeparture.java         # Avgångsobjekt med alla berikade fält
    │   ├── TrainStation.java
    │   ├── SearchFormRequest.java
    │   └── SuggestRequest.java
    └── resources/
        ├── application.properties
        ├── static/images/              # Tågfoton per operatör
        │   ├── logo.png
        │   ├── train-sj-x2000.jpg
        │   ├── train-vy.jpg
        │   ├── train-sj-regional.png
        │   ├── train-sj-fast.png
        │   └── train-oresundstag.jpg
        ├── static/
        │   └── train-chat.js           # AI-chatbot (glassmorphism, avgångskontextuell)
        └── templates/
            ├── index.html              # Sökformulär + AJAX-resultat (glassmorphism)
            └── results.html            # Fallback Thymeleaf-vy
```

## API-endpoints

| Metod | URL | Beskrivning |
|---|---|---|
| GET | `/` | Startsida med sökformulär |
| GET | `/api/stations?q=xxx` | Stationsautocomplete – returnerar upp till 8 matchande stationer (JSON) |
| GET | `/nearest-station?lat=X&lon=Y` | Närmaste tågstation (JSON) |
| GET | `/api/train-stops?train=177&date=YYYY-MM-DD&from=…&to=…` | Tågets annonserade stopp i ordning med ankomst/avgång och koordinater, klippta till resenärens del (Trafikverket, cachat 10 min) |
| GET | `/api/station-coords?names=A|B` | Koordinater för stationer (chattens resekarta) |
| GET | `/api/stop-counts?trains=177,437&date=…&from=…&to=…` | Antal stopp på vägen per tåg, `{"177":18,"437":4}` — en Trafikverket-fråga för hela listan |
| GET | `/api/splash` | Uppstartsskärmens uppgifter: Java, Spring Boot, Groq-modell, stationer, tåg i trafik, avgångar kommande timmen, punktlighet, deploy-commit |
| POST | `/api/search` | Sök avgångar (JSON) – returnerar `autoTomorrow: true` vid auto-datumbyte |
| POST | `/api/chat` | AI-chatbot med avgångskontext (JSON) – rate limited (10/min per IP) |
| POST | `/api/chat/stream` | AI-chatbot streaming (SSE) – returnerar svar token för token – rate limited (10/min per IP) |
| POST | `/suggest` | AI-destination via Groq (JSON) – rate limited |
| GET | `/health` | Hälsokontroll |

## Prislogik (TrainModelService)

| Klass | Multiplikator | Exempel Gbg–Sthlm |
|---|---|---|
| 2 klass (MiniPris) | 1× (bas) | ~179 kr |
| 2 klass Lugn | ×1.18 | ~209 kr |
| 1 klass | ×1.45 | ~259 kr |
| Ordinariepris (överstruket) | ×2.8 | ~499 kr |

## Tågmodeller per operatör

| Operatör | Tågmodell | Bild |
|---|---|---|
| SJ | SJ X2000 | train-sj-x2000.jpg |
| MTRX / VR | X74 | train-vy.jpg |
| VASTTRAF | X61 Västtåg | train-sj-regional.png |
| Ö-TÅG / SKANE | Öresundståg X31 | train-oresundstag.jpg |
| SNALLTAGET | Snälltåget | train-sj-fast.png |
| MTR | MTR Express | train-sj-fast.png |

## Miljövariabler (Render)

| Variabel | Beskrivning |
|---|---|
| `TRAFIKVERKET_API_KEY` | API-nyckel från Trafikverket Open Data |
| `GROQ_API_KEY` | API-nyckel från Groq (används av chatbot + AI-förslag) |
| `GROQ_MODEL` | (valfri) Groq-modell för chatbot + AI-förslag — default `openai/gpt-oss-120b` |

## WordPress-inbäddning

Lägg till ett **Anpassad HTML**-block i Gutenberg med:

```html
<iframe
  src="https://tag-k5we.onrender.com"
  width="100%"
  height="1100"
  frameborder="0"
  allow="geolocation"
  style="border-radius:20px; border:none;">
</iframe>
```

> `allow="geolocation"` krävs för att GPS-funktionen ska fungera i iframen.

## Demo-läge

Appen är ett demonstrationsprojekt — ingen riktig bokning eller betalning sker.

| Funktion | Beteende |
|---|---|
| Swish-betalning | Simulerad — `swish://` deep link öppnar appen på mobil men ingen transaktion genomförs. Efter 3 sekunder visas ett lyckat svar automatiskt. Vid kombinerad tur/retur betalas båda resorna med ett enda simulerat Swish-anrop och totalpriset summeras. |
| Bokningsreferens | Slumpmässigt genererad i JavaScript (t.ex. MP-482931) |
| Platser kvar | Deterministiskt beräknade per tåg-ID, inte realtidsdata |
| Priser | Simulerade MiniPris-priser baserade på avstånd, inte SJ:s riktiga priser |
| Mina bokningar | Sparas lokalt i webbläsarminnet, återställs efter 5 minuter |

## Driftstatus

Tjänsten ligger på Renders gratisnivå och somnar efter en stunds tystnad, så första besöket efter en paus får vänta. Startcachen (se Deploy) kortar väntan. UptimeRobot övervakar tjänsten men håller den inte vaken, eftersom det drog för mycket på gratisnivån.

## Lokal körning

```bash
cd backend
mvn spring-boot:run
```

Appen startar på `http://localhost:3000`. Sätt miljövariabler i `application.properties` eller som systemmiljövariabler.
## Upphovsrätt och användning

Copyright © 2026 Robert Andersson Kopler. Alla rättigheter förbehållna.

Koden är märkt med upphovsmannens namn i flera lager: som `@author` i varje Java-klass,
överst i varje serverad JS-, HTML- och PHP-fil, i `NOTICE`, i konstanten
`Authorship.AUTHOR` och i HTTP-huvudet `X-Author` på varje svar från tjänsten.
`Authorship` kontrollerar vid uppstart att konstanten inte ändrats och loggar ett fel om
den har det. Kontrollen stänger **aldrig** av tjänsten — en vakt som fäller en tjänst i
drift för att en textsträng ändrats gör mer skada än den förhindrar.

**Du får** läsa koden, köra den lokalt, lära av den och låta dig inspireras av den i egna
studie- och portföljprojekt.

**Du får inte** sprida den vidare som din egen, publicera kopior av den, eller använda den —
helt eller delvis — i kommersiellt syfte eller i en tjänst som konkurrerar med denna.

Vill du använda något härifrån utanför de ramarna går det ofta bra — fråga först.

Att ta bort märkningen ur källkoden är tekniskt möjligt för den som har koden. Det som
skyddar upphovet är upphovsrätten och git-historiken; lagren ovan finns för att göra ett
intrång arbetsamt och synligt, inte omöjligt.
