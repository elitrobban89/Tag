/* Linjekartan — "Våra linjer" (MiniPrisTåget)
 * (c) 2026 Robert Andersson Kopler. Alla rättigheter förbehållna.
 *
 * Huvudlinjerna i appen ritade på en karta, färgade per bolag, i stil med VR:s
 * destinationskarta. Sökningen täcker ALLA tåg i Trafikverkets data — kartan visar de
 * linjer som går mest, inte en gräns för vad som går att söka.
 *
 * Kartan är i 3D (MapLibre GL, 2026-12-20) och laddas först när den öppnas (ingen kostnad för den som aldrig öppnar den).
 * Kartbilderna är Esris mörkgrå bas + ortnamnslager (ingen nyckel krävs, attribution
 * enligt villkoren). CARTO:s mörka tema provades först men kräver numera API-nyckel —
 * varje ruta var "API KEY REQUIRED" (2026-09-27).
 *
 * Linjerna följer rälsens verkliga dragning (2026-12-20). rals.json är Sveriges persontågsnät
 * från station till station, byggt ur OpenStreetMap med karta/bygg-rals.js. Linjerna nedan
 * anger bara stationerna; vägen mellan dem söks i nätet.
 */
(function () {
  'use strict';

  // Stationer: namnet måste vara det Trafikverket använder, annars hittar sökningen den inte
  // Lägena är ur Trafikverkets stationsregister (/api/station-coords, 2026-12-20)
  var ST = {
    'Stockholm C': [59.3300, 18.0573], 'Arlanda C': [59.6491, 17.9285], 'Uppsala C': [59.8579, 17.6487],
    'Gävle C': [60.6761, 17.1518], 'Söderhamn': [61.2994, 17.0349], 'Hudiksvall': [61.7247, 17.1092],
    'Sundsvall C': [62.3866, 17.3149], 'Härnösand C': [62.6353, 17.9284], 'Örnsköldsvik C': [63.2884, 18.7047],
    'Umeå C': [63.8301, 20.2670], 'Luleå': [65.5841, 22.1656], 'Boden C': [65.8288, 21.7081],
    'Kiruna': [67.8683, 20.1992], 'Ljusdal': [61.8268, 16.0965], 'Ånge': [62.5237, 15.6568],
    'Östersund C': [63.1700, 14.6381], 'Borlänge C': [60.4829, 15.4255], 'Falun C': [60.6032, 15.6417],
    'Mora C': [61.0087, 14.5591], 'Västerås C': [59.6077, 16.5529], 'Örebro C': [59.2782, 15.2110],
    'Hallsberg': [59.0671, 15.1112], 'Karlstad C': [59.3779, 13.4990], 'Kristinehamn': [59.3174, 14.1071],
    'Arvika': [59.6536, 12.5908], 'Södertälje Syd': [59.1633, 17.6480], 'Katrineholm C': [58.9965, 16.2092],
    'Norrköping C': [58.5963, 16.1817], 'Linköping C': [58.4170, 15.6243], 'Mjölby': [58.3227, 15.1321],
    'Nässjö C': [57.6514, 14.6947], 'Jönköping C': [57.7845, 14.1646], 'Alvesta': [56.8980, 14.5562],
    'Växjö': [56.8767, 14.8053], 'Kalmar C': [56.6613, 16.3603], 'Hultsfred': [57.4859, 15.8471],
    'Karlskrona C': [56.1671, 15.5853], 'Kristianstad C': [56.0322, 14.1508], 'Hässleholm': [56.1579, 13.7632],
    'Lund C': [55.7072, 13.1866], 'Malmö C': [55.6097, 13.0002], 'Helsingborg C': [56.0435, 12.6952],
    'Halmstad C': [56.6696, 12.8648], 'Varberg C': [57.1127, 12.2496], 'Göteborg C': [57.7089, 11.9739],
    'Skövde C': [58.3890, 13.8519], 'Falköping C': [58.1757, 13.5520], 'Herrljunga C': [58.0791, 13.0209],
    'Trollhättan': [58.2876, 12.2989], 'Uddevalla C': [58.3542, 11.9234], 'Borås C': [57.7203, 12.9310],
    'Oslo': [59.9105, 10.7539], 'Köpenhamn H': [55.6723, 12.5645], 'Sundbyberg': [59.3608, 17.9718],
    'Bålsta': [59.5694, 17.5319], 'Enköping': [59.6446, 17.0887], 'Köping': [59.5062, 16.0066],
    'Arboga': [59.3972, 15.8405], 'Örebro S': [59.2700, 15.2025], 'Kumla': [59.1275, 15.1410],
    'Laxå': [58.9889, 14.6146], 'Töreboda': [58.7046, 14.1272], 'Floby': [58.1387, 13.3322],
    'Vårgårda': [58.0311, 12.8093], 'Alingsås': [57.9269, 12.5322], 'Nyköping C': [58.7566, 16.9971],
    'Kisa': [57.9846, 15.6341], 'Vimmerby': [57.6630, 15.8585], 'Avesta Krylbo': [60.1295, 16.2161],
    'Leksand': [60.7340, 15.0030], 'Rättvik': [60.8847, 15.1157],
    'Strängnäs': [59.3703, 17.0282], 'Eskilstuna C': [59.3694, 16.5055],
    'Värnamo C': [57.1864, 14.0360], 'Emmaboda': [56.6298, 15.5349], 'Nybro': [56.7424, 15.9090], 'Sala': [59.9257, 16.6045],
    'Flen': [59.0569, 16.5853], 'Heby': [59.9404, 16.8532], 'Munkedal': [58.4669, 11.6750], 'Tanum': [58.7136, 11.2956],
    'Strömstad': [58.9365, 11.1734], 'Stenungsund': [58.0727, 11.8247], 'Ljungskile': [58.2248, 11.9210], 'Vänersborg C': [58.3775, 12.3187],
    'Vara': [58.2610, 12.9515], 'Kinna': [57.5056, 12.6974], 'Lidköping': [58.5044, 13.1651], 'Hällekis': [58.6301, 13.4330],
    'Mariestad': [58.7113, 13.8257], 'Hova': [58.8548, 14.2152], 'Habo': [57.9064, 14.0770], 'Mullsjö': [57.9150, 13.8814],
    'Vissefjärda': [56.5380, 15.5826], 'Holmsjö': [56.4222, 15.5422], 'Bergåsa': [56.1818, 15.6006], 'Örsjö': [56.6967, 15.7498],
    'Trekanten': [56.7029, 16.1134], 'Vislanda': [56.7887, 14.4565], 'Älmhult': [56.5500, 14.1368], 'Osby': [56.3812, 13.9957],
    'Rydaholm': [56.9864, 14.3115], 'Huskvarna': [57.7824, 14.2648], 'Tenhult': [57.7052, 14.3266], 'Forserum': [57.6979, 14.4741],
    'Sävsjö': [57.4029, 14.6656], 'Stockaryd': [57.3098, 14.5919], 'Lammhult': [57.1719, 14.5856], 'Aneby': [57.8374, 14.8119],
    'Tranås': [58.0381, 14.9751], 'Eksjö': [57.6638, 14.9754], 'Vaggeryd': [57.4982, 14.1454], 'Skillingaryd': [57.4284, 14.0907],
    'Smålandsstenar': [57.1614, 13.4150], 'Torup': [56.9576, 13.0795], 'Ekenässjön': [57.4905, 15.0189], 'Vetlanda': [57.4259, 15.0816],
    'Åtvidaberg': [58.2036, 16.0021], 'Gamleby': [57.8970, 16.4096], 'Västervik': [57.7556, 16.6429], 'Lindesberg': [59.5945, 15.2286],
    'Kopparberg': [59.8726, 14.9869], 'Ludvika': [60.1499, 15.1825], 'Hofors': [60.5696, 16.2662], 'Sandviken': [60.6142, 16.7776],
    'Motala C': [58.5375, 15.0482], 'Hallstahammar': [59.6147, 16.2202], 'Fagersta C': [59.9905, 15.8155], 'Smedjebacken': [60.1365, 15.4056],
    'Kil': [59.5047, 13.3159], 'Sunne': [59.8355, 13.1492], 'Torsby': [60.1365, 13.0027], 'Bräcke': [62.7500, 15.4176],
    'Järpen': [63.3424, 13.4722], 'Åre': [63.3994, 13.0749], 'Duved': [63.3898, 12.9175], 'Storlien': [63.3159, 12.1006],
    'Kalix Västra': [65.8649, 23.1431], 'Haparanda': [65.8281, 24.1311], 'Triangeln': [55.5925, 13.0009], 'Hyllie': [55.5631, 12.9763],
    'Svedala': [55.5069, 13.2320], 'Skurup': [55.4802, 13.4981], 'Ystad': [55.4274, 13.8255], 'Tomelilla': [55.5458, 13.9497],
    'Simrishamn': [55.5536, 14.3511], 'Svågertorp': [55.5473, 12.9933], 'Trelleborg': [55.3715, 13.1611], 'Åstorp': [56.1333, 12.9511],
    'Klippan': [56.1307, 13.1300], 'Perstorp': [56.1364, 13.3986], 'Vallåkra': [55.9638, 12.8622], 'Teckomatorp': [55.8705, 13.0825],
    'Marieholm': [55.8648, 13.1558], 'Eslöv': [55.8377, 13.3054], 'Kävlinge': [55.7945, 13.1114], 'Svalöv': [55.9135, 13.1105],
    'Lomma': [55.6710, 13.0744], 'Bjärnum': [56.2929, 13.7041], 'Vittsjö': [56.3423, 13.6630], 'Markaryd': [56.4596, 13.5939],
    'Ed': [58.9135, 11.9329], 'Stockholm City': [59.3324, 18.0649], 'Stockholm Odenplan': [59.3444, 18.0451], 'Solna': [59.3655, 18.0103],
    'Sollentuna': [59.4294, 17.9475], 'Upplands Väsby': [59.5205, 17.8992], 'Märsta': [59.6277, 17.8616], 'Stockholms S': [59.3134, 18.0605],
    'Älvsjö': [59.2786, 18.0113], 'Huddinge': [59.2357, 17.9780], 'Flemingsberg': [59.2193, 17.9478], 'Tumba': [59.1995, 17.8384],
    'Södertälje hamn': [59.1776, 17.6472], 'Södertälje Centrum': [59.1911, 17.6284], 'Handen': [59.1663, 18.1341], 'Västerhaninge': [59.1230, 18.1034],
    'Ösmo': [58.9845, 17.9026], 'Nynäshamn': [58.9002, 17.9497], 'Abisko Östra': [68.3486, 18.8303], 'Narvik': [68.4419, 17.4410]
  };

  // Linjer: bolag + stationerna i ordning, avlästa ur Trafikverkets data 2026-12-20. Varje vecka
  // jämförs de med tågens stopp igen (karta/kolla-linjer.js). Färgerna är desamma som märkena i avgångslistan.
  var LINJER = [
    { bolag: 'SJ', namn: 'Stockholm – Göteborg (Snabbtåg)',
      via: ['Stockholm C', 'Södertälje Syd', 'Katrineholm C', 'Skövde C', 'Herrljunga C', 'Alingsås', 'Göteborg C'] },
    // SJ Regional 177 m.fl.: stoppen avlästa ur Trafikverkets data 2026-09-29 (/api/train-stops).
    // Därför tar direkttåget 5 h 16 min — tjugo stopp, och en halvtimme i Örebro C.
    { bolag: 'SJ', namn: 'Stockholm – Västerås – Örebro – Göteborg (SJ Regional)',
      via: ['Stockholm C', 'Sundbyberg', 'Bålsta', 'Enköping', 'Västerås C', 'Köping', 'Arboga', 'Örebro C', 'Örebro S',
            'Kumla', 'Hallsberg', 'Laxå', 'Töreboda', 'Skövde C', 'Falköping C', 'Floby', 'Herrljunga C', 'Vårgårda',
            'Alingsås', 'Göteborg C'] },
    { bolag: 'VR', namn: 'Stockholm – Göteborg (VR Snabbtåg)',
      via: ['Stockholm C', 'Katrineholm C', 'Skövde C', 'Herrljunga C', 'Alingsås', 'Göteborg C'] },
    { bolag: 'SJ', namn: 'Stockholm – Malmö',
      via: ['Stockholm C', 'Norrköping C', 'Linköping C', 'Nässjö C', 'Alvesta', 'Hässleholm', 'Lund C', 'Malmö C'] },
    { bolag: 'SJ', namn: 'Stockholm – Sundsvall – Umeå',
      via: ['Stockholm C', 'Arlanda C', 'Uppsala C', 'Gävle C', 'Söderhamn', 'Hudiksvall', 'Sundsvall C', 'Härnösand C', 'Örnsköldsvik C', 'Umeå C'] },
    { bolag: 'SJ', namn: 'Stockholm – Östersund',
      via: ['Stockholm C', 'Arlanda C', 'Uppsala C', 'Gävle C', 'Ljusdal', 'Ånge', 'Östersund C'] },
    { bolag: 'SJ', namn: 'Stockholm – Karlstad – Oslo',
      via: ['Stockholm C', 'Södertälje Syd', 'Katrineholm C', 'Hallsberg', 'Kristinehamn', 'Karlstad C', 'Arvika', 'Oslo'] },
    // Moratågen viker av i Borlänge och går inte via Falun (tåg 42, 2026-12-21)
    { bolag: 'SJ', namn: 'Stockholm – Borlänge – Mora',
      via: ['Stockholm C', 'Arlanda C', 'Uppsala C', 'Avesta Krylbo', 'Borlänge C', 'Leksand', 'Rättvik', 'Mora C'] },
    { bolag: 'SJ', namn: 'Stockholm – Falun',
      via: ['Stockholm C', 'Arlanda C', 'Uppsala C', 'Avesta Krylbo', 'Borlänge C', 'Falun C'] },
    { bolag: 'SJ', namn: 'Göteborg – Malmö',
      via: ['Göteborg C', 'Halmstad C', 'Helsingborg C', 'Lund C', 'Malmö C'] },
    { bolag: 'Öresundståg', namn: 'Göteborg – Köpenhamn',
      via: ['Göteborg C', 'Varberg C', 'Halmstad C', 'Helsingborg C', 'Lund C', 'Malmö C', 'Köpenhamn H'] },
    { bolag: 'Öresundståg', namn: 'Malmö – Kalmar',
      via: ['Malmö C', 'Lund C', 'Hässleholm', 'Alvesta', 'Växjö', 'Emmaboda', 'Nybro', 'Kalmar C'] },
    { bolag: 'Öresundståg', namn: 'Malmö – Kristianstad – Karlskrona',
      via: ['Malmö C', 'Lund C', 'Hässleholm', 'Kristianstad C', 'Karlskrona C'] },
    { bolag: 'Mälartåg', namn: 'Stockholm – Eskilstuna – Örebro',
      via: ['Stockholm C', 'Södertälje Syd', 'Strängnäs', 'Eskilstuna C', 'Arboga', 'Örebro C'] },
    { bolag: 'Mälartåg', namn: 'Stockholm – Katrineholm – Hallsberg',
      via: ['Stockholm C', 'Södertälje Syd', 'Katrineholm C', 'Hallsberg'] },
    { bolag: 'Mälartåg', namn: 'Stockholm – Nyköping – Norrköping',
      via: ['Stockholm C', 'Södertälje Syd', 'Nyköping C', 'Norrköping C'] },
    { bolag: 'Västtrafik', namn: 'Göteborg – Trollhättan – Uddevalla',
      via: ['Göteborg C', 'Trollhättan', 'Uddevalla C'] },
    { bolag: 'Västtrafik', namn: 'Göteborg – Borås',
      via: ['Göteborg C', 'Borås C'] },
    { bolag: 'SJ', namn: 'Göteborg – Karlstad (SJ Regional)',
      via: ['Göteborg C', 'Trollhättan', 'Karlstad C'] },
    { bolag: 'Krösatåg', namn: 'Linköping – Vimmerby – Kalmar',
      via: ['Linköping C', 'Kisa', 'Vimmerby', 'Hultsfred', 'Kalmar C'] },   // Stångådalsbanan — Västervik är en sidobana
    { bolag: 'Regionaltåg', namn: 'Umeå – Luleå (Norrtåg)',
      via: ['Umeå C', 'Boden C', 'Luleå'] },
    { bolag: 'Regionaltåg', namn: 'Luleå – Kiruna (Norrtåg)',
      via: ['Luleå', 'Boden C', 'Kiruna'] },
    // Regionlinjerna som saknades, stoppen avlästa ur Trafikverkets data för 2026-12-21. Bara större stopp är med.
    { bolag: 'SJ', namn: 'Göteborg – Borås – Växjö – Kalmar (Kust till kust)',
      via: ['Göteborg C', 'Borås C', 'Värnamo C', 'Alvesta', 'Växjö', 'Emmaboda', 'Nybro', 'Kalmar C'] },
    { bolag: 'Mälartåg', namn: 'Sala – Västerås – Eskilstuna – Norrköping',
      via: ['Sala', 'Västerås C', 'Eskilstuna C', 'Flen', 'Katrineholm C', 'Norrköping C'] },
    { bolag: 'Mälartåg', namn: 'Västerås – Sala – Uppsala',
      via: ['Västerås C', 'Sala', 'Heby', 'Uppsala C'] },
    { bolag: 'Västtrafik', namn: 'Göteborg – Uddevalla – Strömstad',
      via: ['Göteborg C', 'Trollhättan', 'Uddevalla C', 'Munkedal', 'Tanum', 'Strömstad'] },
    { bolag: 'Västtrafik', namn: 'Stenungsund – Uddevalla',
      via: ['Stenungsund', 'Ljungskile', 'Uddevalla C'] },
    { bolag: 'Västtrafik', namn: 'Uddevalla – Herrljunga – Borås – Varberg',
      via: ['Uddevalla C', 'Vänersborg C', 'Vara', 'Herrljunga C', 'Borås C', 'Kinna', 'Varberg C'] },
    { bolag: 'Västtrafik', namn: 'Herrljunga – Lidköping – Mariestad',
      via: ['Herrljunga C', 'Vara', 'Lidköping', 'Hällekis', 'Mariestad'] },
    { bolag: 'Västtrafik', namn: 'Mariestad – Hallsberg',
      via: ['Mariestad', 'Hova', 'Laxå', 'Hallsberg'] },
    { bolag: 'Västtrafik', namn: 'Nässjö – Jönköping – Falköping – Skövde',
      via: ['Nässjö C', 'Jönköping C', 'Habo', 'Mullsjö', 'Falköping C', 'Skövde C'] },
    { bolag: 'Krösatåg', namn: 'Emmaboda – Karlskrona',
      via: ['Emmaboda', 'Vissefjärda', 'Holmsjö', 'Bergåsa', 'Karlskrona C'] },
    { bolag: 'Krösatåg', namn: 'Emmaboda – Nybro – Kalmar',
      via: ['Emmaboda', 'Örsjö', 'Nybro', 'Trekanten', 'Kalmar C'] },
    { bolag: 'Krösatåg', namn: 'Växjö – Älmhult – Hässleholm',
      via: ['Växjö', 'Alvesta', 'Vislanda', 'Älmhult', 'Osby', 'Hässleholm'] },
    { bolag: 'Krösatåg', namn: 'Värnamo – Alvesta – Växjö',
      via: ['Värnamo C', 'Rydaholm', 'Alvesta', 'Växjö'] },
    { bolag: 'Krösatåg', namn: 'Jönköping – Nässjö – Växjö',
      via: ['Jönköping C', 'Huskvarna', 'Tenhult', 'Forserum', 'Nässjö C', 'Sävsjö', 'Stockaryd', 'Lammhult', 'Alvesta', 'Växjö'] },
    { bolag: 'Krösatåg', namn: 'Jönköping – Nässjö – Tranås',
      via: ['Jönköping C', 'Huskvarna', 'Tenhult', 'Forserum', 'Nässjö C', 'Aneby', 'Tranås'] },
    { bolag: 'Krösatåg', namn: 'Nässjö – Eksjö',
      via: ['Nässjö C', 'Eksjö'] },
    { bolag: 'Krösatåg', namn: 'Jönköping – Värnamo',
      via: ['Jönköping C', 'Vaggeryd', 'Skillingaryd', 'Värnamo C'] },
    { bolag: 'Krösatåg', namn: 'Nässjö – Värnamo – Halmstad',
      via: ['Nässjö C', 'Vaggeryd', 'Värnamo C', 'Smålandsstenar', 'Torup', 'Halmstad C'] },
    { bolag: 'Krösatåg', namn: 'Nässjö – Vetlanda',
      via: ['Nässjö C', 'Ekenässjön', 'Vetlanda'] },
    { bolag: 'Krösatåg', namn: 'Linköping – Västervik',
      via: ['Linköping C', 'Åtvidaberg', 'Gamleby', 'Västervik'] },
    { bolag: 'Regionaltåg', namn: 'Örebro – Borlänge – Gävle (Tåg i Bergslagen)',
      via: ['Örebro C', 'Lindesberg', 'Kopparberg', 'Ludvika', 'Borlänge C', 'Falun C', 'Hofors', 'Sandviken', 'Gävle C'] },
    { bolag: 'Regionaltåg', namn: 'Mjölby – Örebro (Tåg i Bergslagen)',
      via: ['Mjölby', 'Motala C', 'Hallsberg', 'Kumla', 'Örebro C'] },
    { bolag: 'Regionaltåg', namn: 'Västerås – Fagersta – Ludvika (Tåg i Bergslagen)',
      via: ['Västerås C', 'Hallstahammar', 'Fagersta C', 'Smedjebacken', 'Ludvika'] },
    { bolag: 'Regionaltåg', namn: 'Karlstad – Torsby (Värmlandstrafik)',
      via: ['Karlstad C', 'Kil', 'Sunne', 'Torsby'] },
    { bolag: 'Regionaltåg', namn: 'Sundsvall – Östersund – Storlien (Norrtåg)',
      via: ['Sundsvall C', 'Ånge', 'Bräcke', 'Östersund C', 'Järpen', 'Åre', 'Duved', 'Storlien'] },
    { bolag: 'Regionaltåg', namn: 'Luleå – Haparanda (Norrtåg)',
      via: ['Luleå', 'Boden C', 'Kalix Västra', 'Haparanda'] },
    { bolag: 'Regionaltåg', namn: 'Malmö – Ystad – Simrishamn (Pågatåg)',
      via: ['Malmö C', 'Triangeln', 'Hyllie', 'Svedala', 'Skurup', 'Ystad', 'Tomelilla', 'Simrishamn'] },
    { bolag: 'Regionaltåg', namn: 'Malmö – Trelleborg (Pågatåg)',
      via: ['Malmö C', 'Triangeln', 'Hyllie', 'Svågertorp', 'Trelleborg'] },
    { bolag: 'Regionaltåg', namn: 'Helsingborg – Hässleholm – Kristianstad (Pågatåg)',
      via: ['Helsingborg C', 'Åstorp', 'Klippan', 'Perstorp', 'Hässleholm', 'Kristianstad C'] },
    { bolag: 'Regionaltåg', namn: 'Helsingborg – Teckomatorp – Eslöv – Malmö (Pågatåg)',
      via: ['Helsingborg C', 'Vallåkra', 'Teckomatorp', 'Marieholm', 'Eslöv', 'Lund C', 'Malmö C'] },
    { bolag: 'Regionaltåg', namn: 'Malmö – Kävlinge – Åstorp (Pågatåg)',
      via: ['Malmö C', 'Lund C', 'Kävlinge', 'Teckomatorp', 'Svalöv', 'Åstorp'] },
    { bolag: 'Regionaltåg', namn: 'Malmö – Lomma (Pågatåg)',
      via: ['Malmö C', 'Lomma'] },
    { bolag: 'Regionaltåg', namn: 'Hässleholm – Markaryd (Pågatåg)',
      via: ['Hässleholm', 'Bjärnum', 'Vittsjö', 'Markaryd'] },
    { bolag: 'Regionaltåg', namn: 'Göteborg – Oslo (Vy)',
      via: ['Göteborg C', 'Trollhättan', 'Ed', 'Oslo'] },
    { bolag: 'Regionaltåg', namn: 'Stockholm – Märsta (SL pendeltåg)',
      via: ['Stockholm City', 'Stockholm Odenplan', 'Solna', 'Sollentuna', 'Upplands Väsby', 'Märsta'] },
    { bolag: 'Regionaltåg', namn: 'Stockholm – Södertälje (SL pendeltåg)',
      via: ['Stockholm City', 'Stockholms S', 'Älvsjö', 'Huddinge', 'Flemingsberg', 'Tumba', 'Södertälje hamn', 'Södertälje Centrum'] },
    { bolag: 'Regionaltåg', namn: 'Stockholm – Nynäshamn (SL pendeltåg)',
      via: ['Stockholm City', 'Stockholms S', 'Älvsjö', 'Handen', 'Västerhaninge', 'Ösmo', 'Nynäshamn'] },
    { bolag: 'Nattåg', namn: 'Stockholm – Kiruna – Narvik (nattåg)',   // tåg 94; till Luleå byter man i Boden
      via: ['Stockholm C', 'Arlanda C', 'Uppsala C', 'Gävle C', 'Söderhamn', 'Hudiksvall', 'Sundsvall C', 'Härnösand C',
            'Örnsköldsvik C', 'Umeå C', 'Boden C', 'Kiruna', 'Abisko Östra', 'Narvik'] }
  ];

  var FARG = { 'SJ': '#f43f3f', 'VR': '#22c55e', 'Öresundståg': '#a78bfa', 'Mälartåg': '#14b8a6',
               'Västtrafik': '#38bdf8', 'Krösatåg': '#fde047', 'Regionaltåg': '#f97316', 'Nattåg': '#e879f9' };

  var karta = null, linjer = [], avstangda = {};

  // ── Rälsnätet ─────────────────────────────────────────────────────────────────
  var nat = null, vantar = null;

  function packaUpp(s) {
    var ut = [], i = 0, v = [0, 0], n = 0;
    while (i < s.length) {
      var d = 0, skift = 0, c;
      do { c = s.charCodeAt(i++) - 63; d |= (c & 31) << skift; skift += 5; } while (c >= 32);
      v[n] += d & 1 ? ~(d >> 1) : d >> 1;
      if (n) ut.push([v[0] / 1e4, v[1] / 1e4]);
      n = 1 - n;
    }
    return ut;
  }

  /** Hämtar nätet en gång. klar() körs alltid — utan nätet blir linjerna raka streck. */
  function laddaRals(klar) {
    if (!vantar) {
      vantar = fetch('/rals.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (d) {
          var gran = d.stationer.map(function () { return []; });
          d.strackor.forEach(function (s, i) { gran[s[0]].push(i); gran[s[1]].push(i); });
          nat = { st: d.stationer, str: d.strackor, gran: gran };
        }).catch(function () { vantar = null; });
    }
    vantar.then(klar);
  }

  function km(a, b) {
    var y = (b[0] - a[0]) * 111.2, x = (b[1] - a[1]) * 111.2 * Math.cos((a[0] + b[0]) / 2 * Math.PI / 180);
    return Math.sqrt(x * x + y * y);
  }
  function narmast(p) {
    var bast = -1, d = 4;                       // längre bort än 4 km är det en annan station
    nat.st.forEach(function (s, i) { var k = nat.gran[i].length ? km(p, [s[1], s[2]]) : 99; if (k < d) { d = k; bast = i; } });
    return bast;
  }
  /** Snabbaste vägen på rälsen: [{ id, vand, p }] eller null */
  function vagMellan(fran, till) {
    var a = nat ? narmast(fran) : -1, b = a < 0 ? -1 : narmast(till);
    if (a < 0 || b < 0 || a === b) return null;
    var tid = {}, via = {}, klar = {}, ko = [a];
    tid[a] = 0;
    while (ko.length) {
      var m = 0;
      for (var i = 1; i < ko.length; i++) if (tid[ko[i]] < tid[ko[m]]) m = i;
      var n = ko.splice(m, 1)[0];
      if (n === b) break;
      if (klar[n]) continue;
      klar[n] = 1;
      nat.gran[n].forEach(function (id) {
        var s = nat.str[id], g = s[0] === n ? s[1] : s[0], t = tid[n] + s[2];
        if (tid[g] === undefined || t < tid[g]) { tid[g] = t; via[g] = [id, n]; ko.push(g); }
      });
    }
    if (tid[b] === undefined) return null;
    function langd(x) {
      for (var s = 0; x !== a; x = via[x][1]) s += km(nat.st[x].slice(1), nat.st[via[x][1]].slice(1));
      return s;
    }
    if (km(fran, till) * 4 + 25 < langd(b)) return null;      // en så lång omväg är ett hål i nätet
    var ut = [];
    for (var x = b; x !== a; x = via[x][1]) {
      var s = nat.str[via[x][0]];
      s.p = s.p || packaUpp(s[3]);
      var vand = s[1] !== x;
      ut.unshift({ id: via[x][0], vand: vand, p: vand ? s.p.slice().reverse() : s.p });
    }
    return ut;
  }
  /** Hela linjen genom punkterna. Saknas rälsen på en bit blir just den biten rak. */
  function langsRalsen(punkter) {
    var ut = [];
    for (var i = 1; i < punkter.length; i++)
      ut = ut.concat(vagMellan(punkter[i - 1], punkter[i]) || [{ id: 'rak' + punkter[i - 1] + punkter[i], p: [punkter[i - 1], punkter[i]] }]);
    return ut;
  }

  // Leaflet används av chattens resekarta (train-chat.js)
  function laddaLeaflet(klar) {
    if (window.L) return klar();
    var css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css';
    document.head.appendChild(css);
    var js = document.createElement('script');
    js.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js';
    js.onload = klar;
    document.head.appendChild(js);
  }

  // ── 3D-kartan (MapLibre GL) ───────────────────────────────────────────────────
  // Linjerna ritas som upphöjda band: en skugga på marken, en mörk kant i flera lager och en ljus
  // ovansida, alla förskjutna några pixlar uppåt på skärmen. Därför är de lika tydliga i alla zoomlägen.
  var MAPLIBRE = 'https://cdn.jsdelivr.net/npm/maplibre-gl@6.23.0/dist/maplibre-gl', ml = null, ruta3d = null, vald = [];
  var HOJD = 5, LAGER = ['skugga', 'kant0', 'kant1', 'kant2', 'kant3', 'topp', 'glans'];

  function laddaKarta(klar) {
    if (ml) return klar();
    var css = document.createElement('link');
    css.rel = 'stylesheet'; css.href = MAPLIBRE + '.css';
    document.head.appendChild(css);
    import(MAPLIBRE + '.mjs').then(function (m) { ml = m; klar(); }).catch(kartfel);
  }
  function kartfel() {
    document.getElementById('lk-karta').innerHTML = '<div class="lk-fel">Kartan kunde inte laddas just nu. Sökningen fungerar som vanligt.</div>';
  }

  /** Banden som GeoJSON. Delar flera bolag räls ligger de bredvid varandra (o = plats i sidled). */
  function band(urval) {
    var pa = {}, ordning = Object.keys(FARG), ut = [];
    linjer.forEach(function (l) {
      if (avstangda[l.bolag]) return;
      l.bitar.forEach(function (b) {
        // Första linjen på en sträcka bestämmer åt vilket håll den räknas, så att banden inte byter sida
        var s = pa[b.id] = pa[b.id] || { bolag: [], vand: !!b.vand };
        if (s.bolag.indexOf(l.bolag) < 0) s.bolag.push(l.bolag);
      });
    });
    Object.keys(pa).forEach(function (id) { pa[id].bolag.sort(function (a, b) { return ordning.indexOf(a) - ordning.indexOf(b); }); });
    var ritad = {};
    linjer.forEach(function (l) {
      if (avstangda[l.bolag] || (urval && urval.indexOf(l) < 0)) return;
      var nu = null;
      l.bitar.forEach(function (b) {
        var nyckel = l.bolag + b.id, s = pa[b.id];
        if (ritad[nyckel]) { nu = null; return; }
        ritad[nyckel] = true;
        var o = (s.bolag.indexOf(l.bolag) - (s.bolag.length - 1) / 2) * (!!b.vand === s.vand ? 1 : -1), p = b.p.map(function (q) { return [q[1], q[0]]; });
        if (nu && nu.properties.o === o) { nu.geometry.coordinates = nu.geometry.coordinates.concat(p.slice(1)); return; }
        nu = { type: 'Feature', properties: { f: FARG[l.bolag], m: morkare(FARG[l.bolag]), o: o }, geometry: { type: 'LineString', coordinates: p } };
        ut.push(nu);
      });
    });
    return { type: 'FeatureCollection', features: ut };
  }
  function morkare(hex) {
    return '#' + [1, 3, 5].map(function (i) { return ('0' + Math.round(parseInt(hex.substr(i, 2), 16) * .5).toString(16)).slice(-2); }).join('');
  }
  function laggLinjer() {
    if (!karta.getSource('lk-band')) return;
    vald = vald.filter(function (l) { return !avstangda[l.bolag]; });
    karta.getSource('lk-band').setData(band());
    karta.getSource('lk-vald').setData(vald.length ? band(vald) : { type: 'FeatureCollection', features: [] });
    // En vald linje lyser medan de andra tonas ned
    LAGER.forEach(function (n) { karta.setPaintProperty('lk-band-' + n, 'line-opacity', synlighet(n) * (vald.length ? .22 : 1)); });
  }
  function synlighet(n) { return n === 'skugga' ? .55 : n === 'glans' ? .5 : 1; }
  function perZoom(v) { return ['interpolate', ['linear'], ['zoom'], 4, v(2.4), 5.5, v(3.6), 8, v(5.6), 11, v(8)]; }

  function laggLager(kalla) {
    karta.addSource(kalla, { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, tolerance: .6 });
    LAGER.forEach(function (n) {
      var steg = /^kant/.test(n) ? +n.slice(4) * HOJD / 4 : n === 'skugga' ? -3 : HOJD;
      karta.addLayer({ id: kalla + '-' + n, type: 'line', source: kalla, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: {
        'line-color': n === 'skugga' ? '#000814' : n === 'topp' ? ['get', 'f'] : n === 'glans' ? '#ffffff' : ['get', 'm'],
        'line-width': perZoom(function (b) { return n === 'glans' ? b * .26 : n === 'skugga' ? b * 1.5 : b; }),
        'line-blur': n === 'skugga' ? 3 : n === 'glans' ? .6 : 0,
        'line-offset': perZoom(function (b) { return ['*', ['get', 'o'], b * 1.18]; }),
        'line-translate': [0, -steg], 'line-translate-anchor': 'viewport', 'line-opacity': synlighet(n)
      } });
    });
  }

  /** Linjerna inom 14 pixlar från punkten, den närmaste först. */
  function linjerVid(punkt) {
    var a = karta.unproject([punkt.x, punkt.y + HOJD]), c = karta.unproject([punkt.x + 14, punkt.y + HOJD]), har = [a.lat, a.lng], max = km(har, [c.lat, c.lng]);
    var kx = Math.cos(a.lat * Math.PI / 180) * 111.2, ky = 111.2, ut = [];
    linjer.forEach(function (l) {
      if (avstangda[l.bolag]) return;
      var d = Infinity;
      l.bitar.forEach(function (b) {
        for (var i = 1; i < b.p.length; i++) {
          var x1 = (b.p[i - 1][1] - a.lng) * kx, y1 = (b.p[i - 1][0] - a.lat) * ky, dx = (b.p[i][1] - a.lng) * kx - x1, dy = (b.p[i][0] - a.lat) * ky - y1;
          var t = Math.max(0, Math.min(1, -(x1 * dx + y1 * dy) / (dx * dx + dy * dy || 1))), x = x1 + t * dx, y = y1 + t * dy;
          d = Math.min(d, Math.sqrt(x * x + y * y));
        }
      });
      if (d <= max) ut.push({ l: l, d: d });
    });
    return ut.sort(function (p, q) { return p.d - q.d; }).map(function (x) { return x.l; });
  }

  function oppnaRuta(lngLat, html) {
    if (ruta3d) ruta3d.remove();
    ruta3d = new ml.Popup({ maxWidth: '290px', offset: 12 }).setLngLat(lngLat).setHTML(html).addTo(karta);
    return ruta3d.getElement();
  }
  function valj(l) { vald = l; laggLinjer(); }

  function visaLinjer(traff, lngLat) {
    var el = oppnaRuta(lngLat, '<div class="lk-linje">' + (traff.length > 1 ? '<p>' + traff.length + ' linjer går här</p>' : '') + traff.map(function (l, i) {
      return '<details' + (i ? '' : ' open') + '><summary><i style="background:' + FARG[l.bolag] + '"></i><span><b>' + l.namn + '</b><small>' + l.bolag + '</small></span></summary><ol>' +
        l.via.map(function (n) { return '<li>' + n + '</li>'; }).join('') + '</ol></details>';
    }).join('') + '</div>');
    var alla = [].slice.call(el.querySelectorAll('details'));
    alla.forEach(function (d, i) {
      d.addEventListener('toggle', function () {            // en i taget, och den öppna lyser på kartan
        if (!d.open) return;
        alla.forEach(function (x) { if (x !== d) x.open = false; });
        valj([traff[i]]);
      });
    });
    valj([traff[0]]);
    ruta3d.on('close', function () { valj([]); });
  }

  function visaStation(namn) {
    var el = oppnaRuta([ST[namn][1], ST[namn][0]], '<div class="lk-pop"><b>' + namn + '</b><button type="button" data-falt="from">Res härifrån</button><button type="button" data-falt="to">Res hit</button></div>');
    el.querySelectorAll('button[data-falt]').forEach(function (b) {
      b.onclick = function () {
        document.getElementById(b.dataset.falt).value = namn;
        stang();
        var andra = document.getElementById(b.dataset.falt === 'from' ? 'to' : 'from');
        if (!andra.value) andra.focus();
      };
    });
  }

  /** Zoomar så att alla stationer syns. fitBounds räknar på en platt karta och klipper en lutad. */
  function visaAllt() {
    var r = karta.getContainer(), b = r.clientWidth, h = r.clientHeight, plats = Object.keys(ST).map(function (n) { return [ST[n][1], ST[n][0]]; });
    for (var i = 0; i < 8; i++) {
      var x = [], y = [];
      plats.forEach(function (p) { var q = karta.project(p); x.push(q.x); y.push(q.y); });
      var x0 = Math.min.apply(0, x), x1 = Math.max.apply(0, x), y0 = Math.min.apply(0, y), y1 = Math.max.apply(0, y);
      var mitt = karta.unproject([(x0 + x1) / 2 + 22, (y0 + y1) / 2]);             // plats för namnen till höger
      karta.jumpTo({ center: mitt, zoom: karta.getZoom() + .8 * Math.log2(Math.min((b - 90) / (x1 - x0), (h - 60) / (y1 - y0))) });
    }
  }

  function byggKarta(klar) {
    karta = new ml.Map({
      container: 'lk-karta', center: [16.5, 62], zoom: 4, pitch: 48, maxPitch: 65, minZoom: 3, maxZoom: 13, attributionControl: { compact: true },
      style: { version: 8, sources: { mark: { type: 'raster', tileSize: 256, maxzoom: 12,
          tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}'],
          attribution: 'Karta &copy; <a href="https://www.esri.com/">Esri</a>, HERE, Garmin, &copy; OpenStreetMap' } },
        layers: [{ id: 'botten', type: 'background', paint: { 'background-color': '#0b1526' } },
          { id: 'mark', type: 'raster', source: 'mark', paint: { 'raster-opacity': .72, 'raster-contrast': .25 } }] }
    });
    karta.addControl(new ml.NavigationControl({ visualizePitch: true }), 'top-left');

    linjer = LINJER.map(function (l) {
      return { bolag: l.bolag, namn: l.namn, via: l.via, bitar: langsRalsen(l.via.map(function (n) { return ST[n]; }).filter(Boolean)) };
    });
    var medLinje = {}, STAD = ['Stockholm C', 'Göteborg C', 'Malmö C', 'Umeå C', 'Kiruna', 'Östersund C', 'Sundsvall C', 'Luleå', 'Oslo', 'Köpenhamn H', 'Karlstad C',
      'Linköping C', 'Kalmar C', 'Karlskrona C', 'Örebro C', 'Jönköping C', 'Gävle C', 'Växjö', 'Borlänge C', 'Uppsala C', 'Halmstad C', 'Narvik'];
    LINJER.forEach(function (l) { l.via.forEach(function (n) { medLinje[n] = (medLinje[n] || 0) + 1; }); });

    visaAllt();
    karta.on('load', function () {
      var info = document.querySelector('#lk-karta .maplibregl-compact-show');        // källorna ligger kvar bakom i-knappen
      if (info) { info.classList.remove('maplibregl-compact-show'); info.removeAttribute('open'); }
      laggLager('lk-band'); laggLager('lk-vald');
      // Stationerna är små puckar i samma höjd som banden
      karta.addSource('lk-stn', { type: 'geojson', data: { type: 'FeatureCollection', features: Object.keys(ST).map(function (n) {
        return { type: 'Feature', properties: { namn: n, r: medLinje[n] >= 3 || STAD.indexOf(n) >= 0 ? 1.5 : 1 }, geometry: { type: 'Point', coordinates: [ST[n][1], ST[n][0]] } };
      }) } });
      [['a', 0, '#5b6f92'], ['b', 2, '#5b6f92'], ['c', 4, '#8fa5c9'], ['d', HOJD + 2, '#ffffff']].forEach(function (p) {
        karta.addLayer({ id: 'lk-stn-' + p[0], type: 'circle', source: 'lk-stn', paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, ['*', ['get', 'r'], 1.5], 6, ['*', ['get', 'r'], 2.6], 9, ['*', ['get', 'r'], 5]],
          'circle-color': p[2], 'circle-pitch-alignment': 'map', 'circle-translate': [0, -p[1]], 'circle-translate-anchor': 'viewport',
          'circle-stroke-width': p[0] === 'd' ? ['interpolate', ['linear'], ['zoom'], 5, .5, 9, 2] : 0, 'circle-stroke-color': '#1d4ed8' } });
      });
      laggLinjer();
    });

    // Namnen är vanlig text, så de står rakt upp när kartan lutas. De största städerna först: ett namn som
    // skulle hamna på ett redan utsatt namn får vänta tills man zoomat in.
    var namnlappar = Object.keys(ST).map(function (namn) {
      var el = document.createElement('button'), i = STAD.indexOf(namn), vikt = i >= 0 ? 100 - i : medLinje[namn] || 0;
      el.type = 'button'; el.className = 'lk-namn' + (vikt >= 3 ? ' lk-nav' : ''); el.textContent = namn.replace(/ C$/, '');
      el.addEventListener('click', function (e) { e.stopPropagation(); visaStation(namn); });
      new ml.Marker({ element: el, anchor: 'left', offset: [9, -HOJD] }).setLngLat([ST[namn][1], ST[namn][0]]).addTo(karta);
      return { el: el, vikt: vikt, plats: [ST[namn][1], ST[namn][0]], bredd: el.textContent.length * 7.6 + 22 };
    }).sort(function (a, b) { return b.vikt - a.vikt; });
    function visaNamn() {
      var z = karta.getZoom(), tagna = [];
      namnlappar.forEach(function (n) {
        var p = karta.project(n.plats), r = [p.x, p.y - 11, p.x + n.bredd, p.y + 11];
        var syns = (n.vikt >= 3 || z >= 6.3) && !tagna.some(function (q) { return r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]; });
        if (syns) tagna.push(r);
        n.el.style.display = syns ? '' : 'none';
      });
    }
    karta.on('moveend', visaNamn); karta.on('resize', visaNamn); visaNamn();

    function station(punkt) {
      if (!karta.getLayer('lk-stn-d')) return null;
      var s = karta.queryRenderedFeatures([[punkt.x - 8, punkt.y - 8], [punkt.x + 8, punkt.y + 8]], { layers: ['lk-stn-d'] })[0];
      return s && s.properties.namn;
    }
    karta.on('click', function (e) {
      var s = station(e.point), l = s ? [] : linjerVid(e.point);
      if (s) visaStation(s); else if (l.length) visaLinjer(l, e.lngLat);
    });
    karta.on('mousemove', function (e) { karta.getCanvas().style.cursor = station(e.point) || linjerVid(e.point).length ? 'pointer' : ''; });
    klar();
  }

  function ritaForklaring() {
    var ruta = document.getElementById('lk-forklaring');
    ruta.innerHTML = Object.keys(FARG).map(function (b) {
      return '<button type="button" class="lk-bolag" data-bolag="' + b + '" style="--f:' + FARG[b] + '">' +
             '<span class="lk-streck"></span>' + b + '</button>';
    }).join('');
    ruta.querySelectorAll('.lk-bolag').forEach(function (knapp) {
      knapp.onclick = function () {
        var b = knapp.dataset.bolag;
        avstangda[b] = !avstangda[b];
        knapp.classList.toggle('av', avstangda[b]);
        laggLinjer();
      };
    });
  }

  function oppna() {
    var o = document.getElementById('lk-overlay');
    o.classList.add('open');
    document.body.style.overflow = 'hidden';
    laddaKarta(function () { laddaRals(function () {
      // Vänta en bildruta: kartan måste få rutans riktiga storlek
      requestAnimationFrame(function () {
        if (karta) return karta.resize();
        try { byggKarta(ritaForklaring); } catch (e) { karta = null; kartfel(); }       // ingen WebGL
      });
    }); });
  }
  function stang() {
    document.getElementById('lk-overlay').classList.remove('open');
    document.body.style.overflow = '';
  }

  function init() {
    var stil = document.createElement('style');
    stil.textContent =
      '.lk-overlay{display:none;position:fixed;inset:0;z-index:1350;background:rgba(8,19,40,.72);' +
        'backdrop-filter:blur(16px) saturate(140%);-webkit-backdrop-filter:blur(16px) saturate(140%);' +
        'align-items:center;justify-content:center;padding:16px;}' +
      '.lk-overlay.open{display:flex;}' +
      '.lk-modal{width:100%;max-width:1080px;height:min(860px,calc(100dvh - 32px));display:flex;flex-direction:column;' +
        'background:linear-gradient(160deg,rgba(28,54,110,.78),rgba(10,22,52,.88));border:1px solid rgba(125,211,252,.3);' +
        'border-radius:20px;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.6),0 0 70px rgba(96,165,250,.18);}' +
      '.lk-head{display:flex;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid rgba(255,255,255,.08);}' +
      '.lk-titel{flex:1;font-weight:800;color:#fff;font-size:1rem;}' +
      '.lk-titel small{display:block;font-weight:500;font-size:.72rem;color:rgba(191,219,254,.75);margin-top:2px;}' +
      '.lk-stang{background:rgba(255,255,255,.1);border:none;color:#fff;width:30px;height:30px;border-radius:50%;cursor:pointer;}' +
      '#lk-karta{flex:1;min-height:0;background:#0b1526;}' +
      '.lk-forklaring{display:flex;gap:6px;flex-wrap:wrap;padding:10px 14px;border-top:1px solid rgba(255,255,255,.08);}' +
      '.lk-bolag{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:14px;cursor:pointer;' +
        'font-size:.72rem;font-weight:700;color:#e0ecff;background:rgba(255,255,255,.06);border:1px solid rgba(147,197,253,.25);}' +
      '.lk-bolag.av{opacity:.4;text-decoration:line-through;}' +
      '.lk-streck{width:16px;height:4px;border-radius:2px;background:var(--f);}' +
      '.lk-pop{display:flex;flex-direction:column;gap:6px;min-width:130px;font-family:inherit;}' +
      '.lk-pop button{padding:6px 10px;border-radius:8px;border:none;cursor:pointer;font-weight:700;' +
        'background:linear-gradient(135deg,#2563eb,#60a5fa);color:#fff;}' +
      '.lk-namn{padding:3px 6px;margin:0;border:0;background:none;cursor:pointer;white-space:nowrap;font:600 12px/1.2 inherit;font-family:inherit;color:#dbeafe;text-shadow:0 1px 2px #000,0 0 5px #000,0 0 9px #000;}' +
      '.lk-namn.lk-nav{font-size:13.5px;font-weight:800;color:#fff;}.lk-namn:hover{color:#fde047;}.lk-namn:focus-visible{outline:2px solid #fde047;border-radius:6px;}' +
      '#lk-karta .maplibregl-popup-content{background:#10213f;color:#eaf4ff;border:1px solid rgba(147,197,253,.35);border-radius:14px;padding:14px;box-shadow:0 14px 34px rgba(0,0,0,.55);font-family:inherit;}' +
      '#lk-karta .maplibregl-popup-anchor-bottom .maplibregl-popup-tip{border-top-color:#10213f;}#lk-karta .maplibregl-popup-anchor-top .maplibregl-popup-tip{border-bottom-color:#10213f;}' +
      '#lk-karta .maplibregl-popup-anchor-left .maplibregl-popup-tip{border-right-color:#10213f;}#lk-karta .maplibregl-popup-anchor-right .maplibregl-popup-tip{border-left-color:#10213f;}' +
      '#lk-karta .maplibregl-popup-close-button{color:#cfe2ff;font-size:20px;width:30px;height:30px;}' +
      '.lk-linje{max-height:300px;overflow-y:auto;min-width:210px;}.lk-linje p{margin:0 20px 8px 0;font-size:13px;color:#b8d0f2;}' +
      '.lk-linje summary{display:flex;align-items:center;gap:9px;padding:6px 22px 6px 0;cursor:pointer;list-style:none;}.lk-linje summary::-webkit-details-marker{display:none;}' +
      '.lk-linje summary i{flex:none;width:9px;height:26px;border-radius:4px;}.lk-linje summary b{display:block;font-size:13.5px;line-height:1.3;}.lk-linje summary small{font-size:12px;color:#b8d0f2;}' +
      '.lk-linje ol{margin:2px 0 8px;padding-left:40px;font-size:13px;line-height:1.6;}' +
      '.lk-fel{padding:30px;text-align:center;color:rgba(255,255,255,.7);}' +
      '.lk-oppna{display:flex;align-items:center;justify-content:center;gap:7px;width:100%;margin-top:10px;' +
        'padding:10px;border-radius:12px;cursor:pointer;font-size:.86rem;font-weight:700;color:#dbeafe;' +
        'background:rgba(255,255,255,.07);border:1px solid rgba(147,197,253,.3);' +
        'backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);transition:background .15s;}' +
      '.lk-oppna:hover{background:rgba(59,130,246,.22);color:#fff;}' +
      '#search-form > .lk-oppna{grid-column:1 / -1;}' +
      '@media(max-width:540px){.lk-overlay{padding:0}.lk-modal{height:100dvh;max-width:none;border-radius:0;border:none}}' +
      'body:has(.lk-overlay.open) .tc-fab-wrap{display:none;}';
    document.head.appendChild(stil);

    var ruta = document.createElement('div');
    ruta.innerHTML =
      '<div class="lk-overlay" id="lk-overlay">' +
        '<div class="lk-modal" role="dialog" aria-label="Våra linjer">' +
          '<div class="lk-head"><div class="lk-titel">🗺️ Våra linjer' +
            '<small>Huvudlinjerna — sökningen täcker alla tåg i Trafikverkets data. Tryck på en linje eller station. Vrid och luta med två fingrar eller höger musknapp.</small></div>' +
            '<button type="button" class="lk-stang" aria-label="Stäng">✕</button></div>' +
          '<div id="lk-karta"></div>' +
          '<div class="lk-forklaring" id="lk-forklaring"></div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(ruta.firstChild);
    document.querySelector('#lk-overlay .lk-stang').onclick = stang;
    document.getElementById('lk-overlay').addEventListener('click', function (e) {
      if (e.target.id === 'lk-overlay') stang();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && document.getElementById('lk-overlay').classList.contains('open')) stang();
    });

    // Knappen under Sök resa
    var sok = document.getElementById('search-btn');
    if (sok) {
      var knapp = document.createElement('button');
      knapp.type = 'button';
      knapp.className = 'lk-oppna';
      knapp.innerHTML = '🗺️ Se våra linjer på kartan';
      knapp.onclick = oppna;
      sok.insertAdjacentElement('afterend', knapp);
    }
    window.mptOppnaLinjekarta = oppna;
  }

  // ── Delas med chattens resekarta (train-chat.js) ──
  window.mptLaddaLeaflet = laddaLeaflet;
  window.mptKartbilder = function (karta) {
    var ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/';
    L.tileLayer(ESRI + 'World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 12, minZoom: 3, attribution: '&copy; Esri, OpenStreetMap'
    }).addTo(karta);
    karta.createPane('etiketter');
    karta.getPane('etiketter').style.zIndex = 450;
    karta.getPane('etiketter').style.pointerEvents = 'none';
    L.tileLayer(ESRI + 'World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 12, minZoom: 3, pane: 'etiketter'
    }).addTo(karta);
  };
  window.mptLaddaRals = laddaRals;
  /** Rälsens verkliga dragning genom stationerna [[lat, lon], …]. Kör efter mptLaddaRals. */
  window.mptLangsRalsen = function (punkter) {
    return langsRalsen(punkter).reduce(function (ut, b) { return ut.concat(b.p); }, []);
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
