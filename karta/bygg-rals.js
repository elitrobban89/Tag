// Bygger static/rals.json: Sveriges persontågsnät från station till station, med rälsens verkliga dragning.
// node karta/bygg-rals.js [mapp med rutorna]
const fs = require('fs'), path = require('path');
const MAPP = process.argv[2] || path.join(__dirname, 'osm');
const UT = path.join(__dirname, '../backend/src/main/resources/static/rals.json');
const R = 6371000, G = Math.PI / 180;
const meter = (a, b) => { const x = (b[1] - a[1]) * G * Math.cos((a[0] + b[0]) / 2 * G), y = (b[0] - a[0]) * G; return Math.hypot(x, y) * R; };

// ── Läs in ──
// Citybanans stationer ligger rakt under spåren ovan jord. Utan skillnaden åker fjärrtågen genom pendeltågstunneln.
const I_TUNNEL = /^Stockholm (City|Odenplan)$/, OVAN_JORD = /^Stockholm Central$/, iTunnel = new Set();
const sedda = new Set(), noder = [], id = new Map(), gr = [], stationer = [];
const nod = p => { const k = p.lat + ',' + p.lon; let i = id.get(k); if (i === undefined) { i = noder.length; id.set(k, i); noder.push([p.lat, p.lon]); gr.push([]); } return i; };
for (const f of fs.readdirSync(MAPP).filter(f => f.startsWith('ruta_'))) {
  for (const e of JSON.parse(fs.readFileSync(path.join(MAPP, f), 'utf8')).elements) {
    const k = e.type + e.id, t = e.tags || {};
    if (sedda.has(k)) continue;
    sedda.add(k);
    if (t.railway === 'station' || t.railway === 'halt') {
      const p = e.lat ? [e.lat, e.lon] : e.bounds ? [(e.bounds.minlat + e.bounds.maxlat) / 2, (e.bounds.minlon + e.bounds.maxlon) / 2] : null;
      if (p && t.name) stationer.push({ namn: t.name, p });
    } else if (e.type === 'way' && e.geometry && !/industrial|military/.test(t.usage || '')) {
      // Restid i stället för bara längd: då väljer ett snabbtåg stambanan före en kortare men långsam bana
      const fart = Math.min(200, parseInt(t.maxspeed, 10) || (t.usage === 'main' ? 130 : t.usage === 'branch' ? 90 : 50)) / 3.6;
      const g = e.geometry.filter(Boolean).map(nod);
      if (t.tunnel) g.forEach(n => iTunnel.add(n));
      for (let i = 1; i < g.length; i++) {
        const l = meter(noder[g[i - 1]], noder[g[i]]), s = l / Math.max(8, fart);
        gr[g[i - 1]].push([g[i], s, l]); gr[g[i]].push([g[i - 1], s, l]);
      }
    }
  }
}
// Bohusbanan mellan Göteborg och Brunnsbo byggs om (2026-12): det nya spåret är inte inlagt som färdigt än
const BYGGS = [
  [57.7257924,11.9718585], [57.7259371,11.9708468], [57.7261441,11.969656], [57.7263489,11.9685664], [57.7266425,11.9669501],
  [57.7269669,11.9651678], [57.7271091,11.9644554], [57.7272189,11.9639814], [57.7273572,11.963428], [57.7276328,11.9625781],
  [57.7277325,11.9622932], [57.7280396,11.9615761], [57.7282179,11.9612221], [57.7284385,11.960813], [57.7285803,11.960581],
  [57.7289139,11.9600821], [57.7290887,11.9598595], [57.7295569,11.9592994]
].map(([lat, lon]) => nod({ lat, lon }));
for (let i = 1; i < BYGGS.length; i++) { const a = BYGGS[i - 1], b = BYGGS[i], l = meter(noder[a], noder[b]); gr[a].push([b, l / 20, l]); gr[b].push([a, l / 20, l]); }
console.log(noder.length + ' spårpunkter, ' + stationer.length + ' stationer');

// ── Laga korta hål i kartdatan: en spårände kopplas till spåret rakt framför den ──
const ruta = new Map(), cell = p => Math.round(p[0] * 100) + ',' + Math.round(p[1] * 50);
noder.forEach((p, i) => { const c = cell(p); (ruta.get(c) || ruta.set(c, []).get(c)).push(i); });
const nara = (p, m) => { const u = [], a = Math.round(p[0] * 100), b = Math.round(p[1] * 50); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const n of ruta.get((a + i) + ',' + (b + j)) || []) { const d = meter(p, noder[n]); if (d <= m) u.push([d, n]); } return u.sort((x, y) => x[0] - y[0]); };
const andar = []; gr.forEach((g, i) => { if (g.length === 1) andar.push(i); });
const rakt = (a, b, c) => { const p = noder[a], q = noder[b], r = noder[c], k = Math.cos(q[0] * G), x1 = (q[1] - p[1]) * k, y1 = q[0] - p[0], x2 = (r[1] - q[1]) * k, y2 = r[0] - q[0]; return (x1 * x2 + y1 * y2) / (Math.hypot(x1, y1) * Math.hypot(x2, y2) || 1) > .97; };
let lagade = 0;
for (const a of andar) {
  if (gr[a].length > 1) continue;
  const fran = gr[a][0][0], framfor = nara(noder[a], 250).filter(([l, n]) => l > 0 && n !== fran && rakt(fran, a, n) && gr[n].some(g => rakt(a, n, g[0])));
  if (!framfor.length) continue;
  const [l, n] = framfor[0];
  gr[a].push([n, l / 20, l]); gr[n].push([a, l / 20, l]); lagade++;
}
console.log(lagade + ' glapp lagade');

// ── Vilka spårpunkter hör till en station? ──
const agare = new Int32Array(noder.length).fill(-1), avst = new Float64Array(noder.length).fill(1e9);
// Samma station kan stå två gånger (som punkt och som yta): behåll en
const unika = [];
for (const s of stationer) if (!unika.some(u => u.namn === s.namn && meter(u.p, s.p) < 800)) unika.push(s);
unika.forEach((s, i) => {
  const ratt = ([, k]) => I_TUNNEL.test(s.namn) ? iTunnel.has(k) : !OVAN_JORD.test(s.namn) || !iTunnel.has(k);
  let n = nara(s.p, 130).filter(ratt);
  if (!n.length) n = nara(s.p, 500).filter(ratt).slice(0, 1);
  s.har = n.length > 0;
  for (const [d, k] of n) if (d < avst[k]) { avst[k] = d; agare[k] = i; }
});
const punkter = unika.map(() => []);
agare.forEach((s, n) => { if (s >= 0) punkter[s].push(n); });

// ── Väg till grannstationerna. Tillståndet är (från, till) så att tåget inte kan vända tvärt i en växel ──
class Hog { constructor() { this.a = []; } push(x) { const a = this.a; a.push(x); let i = a.length - 1; while (i) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
  pop() { const a = this.a, t = a[0], s = a.pop(); if (a.length) { a[0] = s; let i = 0; for (;;) { let m = i, l = 2 * i + 1; if (l < a.length && a[l][0] < a[m][0]) m = l; if (++l < a.length && a[l][0] < a[m][0]) m = l; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } } return t; } }
const tvart = (a, b, c) => { const p = noder[a], q = noder[b], r = noder[c], k = Math.cos(q[0] * G), x1 = (q[1] - p[1]) * k, y1 = q[0] - p[0], x2 = (r[1] - q[1]) * k, y2 = r[0] - q[0]; return x1 * x2 + y1 * y2 < 0; };
const kanter = new Map();
unika.forEach((s, si) => {
  const h = new Hog(), fore = new Map(), klar = new Set(), hittad = new Set();
  for (const n of punkter[si]) for (const [m, t, l] of gr[n]) if (agare[m] !== si) h.push([t, l, n, m, null]);
  while (h.a.length) {
    const [t, l, a, b, f] = h.pop(), k = a * 2097152 + b;
    if (klar.has(k) || l > 160000) continue;
    klar.add(k); fore.set(k, f);
    const o = agare[b];
    if (o === si) continue;
    if (o >= 0) {
      if (hittad.has(o)) continue;
      hittad.add(o);
      const u = [b]; for (let q = k; q != null; q = fore.get(q)) u.push(Math.floor(q / 2097152));
      const nyckel = Math.min(si, o) + '|' + Math.max(si, o), v = kanter.get(nyckel);
      if (!v || t < v.t) { const g = u.reverse().map(n => noder[n]); kanter.set(nyckel, { a: Math.min(si, o), b: Math.max(si, o), t, l, g: si < o ? g : g.reverse() }); }
      continue;
    }
    for (const [m, dt, dl] of gr[b]) if (m !== a && !tvart(a, b, m)) { const nk = b * 2097152 + m; if (!klar.has(nk)) h.push([t + dt, l + dl, b, m, k]); }
  }
});
// Kanter som bara är ett förbikörningsspår utanför en station kan undvaras
const gran = unika.map(() => []);
for (const e of kanter.values()) { gran[e.a].push(e); gran[e.b].push(e); }
let bort = 0;
for (const e of [...kanter.values()].sort((x, y) => y.l - x.l)) {
  const d = new Map([[e.a, 0]]), h = new Hog(); h.push([0, e.a]); const tak = e.l * 1.004 + 400; let ok = false;
  while (h.a.length) { const [x, n] = h.pop(); if (x > tak) break; if (n === e.b) { ok = true; break; } if (x > d.get(n)) continue; for (const g of gran[n]) if (g !== e && !g.bort) { const m = g.a === n ? g.b : g.a, y = x + g.l; if (y < (d.get(m) ?? 1e12)) { d.set(m, y); h.push([y, m]); } } }
  if (ok) { e.bort = true; bort++; }
}

// ── Förenkla (12 m, under en pixel på kartans närmaste zoom) och packa ──
function enkla(p, tol) {
  const beh = new Uint8Array(p.length); beh[0] = beh[p.length - 1] = 1; const st = [[0, p.length - 1]];
  while (st.length) { const [a, b] = st.pop(), k = Math.cos(p[a][0] * G), m = G * R, dx = (p[b][1] - p[a][1]) * k * m, dy = (p[b][0] - p[a][0]) * m, L = Math.hypot(dx, dy); let v = 0, w = -1;
    for (let i = a + 1; i < b; i++) { const x = (p[i][1] - p[a][1]) * k * m, y = (p[i][0] - p[a][0]) * m, d = L ? Math.abs(x * dy - y * dx) / L : Math.hypot(x, y); if (d > v) { v = d; w = i; } }
    if (v > tol) { beh[w] = 1; st.push([a, w], [w, b]); } }
  return p.filter((_, i) => beh[i]);
}
const packa = p => { let s = '', f = [0, 0]; for (const q of p) [0, 1].forEach(i => { const v = Math.round(q[i] * 1e4); let d = v - f[i]; f[i] = v; d = d < 0 ? ~(d << 1) : d << 1; while (d >= 32) { s += String.fromCharCode((32 | (d & 31)) + 63); d >>= 5; } s += String.fromCharCode(d + 63); }); return s; };
// Fast ordning, så att veckans ändring bara innehåller det som verkligen ändrats
const ord = e => unika[e.a].namn + unika[e.a].p + unika[e.b].namn + unika[e.b].p;
const kvar = [...kanter.values()].filter(e => !e.bort).sort((x, y) => ord(x) < ord(y) ? -1 : 1), nyttId = new Map(), S = []; let punktantal = 0;
const nr = i => { if (!nyttId.has(i)) { nyttId.set(i, S.length); S.push([unika[i].namn, +unika[i].p[0].toFixed(4), +unika[i].p[1].toFixed(4)]); } return nyttId.get(i); };
const E = kvar.map(e => { const g = enkla(e.g, 12); punktantal += g.length; return [nr(e.a), nr(e.b), Math.round(e.t), packa(g)]; });
fs.writeFileSync(UT, JSON.stringify({ kalla: '© OpenStreetMap-bidragsgivare (ODbL)', stationer: S, strackor: E }));
console.log(S.length + ' stationer, ' + E.length + ' sträckor (' + bort + ' överflödiga bort), ' + punktantal + ' punkter, ' +
  Math.round(kvar.reduce((s, e) => s + e.l, 0) / 1000) + ' km, ' + Math.round(fs.statSync(UT).size / 1024) + ' kB');
