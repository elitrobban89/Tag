// Reseförloppet: varje tåg i resan med alla stationer och tider, och hur länge man byter. Samma
// förlopp visas i avgångskortet (index.html) och i chatten (train-chat.js).
(function () {
  'use strict';
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function min(t) { var m = /^(\d\d):(\d\d)$/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : null; }
  function mellan(a, b) { a = min(a); b = min(b); return a === null || b === null ? null : (b - a + 1440) % 1440; }
  function tid(m) { return m === null ? '' : m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + m % 60 + ' min' : ''); }

  /** Tågen i en avgång: [{ tag, namn, bolag, fran, till, avg, ank, datum }]. */
  function ben(d, fran, till, datum, framme) {
    var tag = [d.trainId].concat(d.secondTrainId ? String(d.secondTrainId).split('+') : []);
    var byten = (d.transferDetails || []).map(function (t) { var m = /^(.*) (\d\d:\d\d) → (\d\d:\d\d)$/.exec(t); return m && { namn: m[1], ank: m[2], avg: m[3] }; });
    if (byten.length !== tag.length - 1 || byten.indexOf(null) >= 0) return null;
    var dag = datum, forra = d.departureTime;
    return tag.map(function (t, i) {
      var avg = i ? byten[i - 1].avg : d.departureTime;
      if (i && min(avg) < min(forra) && window.mptDagPlus) dag = window.mptDagPlus(dag, 1);      // efter midnatt
      forra = avg;
      return { tag: t, namn: (d.legModels || [])[i] || (tag.length === 1 ? d.trainModel : '') || 'Tåg', bolag: (d.legOperators || [])[i] || (i ? '' : d.operatorName) || '',
        fran: i ? byten[i - 1].namn : fran, till: i < byten.length ? byten[i].namn : till, avg: avg, ank: i < byten.length ? byten[i].ank : framme, datum: dag };
    });
  }
  /** Minuterna mellan ankomst och nästa avgång, för byte nummer i. */
  function bytestid(b, i) { return tid(mellan(b[i].ank, b[i + 1].avg)); }
  function bytestext(b) {
    return b.slice(0, -1).map(function (x, i) { return 'Byte i <strong>' + esc(x.till) + '</strong> <mark>' + bytestid(b, i) + '</mark> <span>' + x.ank + ' → ' + b[i + 1].avg + '</span>'; });
  }

  var hamtat = {};
  /** Fyller i varje tågs stationer (ben.stopp). Svarar inte källan står start och mål kvar, med sina tider. */
  function hamta(b) {
    return Promise.all(b.map(function (x) {
      var url = '/api/train-stops?' + new URLSearchParams({ train: x.tag, date: x.datum, from: x.fran, to: x.till });
      hamtat[url] = hamtat[url] || fetch(url).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { delete hamtat[url]; return []; });
      return hamtat[url].then(function (st) {
        var ut = {}; for (var n in x) ut[n] = x[n];
        ut.stopp = st && st.length > 1 ? st : [{ namn: x.fran }, { namn: x.till }];
        return ut;
      });
    }));
  }

  /** alla = true: varje station syns direkt (chatten). Annars ligger stoppen på vägen bakom en rad man fäller ut. */
  function html(b, alla) {
    var farger = window.OP_FARGER || {};
    function rad(t, namn, stor, extra) { return '<div class="fl-s' + (stor ? ' stor' : '') + '"><time>' + esc(t || '–') + '</time><span>' + esc(namn) + (extra || '') + '</span></div>'; }
    return '<div class="fl">' + b.map(function (x, i) {
      var vag = x.stopp.slice(1, -1), stopp = vag.map(function (s) { return rad(s.avgang || s.ankomst, s.namn); }).join('');
      return (i ? '<div class="fl-byte"><span>Byt tåg i <b>' + esc(x.fran) + '</b></span><strong>' + bytestid(b, i - 1) + '</strong></div>' : '') +
        '<div class="fl-ben" style="--f:' + (farger[x.bolag] || '#3b82f6') + '">' +
        rad(x.avg, x.fran, true, '<em>' + esc(x.namn) + ' · tåg ' + esc(x.tag) + (mellan(x.avg, x.ank) ? ' · ' + tid(mellan(x.avg, x.ank)) : '') + '</em>') +
        (!vag.length ? '' : alla ? stopp : '<details><summary>' + vag.length + ' stopp på vägen</summary>' + stopp + '</details>') +
        rad(x.ank, x.till, true) + '</div>';
    }).join('') + '</div>';
  }
  /** Samma förlopp som text till AI:n. */
  function text(b) {
    return b.map(function (x, i) {
      return (i ? 'BYTE i ' + x.fran + ': ' + bytestid(b, i - 1) + ' (' + b[i - 1].ank + ' → ' + x.avg + ')\n' : '') + 'Tåg ' + x.tag + ' (' + x.namn + '): ' +
        x.stopp.map(function (s, k) { return s.namn + ' ' + (k === 0 ? x.avg : k === x.stopp.length - 1 ? x.ank : s.avgang || s.ankomst || '(tid saknas)'); }).join(', ');
    }).join('\n');
  }

  var stil = document.createElement('style');
  stil.textContent =
    '.fl{font-size:.9rem;color:#eaf2ff;}.fl-ben{position:relative;padding:2px 0;}.fl-ben::before{content:"";position:absolute;left:61px;top:15px;bottom:15px;width:5px;border-radius:3px;background:var(--f);}' +
    '.fl-s{position:relative;display:grid;grid-template-columns:48px 1fr;column-gap:32px;align-items:baseline;padding:3px 0;line-height:1.4;color:rgba(226,238,255,.84);}.fl-s time{text-align:right;font-variant-numeric:tabular-nums;}' +
    '.fl-s::after{content:"";position:absolute;left:60px;top:9px;width:7px;height:7px;border-radius:50%;background:#fff;box-shadow:0 0 0 2px var(--f);box-sizing:border-box;}' +
    '.fl-s.stor{font-weight:800;color:#fff;font-size:1rem;}.fl-s.stor::after{left:56px;top:6px;width:15px;height:15px;border:3px solid var(--f);box-shadow:0 2px 5px rgba(2,8,23,.5);}' +
    '.fl-s em{display:block;font-style:normal;font-weight:600;font-size:.82rem;color:rgba(191,219,254,.9);}' +
    '.fl details summary{padding:5px 0 5px 80px;cursor:pointer;font-size:.82rem;font-weight:700;color:#bfdbfe;list-style:none;}.fl details summary::-webkit-details-marker{display:none;}.fl details summary::after{content:" ▾";}.fl details[open] summary::after{content:" ▴";}.fl summary:focus-visible{outline:2px solid #fde047;border-radius:6px;}' +
    '.fl-byte{display:flex;align-items:center;flex-wrap:wrap;gap:2px 12px;margin:7px 0;padding:9px 13px;border-radius:11px;background:#fde68a;color:#3b2a04;font-size:.92rem;box-shadow:0 3px 0 #a8842a;}.fl-byte strong{font-size:1.08rem;white-space:nowrap;}' +
    '.fl-vantar{padding:8px 0;font-size:.86rem;color:#bfdbfe;}' +
    '.card-transfer{display:flex;flex-direction:column;gap:3px;margin-top:5px!important;font-size:.84rem!important;color:#fef3c7!important;}.card-transfer mark{padding:1px 8px;border-radius:7px;background:#fde68a;color:#3b2a04;font-weight:800;white-space:nowrap;}.card-transfer span{white-space:nowrap;font-variant-numeric:tabular-nums;}' +
    '.tc-forlopp{max-width:92%;box-sizing:border-box;margin-top:8px;padding:11px 12px 11px 4px;border-radius:13px;border:1px solid rgba(147,197,253,.3);background:rgba(8,22,56,.72);}.tc-forlopp .fl{font-size:.84rem;}.tc-forlopp .fl-s.stor{font-size:.92rem;}.tc-forlopp .fl-byte{margin-left:8px;}';
  document.head.appendChild(stil);

  window.mptForlopp = { ben: ben, hamta: hamta, html: html, text: text, bytestext: bytestext, bytestid: bytestid };
})();
