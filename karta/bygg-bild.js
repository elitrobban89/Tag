// Ritar static/linjer.svg, bilden på knappen "Våra linjer": de riktiga linjerna i södra Sverige, lutade
// som på 3D-kartan, med några tåg som rullar. Kör efter bygg-rals.js: node karta/bygg-bild.js
const fs = require('fs'), path = require('path'), { karta } = require('./kolla-linjer.js');
const STATIC = path.join(__dirname, '../backend/src/main/resources/static');
const B = 560, H = 190, MITT = [58.45, 14.9], LUT = 52 * Math.PI / 180, AVST = 620, SKALA = 1.28, HOJD = 3.2;
const FARG = { 'SJ': '#f43f3f', 'VR': '#22c55e', 'Öresundståg': '#a78bfa', 'Mälartåg': '#14b8a6', 'Västtrafik': '#38bdf8', 'Krösatåg': '#fde047', 'Regionaltåg': '#f97316', 'Nattåg': '#e879f9' };
const STAD = { 'Göteborg C': 'Göteborg', 'Stockholm C': 'Stockholm', 'Örebro C': 'Örebro', 'Linköping C': 'Linköping', 'Jönköping C': 'Jönköping', 'Karlstad C': 'Karlstad' };

function pa(p) {                                                       // [lat, lon] till bildpunkt, sedd snett uppifrån
  const x = (p[1] - MITT[1]) * 111.2 * Math.cos(MITT[0] * Math.PI / 180), y = (p[0] - MITT[0]) * 111.2, s = AVST / (AVST + y * Math.sin(LUT)) * SKALA;
  return [B / 2 + x * s, H / 2 + 6 - y * Math.cos(LUT) * s];
}
function glesa(p, tal) {                                               // Douglas-Peucker
  if (p.length < 3) return p;
  const [a, b] = [p[0], p[p.length - 1]], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
  let m = 0, k = 0;
  p.forEach((q, i) => { const d = Math.abs((q[0] - a[0]) * dy - (q[1] - a[1]) * dx) / l; if (d > m) { m = d; k = i; } });
  return m < tal ? [a, b] : glesa(p.slice(0, k + 1), tal).slice(0, -1).concat(glesa(p.slice(k), tal));
}
const d = p => 'M' + p.map(q => q.map(v => +v.toFixed(1)).join(' ')).join('L');
const morkare = hex => '#' + [1, 3, 5].map(i => ('0' + Math.round(parseInt(hex.substr(i, 2), 16) * .5).toString(16)).slice(-2)).join('');

(async () => {
  const k = await karta(path.join(STATIC, 'rals.json')), strackor = {}, banor = [];
  const syns = p => p.some(q => q[0] > -30 && q[0] < B + 30 && q[1] > -20 && q[1] < H + 25);
  k.LINJER.forEach(l => k.langsRalsen(l.via.map(s => k.ST[s])).forEach(b => {
    const s = strackor[b.id] = strackor[b.id] || { p: b.p.map(pa), bolag: [] };
    if (!s.bolag.includes(l.bolag)) s.bolag.push(l.bolag);
  }));
  for (const s of Object.values(strackor)) {
    if (!syns(s.p)) continue;
    const p = glesa(s.p, .7); s.bolag.sort((a, b) => Object.keys(FARG).indexOf(a) - Object.keys(FARG).indexOf(b));
    s.bolag.slice(0, 3).forEach((bolag, i, alla) => {
      const o = (i - (alla.length - 1) / 2) * 2.5;
      banor.push({ bolag, d: d(p.map((q, n) => {
        const f = p[Math.max(0, n - 1)], e = p[Math.min(p.length - 1, n + 1)], dx = e[0] - f[0], dy = e[1] - f[1], len = Math.hypot(dx, dy) || 1;
        return [q[0] - dy / len * o, q[1] + dx / len * o];
      })) });
    });
  }
  const perFarg = Object.keys(FARG).map(f => [FARG[f], banor.filter(b => b.bolag === f).map(b => b.d).join('')]).filter(x => x[1]);
  const lager = (dy, farg) => `<g transform="translate(0 ${-dy})">${perFarg.map(([f, p], i) => `<use href="#b${i}" stroke="${farg(f)}"/>`).join('')}</g>`;
  const tag = [['Göteborg C', 'Skövde C', 'Katrineholm C', 'Stockholm C', '#ffffff', 15, 0], ['Malmö C', 'Nässjö C', 'Linköping C', 'Stockholm C', '#ffffff', 19, -7], ['Göteborg C', 'Borås C', 'Värnamo C', 'Växjö', '#ffffff', 13, -4]];
  const rull = tag.map(([a, b, c, e, f, tid, start]) => `<g class="t" style="offset-path:path('${d(glesa(k.langsRalsen([a, b, c, e].map(s => k.ST[s])).flatMap(x => x.p).map(pa), .7))}');animation-duration:${tid}s;animation-delay:${start}s"><rect x="-8" y="-5.6" width="16" height="5" rx="2.4" fill="${f}" stroke="#0b1a36" stroke-width=".8"/><path d="M-5 -3.6h8" stroke="#1d4ed8" stroke-width="1.5" stroke-dasharray="2 1"/></g>`).join('');
  const stader = Object.entries(STAD).map(([s, namn]) => { const [x, y] = pa(k.ST[s]).map(v => +v.toFixed(1)); return `<ellipse cx="${x}" cy="${y}" rx="4.6" ry="3" fill="#7f93b8"/><ellipse cx="${x}" cy="${y - HOJD - .6}" rx="4.6" ry="3" fill="#fff" stroke="#1d4ed8"/><text x="${x + (namn === 'Stockholm' ? -8 : 8)}" y="${y - 7}"${namn === 'Stockholm' ? ' text-anchor="end"' : ''}>${namn}</text>`; }).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${B} ${H}"><style>path,use{fill:none;stroke-linecap:round;stroke-linejoin:round}text{font:700 11.5px system-ui,'Segoe UI',sans-serif;fill:#fff;paint-order:stroke;stroke:#0b1a36;stroke-width:3px;stroke-linejoin:round}.t{offset-rotate:auto;animation:kor linear infinite alternate}@keyframes kor{from{offset-distance:0%}to{offset-distance:100%}}@media(prefers-reduced-motion:reduce){.t{animation:none;offset-distance:45%}}</style>` +
    `<defs>${perFarg.map(([, p], i) => `<path id="b${i}" d="${p}"/>`).join('')}</defs><g stroke-width="4.6" opacity=".4">${lager(-2.5, () => '#020817')}</g><g stroke-width="2.6">${[0, 1.1, 2.2].map(y => lager(y, morkare)).join('')}${lager(HOJD, f => f)}</g>${rull}${stader}</svg>\n`;
  fs.writeFileSync(path.join(STATIC, 'linjer.svg'), svg);
  console.log(`linjer.svg ${Math.round(svg.length / 1024)} kB, ${banor.length} banor`);
})();
