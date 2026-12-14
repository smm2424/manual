/* Manualul TEG - interfața Fișei de evaluare (v0.1, 14.12.2026). Folosește FisaMotor.
   FisaUI.porneste({tabs, intrari, rezultat}, cazuri, {onSalveaza(caz) -> Promise, curs}) */
(function (root) {
  'use strict';
  var M = root.FisaMotor;
  var fmt = new Intl.NumberFormat('ro-RO', { maximumFractionDigits: 0 });
  var fmt2 = new Intl.NumberFormat('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  var pct = new Intl.NumberFormat('ro-RO', { style: 'percent', maximumFractionDigits: 1 });
  function azi() { var d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function el(t, a, h) { var e = document.createElement(t); if (a) for (var k in a) { if (k === 'class') e.className = a[k]; else e.setAttribute(k, a[k]); } if (h !== undefined) e.innerHTML = h; return e; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function nr(v) { if (v === null || v === undefined) return null; var s = String(v).trim(); if (!s) return null; s = s.replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'); var x = Number(s); return isFinite(x) ? x : null; }
  function lei(x) { return x === null || x === undefined ? '-' : (x === Infinity ? '∞' : fmt.format(Math.round(x)) + ' lei'); }
  function tx(iso) { if (!iso) return ''; var p = iso.split('-'), z = new Date(+p[0], +p[1] - 1, +p[2]); var n = Math.round((z - azi()) / 864e5); return n >= 0 ? 'azi = T-' + n : 'a trecut'; }
  function dataRo(iso) { if (!iso) return 'data de stabilit'; var p = iso.split('-'); var z = new Date(+p[0], +p[1] - 1, +p[2]); var zile = ['duminică', 'luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă']; return zile[z.getDay()] + ' ' + p[2] + '.' + p[1] + '.' + p[0]; }
  function sablonCosturi() {
    return [
      { cat: 'Locație', desc: 'Chiria locației', lei: null, critic: true },
      { cat: 'Producție', desc: 'Scenă, sunet, lumini', lei: null, critic: true },
      { cat: 'Autorizații și siguranță', desc: 'Avize, pază, medical, pompieri', lei: null, critic: true },
      { cat: 'Marketing', desc: 'Ads, materiale, promovare', lei: null, critic: true },
      { cat: 'Echipă', desc: 'Personal, voluntari, staff tehnic', lei: null, critic: true },
      { cat: 'Energie și logistică', desc: 'Generatoare, transport, toalete, curățenie', lei: null, critic: true }
    ];
  }

  function porneste(z, cazuri, opt) {
    opt = opt || {};
    var CAZ = JSON.parse(JSON.stringify(cazuri || []));
    var cur = 0, stare = {};
    CAZ.forEach(function (c) { if (!c.curs && opt.curs) c.curs = opt.curs; });

    function tabs() {
      z.tabs.innerHTML = '';
      CAZ.forEach(function (c, i) {
        var b = el('button', { class: 'tab', role: 'tab', 'aria-selected': i === cur ? 'true' : 'false' }, esc(c.nume) + (stare[c.id] === 'modificat' ? ' •' : ''));
        b.onclick = function () { cur = i; randeaza(); }; z.tabs.appendChild(b);
      });
      var nou = el('button', { class: 'tab', role: 'tab', 'aria-selected': 'false' }, '+ Eveniment nou');
      nou.onclick = function () {
        CAZ.push({ id: 'eveniment-' + Date.now().toString(36), nume: 'Eveniment nou', tip: '', ziua0: null, locatie: '', capacitate: { valoare: null, sursa: '' }, curs: opt.curs || (CAZ[0] && CAZ[0].curs) || null, bilet: { net_lei: null }, costuri_fixe: sablonCosturi(), costuri_pe_participant: [], venituri_sigure: [], venituri_pe_participant: [{ desc: 'Bar: ce rămâne la organizator pe participant', lei: null }], artist: { tip: 'necunoscut' }, scenarii: {}, riscuri: [], sensibilitate_net: [50, 75, 100, 150, 200, 250, 300] });
        cur = CAZ.length - 1; stare[CAZ[cur].id] = 'modificat'; randeaza();
      };
      z.tabs.appendChild(nou);
    }
    function modificat() { stare[CAZ[cur].id] = 'modificat'; }

    function camp(lbl, val, src, onset, o) {
      o = o || {};
      var r = el('div', { class: 'row' });
      r.appendChild(el('div', { class: 'lbl' }, esc(lbl) + (val === null || val === undefined || val === '' ? ' <span class="chip c-lipsa">lipsă</span>' : '')));
      var w = el('div', { class: 'in' });
      var i = el('input', { 'aria-label': lbl, placeholder: 'lipsă' });
      if (o.text) { i.type = o.tip || 'text'; i.value = val || ''; } else { i.setAttribute('inputmode', 'decimal'); i.value = val === null || val === undefined ? '' : fmt2.format(val).replace(/,00$/, ''); }
      if (val === null || val === undefined || val === '') i.className = 'lipsa';
      i.addEventListener('change', function () { var v = o.text ? (i.value || null) : nr(i.value); onset(v); modificat(); randeaza(); });
      w.appendChild(i);
      if (o.mon) {
        var s = el('select', { class: 'mon', 'aria-label': 'Moneda' });
        ['lei', 'eur', 'usd'].forEach(function (m) { var op = el('option', { value: m }, m.toUpperCase()); if (m === o.mon) op.selected = true; s.appendChild(op); });
        s.onchange = function () { o.onmon(s.value); modificat(); randeaza(); }; w.appendChild(s);
      }
      r.appendChild(w);
      if (src) r.appendChild(el('div', { class: 'src' }, esc(src)));
      return r;
    }
    function linieSuma(l) {
      var mon = typeof l.eur === 'number' ? 'eur' : (typeof l.usd === 'number' ? 'usd' : 'lei');
      var v = l[mon] === undefined ? null : l[mon];
      return camp((l.cat ? l.cat + ': ' : '') + l.desc, v, l.sursa, function (x) { delete l.lei; delete l.eur; delete l.usd; l[mon] = x; },
        { mon: mon, onmon: function (m) { var x = l[mon]; delete l.lei; delete l.eur; delete l.usd; l[m] = x === undefined ? null : x; } });
    }

    function intrari() {
      var c = CAZ[cur]; z.intrari.innerHTML = '';
      var k = el('div', { class: 'card' });
      k.appendChild(el('h2', null, esc(c.nume)));
      k.appendChild(el('p', { class: 'muted', style: 'margin:0 0 8px' }, esc(c.tip || 'Tipul: de stabilit') + ' · ' + dataRo(c.ziua0) + (c.ultima_zi && c.ultima_zi !== c.ziua0 ? ' - ' + dataRo(c.ultima_zi) : '') + (c.ziua0 ? ' · ' + tx(c.ziua0) : '')));
      if (c.ziua0_sursa) k.appendChild(el('p', { class: 'note', style: 'margin:0 0 8px' }, esc(c.ziua0_sursa)));
      k.appendChild(camp('Numele', c.nume, '', function (v) { c.nume = v || 'Eveniment'; }, { text: true }));
      k.appendChild(camp('Prima zi', c.ziua0, '', function (v) { c.ziua0 = v; }, { text: true, tip: 'date' }));
      k.appendChild(camp('Locația', c.locatie, '', function (v) { c.locatie = v; }, { text: true }));
      k.appendChild(camp('Capacitatea (persoane)', c.capacitate.valoare, (c.capacitate.sursa || '') + (c.capacitate.nota ? ' · ' + c.capacitate.nota : ''), function (v) { c.capacitate.valoare = v; }));
      z.intrari.appendChild(k);
      var b = el('div', { class: 'card' }); b.appendChild(el('h2', null, 'Biletul'));
      b.appendChild(camp('NET organizator pe bilet (lei)', c.bilet.net_lei, 'Prețul de pe iaBilet și ce plătește clientul se calculează din NET.', function (v) { c.bilet.net_lei = v; delete c.bilet.pret_lei; }));
      z.intrari.appendChild(b);
      var a = el('div', { class: 'card' }); a.appendChild(el('h2', null, 'Artistul'));
      var r = el('div', { class: 'row' }); r.appendChild(el('div', { class: 'lbl' }, 'Înțelegerea'));
      var s = el('select', { 'aria-label': 'Tipul înțelegerii' });
      [['necunoscut', 'de stabilit'], ['fix', 'fee fix'], ['profit_share', 'profit share']].forEach(function (o) { var op = el('option', { value: o[0] }, o[1]); if (c.artist.tip === o[0]) op.selected = true; s.appendChild(op); });
      s.onchange = function () { c.artist = { tip: s.value, sursa: c.artist.sursa }; if (s.value === 'profit_share') c.artist.procent_artist = null; if (s.value === 'fix') c.artist.lei = null; modificat(); randeaza(); };
      r.appendChild(s); if (c.artist.sursa) r.appendChild(el('div', { class: 'src' }, esc(c.artist.sursa))); a.appendChild(r);
      if (c.artist.tip === 'fix') { c.artist.desc = 'Fee-ul artistului'; a.appendChild(linieSuma(c.artist)); }
      if (c.artist.tip === 'profit_share') a.appendChild(camp('Partea artistului din profit (%)', c.artist.procent_artist === null || c.artist.procent_artist === undefined ? null : c.artist.procent_artist * 100, 'Pierderea rămâne la noi dacă contractul nu spune altfel.', function (v) { c.artist.procent_artist = v === null ? null : v / 100; }));
      z.intrari.appendChild(a);
      var f = el('div', { class: 'card' }); f.appendChild(el('h2', null, 'Costuri fixe')); c.costuri_fixe.forEach(function (l) { f.appendChild(linieSuma(l)); }); z.intrari.appendChild(f);
      var p = el('div', { class: 'card' }); p.appendChild(el('h2', null, 'Pe participant și venituri sigure'));
      (c.costuri_pe_participant || []).forEach(function (l) { l.cat = l.cat || 'Cost'; p.appendChild(linieSuma(l)); });
      (c.venituri_pe_participant || []).forEach(function (l) { l.cat = l.cat || 'Venit'; p.appendChild(linieSuma(l)); });
      (c.venituri_sigure || []).forEach(function (l) { l.cat = l.cat || 'Sigur'; p.appendChild(linieSuma(l)); });
      z.intrari.appendChild(p);
      var sc = el('div', { class: 'card' }); sc.appendChild(el('h2', null, 'Scenarii (participanți plătitori)')); c.scenarii = c.scenarii || {};
      ['pesimist', 'realist', 'optimist'].forEach(function (n) { var v = c.scenarii[n] && typeof c.scenarii[n].participanti === 'number' ? c.scenarii[n].participanti : null; sc.appendChild(camp(n[0].toUpperCase() + n.slice(1), v, '', function (x) { if (x === null) delete c.scenarii[n]; else c.scenarii[n] = { participanti: x }; })); });
      z.intrari.appendChild(sc);
    }

    function rezultat() {
      var c = CAZ[cur], r = M.evalueaza(c); z.rezultat.innerHTML = '';
      var cls = { INCOMPLET: 'v-INCOMPLET', NU: 'v-NU', DA: 'v-DA', 'DA CU CONDIȚII': 'v-COND' }[r.verdict.cod];
      z.rezultat.appendChild(el('div', { class: 'verdict ' + cls }, '<div class="cod">' + esc(r.verdict.cod) + '</div><p>' + esc(r.verdict.motiv) + '</p>'));
      if (opt.onSalveaza) {
        var bar = el('div', { class: 'salv' });
        var bs = el('button', { class: 'btn btn-act' }, 'Salvează fișa');
        var st = el('span', { class: 'muted', role: 'status' }, stare[c.id] === 'modificat' ? 'Modificări nesalvate' : (stare[c.id] ? 'Salvat ' + esc(stare[c.id]) : 'Salvată'));
        bs.onclick = function () { bs.disabled = true; st.textContent = 'Se salvează…'; opt.onSalveaza(c).then(function (ora) { stare[c.id] = ora || 'acum'; tabs(); st.textContent = 'Salvat ' + (ora || 'acum'); bs.disabled = false; }, function (e) { st.textContent = 'Nu s-a salvat: ' + (e && e.message ? e.message : e); bs.disabled = false; }); };
        bar.appendChild(bs); bar.appendChild(st); z.rezultat.appendChild(bar);
      }
      var k = el('div', { class: 'kpis' });
      var pragTxt = r.prag === null ? '-' : (r.prag === Infinity ? '∞' : fmt.format(r.prag));
      var pragEt = 'pragul de rentabilitate, în participanți';
      if (r.prag !== null && !r.costuri_complete) { if (r.prag === 0) pragTxt = '-'; else { pragTxt = '≥ ' + pragTxt; } pragEt = 'pragul minim: doar costurile cunoscute, lipsesc altele'; }
      k.appendChild(el('div', { class: 'kpi' }, '<b>' + pragTxt + '</b><span>' + pragEt + (r.prag_procent !== null && r.prag ? ' (' + pct.format(r.prag_procent) + ' din capacitate)' : '') + '</span>'));
      k.appendChild(el('div', { class: 'kpi' }, '<b>' + lei(r.cost_fix_cunoscut) + '</b><span>costuri fixe cunoscute azi</span>'));
      k.appendChild(el('div', { class: 'kpi' }, '<b>' + (r.marja_participant === null ? '-' : fmt2.format(r.marja_participant) + ' lei') + '</b><span>marja pe participant</span>'));
      k.appendChild(el('div', { class: 'kpi' }, '<b>' + (r.la_10000_lei === null ? '-' : '+' + fmt.format(r.la_10000_lei)) + '</b><span>participanți în plus la fiecare 10.000 lei de cost</span>'));
      z.rezultat.appendChild(k);
      var s = el('div', { class: 'card' }); s.appendChild(el('h2', null, 'Scenarii'));
      if (!r.scenarii.some(function (x) { return x.participanti !== null; })) s.appendChild(el('p', { class: 'muted', style: 'margin:0' }, 'Completează participanții pe scenarii.'));
      else {
        var t = '<table><thead><tr><th>Scenariu</th><th class="n">Participanți</th><th class="n">Rezultat</th><th class="n">Artistul</th><th class="n">TEG</th></tr></thead><tbody>';
        r.scenarii.forEach(function (x) { if (x.participanti === null) return; t += '<tr><td>' + x.nume + '</td><td class="n">' + fmt.format(x.participanti) + '</td><td class="n ' + (x.rezultat < 0 ? 'neg' : 'pos') + '">' + lei(x.rezultat) + '</td><td class="n">' + lei(x.artist) + '</td><td class="n ' + (x.teg < 0 ? 'neg' : 'pos') + '">' + lei(x.teg) + '</td></tr>'; });
        s.appendChild(el('div', { class: 'tw' }, t + '</tbody></table>'));
      }
      z.rezultat.appendChild(s);
      var l = el('div', { class: 'card' }); l.appendChild(el('h2', null, 'Ce lipsește (' + r.lipsuri.length + ')')); var u = el('ul', { class: 'lst' });
      r.lipsuri.slice().sort(function (a, b) { return b.critic - a.critic; }).forEach(function (x) { u.appendChild(el('li', null, '<span class="chip ' + (x.critic ? 'c-crit' : 'c-lipsa') + '">' + (x.critic ? 'critic' : 'de completat') + '</span> ' + esc(x.ce) + ' <span class="muted">· ' + esc(x.unde) + '</span>')); });
      if (!r.lipsuri.length) u.appendChild(el('li', null, '<span class="chip c-ok">complet</span> Toate datele sunt completate.'));
      l.appendChild(u); z.rezultat.appendChild(l);
      if (r.sensibilitate.length && r.de_acoperit > 0) {
        var se = el('div', { class: 'card' }); se.appendChild(el('h2', null, 'Pragul la prețuri NET ipotetice'));
        var t2 = '<table><thead><tr><th class="n">NET</th><th class="n">Preț iaBilet</th><th class="n">Client</th><th class="n">Prag</th><th class="n">% cap.</th></tr></thead><tbody>';
        r.sensibilitate.forEach(function (x) { t2 += '<tr><td class="n">' + fmt.format(x.net) + '</td><td class="n">' + fmt2.format(x.pret) + '</td><td class="n">' + fmt2.format(x.client) + '</td><td class="n">' + (x.prag === Infinity ? '∞' : fmt.format(x.prag)) + '</td><td class="n">' + (x.procent === null ? '-' : pct.format(x.procent)) + '</td></tr>'; });
        se.appendChild(el('div', { class: 'tw' }, t2 + '</tbody></table>'));
        se.appendChild(el('p', { class: 'note' }, 'Client = ce plătește cumpărătorul, cu comisionul de 6,05%. % cap. = pragul din capacitate. Doar pe costurile cunoscute azi (' + lei(r.cost_fix_cunoscut) + '), fără cele lipsă: pragul real e mai mare. Prețurile sunt ipotetice, nu propuneri.'));
        z.rezultat.appendChild(se);
      }
      if (c.repere_fee && c.capacitate && c.capacitate.valoare && c.curs) {
        var rp = el('div', { class: 'card' }); rp.appendChild(el('h2', null, 'Doar fee-ul, la toate locurile vândute'));
        var t3 = '<table><thead><tr><th>Artist</th><th class="n">Fee (lei)</th><th class="n">NET/loc</th><th class="n">Preț</th></tr></thead><tbody>';
        c.repere_fee.forEach(function (f) { [['USD', c.curs.usd], ['EUR', c.curs.valoare]].forEach(function (m) { if (!m[1]) return; var L = f.fee * m[1], n = L / c.capacitate.valoare; t3 += '<tr><td>' + esc(f.artist) + ' · ' + m[0] + '</td><td class="n">' + fmt.format(Math.round(L)) + '</td><td class="n">' + fmt2.format(n) + '</td><td class="n">' + fmt2.format(M.pretDinNet(n)) + '</td></tr>'; }); });
        rp.appendChild(el('div', { class: 'tw' }, t3 + '</tbody></table>'));
        rp.appendChild(el('p', { class: 'note' }, 'NET/loc = fee-ul în lei împărțit la locuri; Preț = prețul pe iaBilet care dă acest NET. Moneda fee-ului nu a fost spusă: ambele variante. ' + fmt.format(c.capacitate.valoare) + ' de locuri; fără niciun alt cost. ' + esc(c.repere_fee[0].sursa)));
        z.rezultat.appendChild(rp);
      }
      if (c.riscuri && c.riscuri.length) {
        var ri = el('div', { class: 'card' }); ri.appendChild(el('h2', null, 'Riscuri')); var ul = el('ul', { class: 'lst' });
        c.riscuri.forEach(function (x) { ul.appendChild(el('li', null, esc(x.desc) + ' <span class="muted">· probabilitate ' + esc(x.prob) + ', impact ' + esc(x.impact) + '</span>')); });
        ri.appendChild(ul); z.rezultat.appendChild(ri);
      }
    }
    function randeaza() { tabs(); intrari(); rezultat(); }
    randeaza();
    return { cazuri: function () { return CAZ; } };
  }
  root.FisaUI = { porneste: porneste };
}(typeof self !== 'undefined' ? self : this));
