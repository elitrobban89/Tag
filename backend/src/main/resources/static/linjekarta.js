/* Linjekartan — "Våra linjer" (MiniPrisTåget)
 * (c) 2026 Robert Andersson Kopler. Alla rättigheter förbehållna.
 *
 * Huvudlinjerna i appen ritade på en karta, färgade per bolag, i stil med VR:s
 * destinationskarta. Sökningen täcker ALLA tåg i Trafikverkets data — kartan visar de
 * linjer som går mest, inte en gräns för vad som går att söka.
 *
 * Leaflet laddas först när kartan öppnas (ingen kostnad för den som aldrig öppnar den).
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
    'Strängnäs': [59.3703, 17.0282], 'Eskilstuna C': [59.3694, 16.5055]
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
      via: ['Malmö C', 'Lund C', 'Hässleholm', 'Alvesta', 'Växjö', 'Kalmar C'] },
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
    { bolag: 'Regionaltåg', namn: 'Linköping – Vimmerby – Kalmar (Krösatåg)',
      via: ['Linköping C', 'Kisa', 'Vimmerby', 'Hultsfred', 'Kalmar C'] },   // Stångådalsbanan — Västervik är en sidobana
    { bolag: 'Regionaltåg', namn: 'Nässjö – Jönköping',
      via: ['Nässjö C', 'Jönköping C'] },
    { bolag: 'Regionaltåg', namn: 'Umeå – Luleå (Norrtåg)',
      via: ['Umeå C', 'Boden C', 'Luleå'] },
    { bolag: 'Regionaltåg', namn: 'Luleå – Kiruna (Norrtåg)',
      via: ['Luleå', 'Boden C', 'Kiruna'] },
    { bolag: 'Nattåg', namn: 'Stockholm – Boden – Kiruna (nattåg)',   // tåg 94; till Luleå byter man i Boden
      via: ['Stockholm C', 'Arlanda C', 'Uppsala C', 'Gävle C', 'Söderhamn', 'Hudiksvall', 'Sundsvall C', 'Härnösand C',
            'Örnsköldsvik C', 'Umeå C', 'Boden C', 'Kiruna'] }
  ];

  var FARG = { 'SJ': '#dc2626', 'VR': '#16a34a', 'Öresundståg': '#a78bfa', 'Mälartåg': '#14b8a6',
               'Västtrafik': '#38bdf8', 'Regionaltåg': '#f59e0b', 'Nattåg': '#e879f9' };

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

  // Flera bolag på samma räls läggs sida vid sida, några bildpunkter isär, så att alla färger
  // syns. Avståndet är i bildpunkter och inte i grader: inzoomat ligger linjen på spåret.
  function laggLinjer() {
    var z = karta.getZoom(), pa = {}, ordning = Object.keys(FARG), isar = z < 6 ? 3 : 4;
    linjer.forEach(function (l) {
      if (avstangda[l.bolag]) return;
      l.bitar.forEach(function (b) { var s = pa[b.id] = pa[b.id] || []; if (s.indexOf(l.bolag) < 0) s.push(l.bolag); });
    });
    Object.keys(pa).forEach(function (id) { pa[id].sort(function (a, b) { return ordning.indexOf(a) - ordning.indexOf(b); }); });
    linjer.forEach(function (l) {
      if (avstangda[l.bolag]) { karta.removeLayer(l.linje); return; }
      var ut = [];
      l.bitar.forEach(function (b) {
        var s = pa[b.id], ut_ = (s.indexOf(l.bolag) - (s.length - 1) / 2) * isar * (b.vand ? -1 : 1);
        if (!ut_) { ut = ut.concat(b.p); return; }
        var q = b.p.map(function (p) { return karta.project(p, z); });
        q.forEach(function (p, i) {
          var f = q[Math.max(0, i - 1)], e = q[Math.min(q.length - 1, i + 1)], dx = e.x - f.x, dy = e.y - f.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
          ut.push(karta.unproject([p.x - dy / d * ut_, p.y + dx / d * ut_], z));
        });
      });
      l.linje.setLatLngs(ut);
      if (!karta.hasLayer(l.linje)) l.linje.addTo(karta);
    });
  }

  function laddaLeaflet(klar) {
    if (window.L) return klar();
    var css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css';
    document.head.appendChild(css);
    var js = document.createElement('script');
    js.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js';
    js.onload = klar;
    js.onerror = function () {
      document.getElementById('lk-karta').innerHTML =
        '<div class="lk-fel">Kartan kunde inte laddas just nu. Sökningen fungerar som vanligt.</div>';
    };
    document.head.appendChild(js);
  }

  function byggKarta() {
    // zoomSnap 0.25: med hela steg blev Sverige frimärksstort på en smal telefon
    karta = L.map('lk-karta', { zoomControl: true, attributionControl: true, scrollWheelZoom: true, zoomSnap: 0.25 })
      .setView([61.2, 15.4], 5);
    var ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/';
    L.tileLayer(ESRI + 'World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 12, minZoom: 3,
      attribution: 'Karta &copy; <a href="https://www.esri.com/">Esri</a>, HERE, Garmin, &copy; OpenStreetMap'
    }).addTo(karta);
    // Ortnamnen i ett eget lager OVANPÅ linjerna, så städerna går att läsa
    karta.createPane('etiketter');
    karta.getPane('etiketter').style.zIndex = 450;
    karta.getPane('etiketter').style.pointerEvents = 'none';
    L.tileLayer(ESRI + 'World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 12, minZoom: 3, pane: 'etiketter'
    }).addTo(karta);

    LINJER.forEach(function (l) {
      var bitar = langsRalsen(l.via.map(function (n) { return ST[n]; }).filter(Boolean));
      var linje = L.polyline([], {
        color: FARG[l.bolag] || '#94a3b8', weight: 3.5, opacity: .92, lineCap: 'round',
        dashArray: l.bolag === 'Nattåg' ? '2 8' : null
      }).bindTooltip('<b>' + l.bolag + '</b> · ' + l.namn + '<br><small>Klicka för stationerna</small>', { sticky: true })
        // Stationerna längs linjen, i ordning — samma fråga som i chattens resekarta: var stannar den?
        .bindPopup('<div class="lk-linje"><b>' + l.namn + '</b><span>' + l.bolag + ' · ' + l.via.length + ' stationer</span><ol>' +
          l.via.map(function (n) { return '<li>' + n + '</li>'; }).join('') + '</ol></div>', { maxWidth: 260 });
      linje.on('mouseover', function () { linje.setStyle({ weight: 7, opacity: 1 }); });
      linje.on('mouseout', function () { linje.setStyle({ weight: 3.5, opacity: .92 }); });
      linjer.push({ bolag: l.bolag, linje: linje, bitar: bitar });
    });
    laggLinjer();
    karta.on('zoomend', laggLinjer);

    // Stationer: prick + popup med "Res härifrån" / "Res hit"
    var medLinje = {};
    LINJER.forEach(function (l) { l.via.forEach(function (n) { medLinje[n] = (medLinje[n] || 0) + 1; }); });
    var namnlappar = [];
    Object.keys(ST).forEach(function (namn) {
      var stor = medLinje[namn] >= 3;
      var prick = L.circleMarker(ST[namn], {
        radius: stor ? 6 : 4, color: '#fff', weight: 2, fillColor: stor ? '#60a5fa' : '#1e3a8a', fillOpacity: 1
      });
      // Namnet står vid pricken. Knutpunkterna (tre linjer eller fler) syns redan i Sverigevyn,
      // övriga när man zoomat in — alla sextio samtidigt hade blivit en textklump över Mälardalen.
      prick.bindTooltip(namn.replace(/ C$/, ''), { permanent: true, direction: 'right', offset: [6, 0],
                                                     className: 'lk-namn' + (stor ? ' lk-nav' : '') });
      namnlappar.push({ prick: prick, stor: stor });
      prick.bindPopup(
        '<div class="lk-pop"><b>' + namn + '</b>' +
        '<button type="button" data-fran="' + namn + '">Res härifrån</button>' +
        '<button type="button" data-till="' + namn + '">Res hit</button></div>'
      ).addTo(karta);
    });
    function visaNamn() {
      var z = karta.getZoom();
      namnlappar.forEach(function (n) {
        var el = n.prick.getTooltip() && n.prick.getTooltip().getElement();
        if (el) el.style.display = (n.stor ? z >= 4.5 : z >= 6.5) ? '' : 'none';
      });
    }
    karta.on('zoomend', visaNamn);
    setTimeout(visaNamn, 0);
    karta.on('popupopen', function (e) {
      var el = e.popup.getElement();
      if (!el) return;
      el.querySelectorAll('button').forEach(function (b) {
        b.onclick = function () {
          if (b.dataset.fran) document.getElementById('from').value = b.dataset.fran;
          if (b.dataset.till) document.getElementById('to').value = b.dataset.till;
          stang();
          var tomt = !document.getElementById('from').value || !document.getElementById('to').value;
          var falt = document.getElementById(tomt && b.dataset.fran ? 'to' : 'from');
          if (tomt) falt.focus();
        };
      });
    });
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
    laddaLeaflet(function () { laddaRals(function () {
      if (!karta) { byggKarta(); ritaForklaring(); }
      // Kartan ritades i en dold ruta — räkna om storleken nu när den syns
      // Zooma till linjerna (inte hela Norden) när rutan har fått sin storlek
      setTimeout(function () {
        karta.invalidateSize();
        var granser = L.latLngBounds(Object.keys(ST).map(function (n) { return ST[n]; }));
        karta.fitBounds(granser, { padding: [18, 18] });
      }, 60);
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
      '.lk-modal{width:100%;max-width:760px;height:min(640px,calc(100dvh - 32px));display:flex;flex-direction:column;' +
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
      '.leaflet-tooltip.lk-namn{background:transparent;border:none;box-shadow:none;padding:0;color:rgba(219,234,254,.85);' +
        'font-size:10.5px;font-weight:600;text-shadow:0 1px 3px #000,0 0 6px #000;}' +
      '.leaflet-tooltip.lk-namn::before{display:none;}' +
      '.leaflet-tooltip.lk-namn.lk-nav{color:#fff;font-size:11.5px;font-weight:800;}' +
      '.lk-linje{font-family:inherit;min-width:180px;}' +
      '.lk-linje span{display:block;font-size:11px;color:#64748b;margin:2px 0 6px;}' +
      '.lk-linje ol{margin:0;padding-left:20px;max-height:220px;overflow-y:auto;font-size:12.5px;line-height:1.55;}' +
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
            '<small>Huvudlinjerna — sökningen täcker alla tåg i Trafikverkets data. Tryck på en linje för dess stationer, eller på en station.</small></div>' +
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
