// Hämtar järnvägsspår och stationer ur OpenStreetMap (Overpass) i rutor, till karta/osm/.
// Kör om den tills alla rutor finns: node karta/hamta-osm.js   Sedan: node karta/bygg-rals.js
// Data: © OpenStreetMap-bidragsgivare, ODbL.
const fs = require('fs'), path = require('path');
const MAPP = process.argv[2] || path.join(__dirname, 'osm');
const SERVRAR = ['https://overpass.openstreetmap.fr', 'https://overpass-api.de', 'https://overpass.kumi.systems', 'https://overpass.private.coffee'];

const rutor = [];
for (let la = 55.2; la < 62; la += 1.15)
  for (const [a, b] of [[10.6, 13], [13, 15], [15, 17], [17, 19.3]]) rutor.push([la, a, Math.min(62.1, la + 1.15), b]);
for (const [la, lb] of [[62.1, 63.5], [63.5, 65], [65, 66.5], [66.5, 68.6]])
  for (const [a, b] of [[11.8, 16], [16, 20], [20, 24.3]]) rutor.push([la, a, lb, b]);

const vanta = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  fs.mkdirSync(MAPP, { recursive: true });
  let klara = 0;
  for (const r of rutor) {
    const bb = r.map(x => x.toFixed(2)).join(','), fil = path.join(MAPP, 'ruta_' + bb + '.json');
    if (fs.existsSync(fil)) { klara++; continue; }
    const q = `[out:json][timeout:60];(way(${bb})["railway"="rail"]["service"!~"."];` +
      `nwr(${bb})["railway"~"^(station|halt)$"]["station"!~"subway|light_rail"];);out tags geom qt;`;
    for (let i = 0; i < 6; i++) {
      try {
        const svar = await fetch(SERVRAR[i % SERVRAR.length] + '/api/interpreter', {
          method: 'POST', headers: { 'User-Agent': 'rail-map-build/1.0', 'content-type': 'application/x-www-form-urlencoded' },
          body: 'data=' + encodeURIComponent(q), signal: AbortSignal.timeout(70000) });
        const t = await svar.text();
        if (t[0] === '{' && !JSON.parse(t).remark) { fs.writeFileSync(fil, t); klara++; break; }
      } catch (e) { /* nästa server */ }
      await vanta(2500);
    }
    await vanta(700);
  }
  console.log(klara + ' av ' + rutor.length + ' rutor');
  if (klara < rutor.length) process.exitCode = 1;
})();
