// Datumvalet: en egen kalender i stället för webbläsarens. De vanliga datumfälten finns kvar dolda och bär
// värdet, så resten av appen läser och skriver .value som förut. Utan det här skriptet syns de som vanligt.
(function () {
  'use strict';
  var MANAD = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december'];
  var DAG = ['sön', 'mån', 'tis', 'ons', 'tor', 'fre', 'lör'];
  var $ = function (id) { return document.getElementById(id); };
  function datum(iso) { return new Date(iso + 'T12:00:00'); }
  function isoAv(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function plus(iso, n) { var d = datum(iso); d.setDate(d.getDate() + n); return isoAv(d); }
  function idag() { return isoAv(new Date()); }
  function kort(iso) { var d = datum(iso); return DAG[d.getDay()] + ' ' + d.getDate() + ' ' + MANAD[d.getMonth()].slice(0, 3); }
  function nara(iso) { return iso === idag() ? 'Idag' : iso === plus(idag(), 1) ? 'Imorgon' : ''; }
  function text(iso) { var n = nara(iso), k = kort(iso); return n ? '<b>' + n + '</b> <span>' + k + '</span>' : '<b>' + k.charAt(0).toUpperCase() + k.slice(1) + '</b>'; }
  window.mptDatumText = text;
  window.mptDagPlus = plus;

  // ── Fältet: knapp med datumet i klartext och pilar för dagen före och efter ──
  var KALENDER = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><rect x="4" y="5.500" width="16" height="14.500" rx="3"/><path d="M4 10.500h16M8.500 3v4M15.500 3v4"/></svg>';
  function satt(input, iso) {
    input.value = iso;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function bygg(input, namn) {
    var ruta = document.createElement('div'), eget = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    ruta.className = 'dv-falt';
    ruta.innerHTML = '<button type="button" class="dv-oppna" aria-haspopup="dialog" aria-expanded="false">' + KALENDER + '<span class="dv-text"></span></button>' +
      '<button type="button" class="dv-steg" data-n="-1" aria-label="Dagen före">‹</button><button type="button" class="dv-steg" data-n="1" aria-label="Dagen efter">›</button>';
    var knapp = ruta.firstChild, steg = ruta.querySelectorAll('.dv-steg');
    function rita() {
      var v = eget.get.call(input);
      knapp.querySelector('.dv-text').innerHTML = v ? text(v) : 'Välj datum';
      knapp.setAttribute('aria-label', namn + ': ' + (v ? (nara(v) + ' ' + kort(v)).trim() : 'välj datum'));
      steg[0].disabled = !v || v <= tidigast(input);
    }
    // Appen sätter datumet på flera ställen (länkar, demoresan, returen). Texten följer alltid med.
    Object.defineProperty(input, 'value', { configurable: true, get: function () { return eget.get.call(input); }, set: function (v) { eget.set.call(input, v); rita(); } });
    input.classList.add('dv-dold'); input.tabIndex = -1; input.setAttribute('aria-hidden', 'true');
    input.insertAdjacentElement('afterend', ruta);
    input.dvRita = rita; input.dvKnapp = knapp;
    knapp.onclick = function () { if (oppen === input) stang(); else oppna(input); };
    steg.forEach(function (s) { s.onclick = function () { satt(input, plus(input.value, +s.dataset.n)); if (oppen) oppna(input); }; });
    rita();
  }
  function tidigast(input) { return input === retur() ? avresa().value || idag() : input.min && input.min > idag() ? input.min : idag(); }
  function avresa() { return $('dep-date'); }
  function retur() { return $('ret-date'); }
  function arTur() { return $('trip-type').value === 'tur'; }

  // ── Kalendern ──
  var ruta = document.createElement('div'), oppen = null, visad = null;            // visad = den första i månaden som syns
  ruta.className = 'dv-kal'; ruta.setAttribute('role', 'dialog'); ruta.setAttribute('aria-label', 'Välj datum');

  function oppna(input) {
    if (oppen && oppen !== input) oppen.dvKnapp.setAttribute('aria-expanded', 'false');
    oppen = input;
    visad = (input.value || idag()).slice(0, 8) + '01';
    (input.closest('.date-row') || input.parentNode).appendChild(ruta);
    input.dvKnapp.setAttribute('aria-expanded', 'true');
    rita();
    ruta.classList.add('oppen');
    ruta.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function stang(fokus) {
    if (!oppen) return;
    ruta.classList.remove('oppen');
    oppen.dvKnapp.setAttribute('aria-expanded', 'false');
    if (fokus) oppen.dvKnapp.focus();
    oppen = null;
  }
  function rita(fokus) {
    var forsta = datum(visad), min = tidigast(oppen), iFormen = oppen === avresa() || oppen === retur(), par = iFormen && arTur();
    if (par) min = idag();                                                          // ett datum före avresan blir ny avresa
    var a = par ? avresa().value : oppen.value, r = par ? retur().value : '', tomma = (forsta.getDay() + 6) % 7;
    var dagar = new Date(forsta.getFullYear(), forsta.getMonth() + 1, 0).getDate(), celler = '';
    for (var i = 0; i < tomma; i++) celler += '<span></span>';
    for (var n = 1; n <= dagar; n++) {
      var iso = visad.slice(0, 8) + ('0' + n).slice(-2), vald = iso === a || iso === r;
      celler += '<button type="button" data-d="' + iso + '" class="' + (vald ? 'vald ' : '') + (r && a < r && iso >= a && iso <= r ? 'mellan ' : '') + (iso === a ? 'forst ' : '') + (iso === r ? 'sist ' : '') + (iso === idag() ? 'idag' : '') + '"' +
        (iso < min ? ' disabled' : '') + (vald ? ' aria-pressed="true"' : '') + ' aria-label="' + kort(iso) + '"><i>' + n + '</i></button>';
    }
    var lordag = idag(); while (datum(lordag).getDay() !== 6) lordag = plus(lordag, 1);
    var snabb = [['Idag', idag()], ['Imorgon', plus(idag(), 1)], ['På lördag', lordag]].filter(function (s, i, alla) { return s[1] >= min && alla.findIndex(function (q) { return q[1] === s[1]; }) === i; });
    ruta.innerHTML =
      (par ? '<p class="dv-steg-text">' + (oppen === avresa() ? 'Välj dagen du åker' : 'Välj dagen du åker hem') + '</p>' : '') +
      '<div class="dv-huvud"><button type="button" data-m="-1" aria-label="Förra månaden"' + (visad <= idag() ? ' disabled' : '') + '>‹</button><b aria-live="polite">' + MANAD[forsta.getMonth()] + ' ' + forsta.getFullYear() + '</b><button type="button" data-m="1" aria-label="Nästa månad">›</button></div>' +
      '<div class="dv-dagar" aria-hidden="true">' + ['må', 'ti', 'on', 'to', 'fr', 'lö', 'sö'].map(function (d) { return '<span>' + d + '</span>'; }).join('') + '</div>' +
      '<div class="dv-rutor">' + celler + '</div>' +
      '<div class="dv-snabb">' + snabb.map(function (s) { return '<button type="button" data-d="' + s[1] + '">' + s[0] + '</button>'; }).join('') + '</div>';
    if (fokus) { var f = ruta.querySelector('.dv-rutor [data-d="' + fokus + '"]'); if (f) f.focus(); }
  }
  function bytManad(n) { var d = datum(visad); d.setMonth(d.getMonth() + n); visad = isoAv(d); }
  function valj(iso) {
    if (oppen === avresa() && arTur()) { satt(avresa(), iso); oppna(retur()); return; }          // vidare till hemresan
    if (oppen === retur() && arTur() && iso < avresa().value) { satt(avresa(), iso); oppna(retur()); return; }
    var input = oppen;
    stang(true);
    satt(input, iso);
  }

  ruta.addEventListener('click', function (e) {
    e.stopPropagation();                                                            // rutan ritas om, så ett klick i den får inte räknas som utanför
    var b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.dataset.m) { bytManad(+b.dataset.m); rita(); ruta.querySelector('[data-m="' + b.dataset.m + '"]').focus(); }
    if (b.dataset.d) valj(b.dataset.d);
  });
  ruta.addEventListener('keydown', function (e) {
    var steg = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key], nu = document.activeElement;
    if (!steg || !nu.dataset.d || !nu.closest('.dv-rutor')) return;
    e.preventDefault();
    var iso = plus(nu.dataset.d, steg);
    if (iso < idag()) return;
    visad = iso.slice(0, 8) + '01';
    rita(iso);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') stang(true); });
  document.addEventListener('click', function (e) { if (oppen && !e.target.closest('.dv-falt')) stang(); });

  function init() {
    var stil = document.createElement('style');
    stil.textContent =
      'input.dv-dold{position:absolute!important;width:1px!important;height:1px!important;opacity:0!important;pointer-events:none;padding:0!important;margin:0!important;border:0!important;}' +
      '.date-row,.date-field,.return-date-section{position:relative;}' +
      '.dv-falt{display:flex;height:48px;border:1.5px solid rgba(125,211,252,.18);border-radius:10px;background:rgba(255,255,255,.07);box-shadow:inset 0 3px 7px rgba(2,10,30,.34),inset 0 -1px 0 rgba(255,255,255,.1);overflow:hidden;}' +
      '.dv-falt:focus-within,.dv-falt:has([aria-expanded="true"]){border-color:#60a5fa;background:rgba(59,130,246,.16);}' +
      '.dv-falt button{border:0;background:none;color:#fff;cursor:pointer;font-family:inherit;}.dv-falt button:focus-visible{outline:2px solid #fde047;outline-offset:-3px;border-radius:9px;}' +
      '.dv-oppna{flex:1;min-width:0;display:flex;align-items:center;gap:10px;padding:0 6px 0 14px;font-size:1rem;text-align:left;white-space:nowrap;}.dv-oppna svg{flex:none;width:19px;height:19px;color:#7cc4ff;}' +
      '.dv-text{overflow:hidden;text-overflow:ellipsis;}.dv-text b{font-weight:700;}.dv-text span{margin-left:3px;color:rgba(219,234,254,.78);}' +
      '.dv-steg{flex:none;width:44px;border-left:1px solid rgba(147,197,253,.2)!important;font-size:1.5rem;line-height:1;padding:0 0 4px;}.dv-steg:hover:not(:disabled){background:rgba(96,165,250,.25);}.dv-steg:disabled{opacity:.3;cursor:default;}' +
      '.date-row:has(#return-wrap.show) .dv-steg{display:none;}' +                    // två fält i bredd: datumen behöver platsen
      '.dv-kal{display:none;position:absolute;top:calc(100% - 4px);right:0;z-index:300;width:100%;min-width:300px;max-width:400px;box-sizing:border-box;padding:14px;border:1px solid rgba(147,197,253,.4);border-radius:18px;background:linear-gradient(165deg,#1d4587,#112a5c);color:#fff;box-shadow:0 6px 0 #081530,0 26px 50px rgba(2,8,23,.6),inset 0 1px 0 rgba(255,255,255,.2);}' +
      '.dv-kal.oppen{display:block;animation:dvIn .18s cubic-bezier(.2,.8,.3,1);}@keyframes dvIn{from{opacity:0;transform:translateY(-8px) scale(.98);}}' +
      '.return-date-section .dv-kal{left:0;right:auto;top:calc(100% + 6px);}.return-date-section .dv-falt{margin-bottom:12px;}' +
      '.dv-kal button{border:0;background:none;color:inherit;font-family:inherit;cursor:pointer;}.dv-kal button:focus-visible{outline:2px solid #fde047;outline-offset:-2px;}' +
      '.dv-steg-text{margin:0 0 8px;font-size:.88rem;font-weight:700;color:#bfdbfe;text-align:center;}' +
      '.dv-huvud{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;}.dv-huvud b{font-size:1.05rem;}.dv-huvud b::first-letter{text-transform:uppercase;}.dv-huvud b{display:block;}' +
      '.dv-huvud button{width:44px;height:40px;border-radius:11px;font-size:1.5rem;line-height:1;padding:0 0 4px;background:rgba(255,255,255,.12);}.dv-huvud button:hover:not(:disabled){background:rgba(255,255,255,.22);}.dv-huvud button:disabled{opacity:.3;cursor:default;}' +
      '.dv-dagar,.dv-rutor{display:grid;grid-template-columns:repeat(7,1fr);text-align:center;}.dv-dagar{font-size:.76rem;font-weight:700;color:#a9c8f5;padding:4px 0;}' +
      '.dv-rutor{row-gap:3px;}.dv-rutor button{height:42px;padding:0;font-size:.98rem;font-weight:600;}.dv-rutor i{display:flex;align-items:center;justify-content:center;width:40px;max-width:100%;height:40px;margin:0 auto;border-radius:12px;font-style:normal;box-sizing:border-box;}' +
      '.dv-rutor button:hover:not(:disabled) i{background:rgba(255,255,255,.18);}.dv-rutor button:disabled{color:rgba(219,234,254,.34);cursor:default;}.dv-rutor .idag i{border:1.5px solid #7cc4ff;}' +
      '.dv-rutor .mellan{background:rgba(96,165,250,.28);}.dv-rutor .mellan.forst{background:linear-gradient(90deg,transparent 50%,rgba(96,165,250,.28) 50%);}.dv-rutor .mellan.sist{background:linear-gradient(90deg,rgba(96,165,250,.28) 50%,transparent 50%);}' +
      '.dv-rutor .vald i,.dv-rutor .vald:hover i{background:linear-gradient(180deg,#5aa0ff,#2563eb)!important;box-shadow:0 3px 0 #12337d,inset 0 1px 0 rgba(255,255,255,.35);border:0;}' +
      '.dv-snabb{display:flex;gap:8px;margin-top:12px;}.dv-snabb button{flex:1;min-height:40px;border-radius:11px;font-size:.88rem;font-weight:700;background:rgba(255,255,255,.13);}.dv-snabb button:hover{background:rgba(255,255,255,.24);}' +
      '@media(max-width:540px){.dv-kal{left:0;right:0;max-width:none;}}' +
      '@media(prefers-reduced-motion:reduce){.dv-kal.oppen{animation:none;}}';
    document.head.appendChild(stil);
    [['dep-date', 'Avresedatum'], ['ret-date', 'Returdatum'], ['return-modal-date', 'Datum för återresan']].forEach(function (f) { if ($(f[0])) bygg($(f[0]), f[1]); });
    avresa().addEventListener('change', function () { retur().dvRita(); });
    ['btn-enkel', 'btn-tur'].forEach(function (id) { $(id).addEventListener('click', function () { stang(); }); });
    $('return-modal-date').addEventListener('change', function () { window.searchReturnTrip(); });      // dagen vald: visa avgångarna direkt
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
