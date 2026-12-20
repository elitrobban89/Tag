// Veckokollen av tågkartan (.github/workflows/tagnat.yml). Två delar:
//   node karta/kolla-linjer.js nat [gammal rals.json]   Hänger nätet ihop? Avslutar med fel om inte.
//   node karta/kolla-linjer.js stopp                    Finns linjernas stopp i Trafikverkets tåg? Skriver avvikelserna.
const fs = require('fs'), path = require('path');
const STATIC = path.join(__dirname, '../backend/src/main/resources/static');
const APP = process.env.APP_URL || 'https://tag-k5we.onrender.com';

// Kör kartans egen kod, så att kollen söker väg precis som webbläsaren gör
function karta(ralsfil) {
  const kod = fs.readFileSync(path.join(STATIC, 'linjekarta.js'), 'utf8')
    .replace(/  if \(document\.readyState === 'loading'\)/, "  window.prov = { ST: ST, LINJER: LINJER, langsRalsen: langsRalsen, km: km };\n$&");
  const window = {}, document = { readyState: 'loading', addEventListener() {} };
  const fetch = async () => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(ralsfil, 'utf8')) });
  new Function('window', 'document', 'fetch', kod)(window, document, fetch);
  if (!window.prov) throw new Error('linjekarta.js har ändrat form, kollen hittar inte linjerna');
  return new Promise(klar => window.mptLaddaRals(() => klar(window.prov)));
}
const langd = (p, bitar) => bitar.reduce((s, b) => s + b.p.slice(1).reduce((q, x, i) => q + p.km(b.p[i], x), 0), 0);

async function nat(gammal) {
  const ny = path.join(STATIC, 'rals.json'), fel = [];
  const n = JSON.parse(fs.readFileSync(ny, 'utf8')), p = await karta(ny);
  const fore = gammal && JSON.parse(fs.readFileSync(gammal, 'utf8')), q = gammal && await karta(gammal);
  if (fore) for (const k of ['stationer', 'strackor'])
    if (n[k].length < fore[k].length * .97) fel.push(`${k}: ${fore[k].length} blev ${n[k].length}`);
  p.LINJER.forEach(l => {
    const utan = l.via.filter(s => !p.ST[s]);
    if (utan.length) return fel.push(`${l.namn}: läge saknas för ${utan.join(', ')}`);
    const punkter = l.via.map(s => p.ST[s]), b = p.langsRalsen(punkter), nu = langd(p, b);
    const raka = b.filter(x => String(x.id).startsWith('rak')).length;
    if (raka) fel.push(`${l.namn}: ${raka} sträckor saknar räls`);
    if (q) { const da = langd(q, q.langsRalsen(punkter)); if (Math.abs(nu - da) > Math.max(8, da * .05)) fel.push(`${l.namn}: ${Math.round(da)} km blev ${Math.round(nu)} km`); }
  });
  console.log(fel.length ? fel.map(f => '- ' + f).join('\n') : `Nätet är helt: ${n.stationer.length} stationer, ${p.LINJER.length} linjer`);
  if (fel.length) process.exitCode = 1;
}

const vanta = ms => new Promise(r => setTimeout(r, ms));
async function hamta(url, val) {
  for (let i = 0; i < 4; i++) {
    try { const r = await fetch(APP + url, { ...val, signal: AbortSignal.timeout(90000) }); if (r.ok) return await r.json(); } catch (e) { /* tjänsten sover eller är upptagen */ }
    await vanta(5000 * (i + 1));
  }
  throw new Error('Tågappen svarar inte: ' + url);
}

// Vad bolaget på kartan heter i Trafikverkets data. Bolag som inte står här (Regionaltåg) får köras av vem som helst.
const HETER = { 'SJ': /^SJ/, 'VR': /^VR/, 'Öresundståg': /^Öresundståg/, 'Mälartåg': /^Mälartåg/, 'Västtrafik': /Västtåg|Västtrafik|Vänertåg/i, 'Krösatåg': /^Krösatåg/, 'Nattåg': /nattåg/i };

async function stopp() {
  const p = await karta(path.join(STATIC, 'rals.json')), ut = [], enc = encodeURIComponent;
  // Trafikverket har tågen några dagar framåt. En linje som inte går någon av dagarna är värd en titt.
  const start = process.env.DAG ? new Date(process.env.DAG) : new Date(Date.now() + 864e5);
  const dagar = [0, 1, 3].map(n => { const d = new Date(start); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); });
  let utanTag = 0;
  for (const l of p.LINJER) {
    const fran = l.via[0], till = l.via[l.via.length - 1]; let bast = null;
    for (const dag of dagar) {
      if (bast && !bast.saknas.length) break;
      const svar = await hamta('/api/search', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ from: fran, to: till, date: dag }) });
      const tag = (svar.departures || []).filter(x => !x.transfers && !x.canceled && !/buss/i.test(x.operatorName + x.productInformation)
        && (!HETER[l.bolag] || HETER[l.bolag].test(x.operatorName) || HETER[l.bolag].test(x.productInformation || '')));
      for (const t of tag.slice(0, 20)) {
        const s = (await hamta(`/api/train-stops?train=${enc(t.trainId)}&date=${dag}&from=${enc(fran)}&to=${enc(till)}`)).map(x => x.namn);
        const saknas = l.via.filter(v => !s.includes(v));
        if (s.length > 1 && (!bast || saknas.length < bast.saknas.length)) bast = { id: t.trainId, dag, bolag: t.operatorName, saknas, s };
        if (bast && !bast.saknas.length) break;
      }
    }
    if (process.env.PRATA) console.error((!bast ? '?? ' : bast.saknas.length ? '!! ' : 'ok ') + l.bolag + ' ' + l.namn + (bast ? ` (${bast.bolag} ${bast.id}, ${bast.dag})` : ''));
    if (!bast) utanTag++;
    if (!bast) ut.push(`**${l.namn}** (${l.bolag}): inget direkttåg ${dagar.join(', ')}`);
    else if (bast.saknas.length) ut.push(`**${l.namn}** (${l.bolag}): stannar inte i ${bast.saknas.join(', ')}. Närmast är ${bast.bolag} ${bast.id}: ${bast.s.join(', ')}`);
  }
  if (utanTag > p.LINJER.length / 2) throw new Error('Trafikverket saknar tåg för de flesta linjerna, så kollen säger inget den här gången');
  if (ut.length) console.log(ut.map(x => '- ' + x).join('\n'));
}

module.exports = { karta };                                            // bygg-bild.js ritar med samma linjer
if (require.main === module)
  (process.argv[2] === 'stopp' ? stopp() : nat(process.argv[3])).catch(e => { console.error(e.message); process.exitCode = 1; });
