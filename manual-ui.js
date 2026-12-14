/* Manualul TEG - vederea Manualului (v0.2, 14.12.2026): carduri pe tip × fază, căutare, filtre, calendarul unei ediții, lista „De completat”.
   Datele vin de la server (o.manual = conținutul fișierelor din Date/manual). Un fișier poate fi: un card, o listă de carduri,
   { vizibil, faza, carduri: [...] } sau { meta: { editii, roluri, actualizat } }. Vizibilitatea pe rol o decide serverul (pe fișier). */
(function (root) {
  'use strict';
  var TIPURI = [
    ['festival-mare', 'Festival mare (CODRU)'], ['concert', 'Concert / solo-show'], ['festival-mic', 'Festival mic / de weekend'],
    ['sezon', "Sezon (Valentine's, 1 Mai, Revelion)"], ['corporate', 'Corporate / privat'], ['bani-publici', 'Bani publici (licitații, finanțări)'],
    ['plantari', 'Plantările CODRU']
  ];
  var FAZE = [['0', 'Decizie'], ['1', 'Planificare și buget'], ['2', 'Booking și contracte'], ['2b', 'Advancing'], ['3', 'Locație, autorizații, siguranță'],
    ['4', 'Producție'], ['5', 'Bar, cashless, vendori'], ['6', 'Marketing și vânzări'], ['6b', 'Sponsori și parteneri'], ['7', 'Echipă, voluntari, furnizori'],
    ['8', 'Ziua evenimentului'], ['9', 'Închidere']];
  var FELURI = [['pas', 'Pas'], ['regula', 'Regulă'], ['verificare', 'Verificare'], ['furnizor', 'Furnizor'], ['lectie', 'Lecție'], ['document', 'Document-tip'], ['intrebare', 'Întrebare']];
  var STARI = [['din surse', 'Din surse'], ['validat', 'Validat'], ['de completat', 'De completat']];
  var ZILE = ['dum', 'lun', 'mar', 'mie', 'joi', 'vin', 'sâm'];
  var LUNI = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function nume(lista, id) { for (var i = 0; i < lista.length; i++) if (lista[i][0] === String(id)) return lista[i][1]; return String(id == null ? '' : id); }
  function nr(n, unu, multe) { return n === 1 ? '1 ' + unu : n + ' ' + (n % 100 >= 20 || n % 100 === 0 && n > 0 ? 'de ' : '') + multe; }
  function ordineFaza(f) { for (var i = 0; i < FAZE.length; i++) if (FAZE[i][0] === String(f)) return i; return 99; }

  /* ---------- datele ---------- */
  function normalizeaza(brut) {
    var carduri = [], meta = { editii: [], roluri: [] };
    function adauga(c, implicit) {
      if (!c || typeof c !== 'object') return;
      if (Array.isArray(c)) { c.forEach(function (x) { adauga(x, implicit); }); return; }
      if (c.meta) { (c.meta.editii || []).forEach(function (e) { meta.editii.push(e); }); (c.meta.roluri || []).forEach(function (r) { meta.roluri.push(r); }); if (c.meta.actualizat) meta.actualizat = c.meta.actualizat; return; }
      if (Array.isArray(c.carduri)) { c.carduri.forEach(function (x) { adauga(x, { faza: c.faza, vizibil: c.vizibil }); }); return; }
      if (!c.titlu) return;
      var k = {}; for (var p in c) if (Object.prototype.hasOwnProperty.call(c, p)) k[p] = c[p];
      if (k.faza == null && implicit && implicit.faza != null) k.faza = implicit.faza;
      if (!k.vizibil && implicit && implicit.vizibil) k.vizibil = implicit.vizibil;
      k.faza = String(k.faza == null ? '' : k.faza);
      if (!k.tipuri) k.tipuri = 'toate';
      if (!k.stare) k.stare = 'din surse';
      carduri.push(k);
    }
    (brut || []).forEach(function (x) { adauga(x); });
    var vazute = {};
    carduri = carduri.filter(function (k) { if (!k.id) return true; if (vazute[k.id]) return false; vazute[k.id] = 1; return true; });
    carduri.sort(function (a, b) { return ordineFaza(a.faza) - ordineFaza(b.faza) || cheieTermen(a.termen) - cheieTermen(b.termen) || String(a.titlu).localeCompare(String(b.titlu), 'ro'); });
    return { carduri: carduri, meta: meta };
  }
  function seAplica(k, tip) { return !tip || k.tipuri === 'toate' || (Array.isArray(k.tipuri) && k.tipuri.indexOf(tip) >= 0); }

  /* ---------- termenele (T-x) ---------- */
  // termen: {t:-180} / {t:-210,t2:-180} (înainte de ziua 0) · {z:0} / {z:0,z2:2} (zilele evenimentului, 0 = prima) · {p:7} / {p:1,p2:7} (după ultima zi)
  function cheieTermen(t) {
    if (!t || typeof t !== 'object') return 100000;
    if (t.t != null) return Number(t.t2 != null ? t.t2 : t.t);
    if (t.z != null) return Number(t.z2 != null ? t.z2 : t.z) * 0.01;
    if (t.p != null) return 1000 + Number(t.p2 != null ? t.p2 : t.p);
    return 100000;
  }
  function eticheta1(tip, n) { if (tip === 't') return n === 0 ? 'ziua 0' : 'T' + n; if (tip === 'z') return 'ziua ' + (n + 1) + ' de eveniment'; return 'T+' + n; }
  function eticheta(t) {
    if (!t || typeof t !== 'object') return t ? String(t) : '';
    var tip = t.t != null ? 't' : t.z != null ? 'z' : t.p != null ? 'p' : null;
    if (!tip) return t.text || '';
    var a = Number(t[tip]), b = t[tip + '2'];
    if (tip === 'z' && b != null) return 'zilele ' + (a + 1) + '-' + (Number(b) + 1) + ' de eveniment';
    var s = eticheta1(tip, a);
    if (b != null) s += ' … ' + eticheta1(tip, Number(b));
    return s;
  }
  function zi(iso) { var p = String(iso).split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  function plus(ms, n) { return ms + n * 86400000; }
  function fmt(ms) { var d = new Date(ms); return ZILE[d.getUTCDay()] + ' ' + ('0' + d.getUTCDate()).slice(-2) + '.' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '.' + d.getUTCFullYear(); }
  // datele unui termen într-o ediție: [de, pana] în ms (UTC) sau null
  function dateTermen(t, ed) {
    if (!t || typeof t !== 'object' || !ed || !ed.ziua0) return null;
    var z0 = zi(ed.ziua0), zu = zi(ed.ultima || ed.ziua0);
    function d(tip, n) { return tip === 't' ? plus(z0, n) : tip === 'z' ? plus(z0, n) : plus(zu, n); }
    var tip = t.t != null ? 't' : t.z != null ? 'z' : t.p != null ? 'p' : null;
    if (!tip) return null;
    var a = d(tip, Number(t[tip])), b = t[tip + '2'] != null ? d(tip, Number(t[tip + '2'])) : a;
    return [Math.min(a, b), Math.max(a, b)];
  }
  function textDate(r) { if (!r) return ''; return r[0] === r[1] ? fmt(r[0]) : fmt(r[0]) + ' - ' + fmt(r[1]); }
  function tAzi(ed, azi) { if (!ed || !ed.ziua0) return null; return Math.round((azi - zi(ed.ziua0)) / 86400000); }

  /* ---------- afișarea ---------- */
  function text(s) {
    if (s == null || s === '') return '';
    var linii = String(s).split(/\n/), h = '', inLista = false;
    linii.forEach(function (l) {
      var m = /^\s*[-•]\s+(.*)$/.exec(l);
      if (m) { if (!inLista) { h += '<ul class="pl">'; inLista = true; } h += '<li>' + esc(m[1]) + '</li>'; return; }
      if (inLista) { h += '</ul>'; inLista = false; }
      if (l.trim()) h += '<p>' + esc(l) + '</p>';
    });
    if (inLista) h += '</ul>';
    return h;
  }
  function lista(arr, ordonata) { if (!arr || !arr.length) return ''; var t = ordonata ? 'ol' : 'ul'; return '<' + t + ' class="pl">' + arr.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</' + t + '>'; }
  function chipFel(f) { return '<span class="chip f-' + esc(f) + '">' + esc(nume(FELURI, f)) + '</span>'; }
  function chipStare(s) { var c = s === 'validat' ? 'c-ok' : s === 'de completat' ? 'c-lipsa' : 'c-src'; return '<span class="chip ' + c + '">' + esc(nume(STARI, s)) + '</span>'; }

  function htmlCard(k, ed, deschis) {
    var r = dateTermen(k.termen, ed), et = eticheta(k.termen);
    var h = '<details class="kc"' + (deschis ? ' open' : '') + ' id="k-' + esc(k.id || '') + '"><summary><span class="kc-t">' + esc(k.titlu) + '</span><span class="kc-m">' + chipFel(k.fel) +
      (et ? ' <span class="chip c-t" title="' + esc(textDate(r)) + '">' + esc(et) + '</span>' : '') + (k.stare && k.stare !== 'din surse' ? ' ' + chipStare(k.stare) : '') + (k.vizibil === 'admin' ? ' <span class="chip c-adm">Asociați</span>' : '') + '</span></summary><div class="kc-b">';
    if (k.intrebare) h += '<div class="kc-q"><b>De completat' + (k.pentru ? ' (' + esc(k.pentru) + ')' : '') + ':</b> ' + esc(k.intrebare) + '</div>';
    h += text(k.ce);
    if (k.pasi && k.pasi.length) h += '<h4>Pașii</h4>' + lista(k.pasi, true);
    if (k.lista && k.lista.length) h += '<h4>' + (k.fel === 'verificare' ? 'De verificat' : 'Lista') + '</h4>' + lista(k.lista);
    if (k.de_ce) h += '<h4>De ce</h4>' + text(k.de_ce);
    if (k.furnizor) {
      var f = k.furnizor; h += '<h4>Furnizorul</h4><p><b>' + esc(f.firma || '') + '</b>' + (f.livreaza ? ' · ' + esc(f.livreaza) : '') + (f.editii ? ' · edițiile: ' + esc(f.editii) : '') + '</p>' + (f.invatat ? text(f.invatat) : '');
    }
    if (k.cost) h += '<h4>Reperul de cost</h4>' + text(k.cost);
    if (k.dovada) h += '<h4>Cum se verifică</h4>' + text(k.dovada);
    if (k.document) h += '<h4>Documentul</h4><p>' + (k.document.link ? '<a href="' + esc(k.document.link) + '" target="_blank" rel="noopener">' + esc(k.document.nume || k.document.link) + '</a>' : esc(k.document.nume || '')) + '</p>';
    var meta = [];
    meta.push('<span>Faza ' + esc(k.faza) + ' · ' + esc(nume(FAZE, k.faza)) + '</span>');
    if (k.rol) meta.push('<span>Răspunde: ' + esc(k.rol) + '</span>');
    if (et) meta.push('<span>Termen: ' + esc(et) + (r ? ' (' + esc(ed.nume) + ': ' + esc(textDate(r)) + ')' : '') + '</span>');
    if (k.obligatoriu === true) meta.push('<span>obligatoriu</span>'); else if (k.obligatoriu === false) meta.push('<span>recomandat</span>');
    meta.push('<span>Tipuri: ' + (k.tipuri === 'toate' ? 'toate' : esc((k.tipuri || []).map(function (t) { return nume(TIPURI, t); }).join(', '))) + '</span>');
    if (k.validat) meta.push('<span>Validat: ' + esc(k.validat) + '</span>');
    h += '<div class="kc-meta">' + meta.join('') + '</div>';
    if (k.sursa && k.sursa.length) h += '<div class="kc-src"><b>Sursa:</b> ' + (Array.isArray(k.sursa) ? k.sursa : [k.sursa]).map(esc).join(' · ') + '</div>';
    return h + '</div></details>';
  }

  function porneste(el, brut, opt) {
    opt = opt || {};
    var D = normalizeaza(brut), azi = opt.azi != null ? opt.azi : (function () { var d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); })();
    var ed = D.meta.editii[0] || null;
    var st = { q: '', tip: 'festival-mare', faza: '', fel: '', stare: '', rol: '' };
    var roluri = []; D.carduri.forEach(function (k) { if (k.rol && roluri.indexOf(k.rol) < 0) roluri.push(k.rol); }); roluri.sort(function (a, b) { return a.localeCompare(b, 'ro'); });

    function filtrate() {
      var q = st.q.trim().toLowerCase();
      return D.carduri.filter(function (k) {
        if (!seAplica(k, st.tip)) return false;
        if (st.faza && k.faza !== st.faza) return false;
        if (st.fel && k.fel !== st.fel) return false;
        if (st.stare && k.stare !== st.stare) return false;
        if (st.rol && k.rol !== st.rol) return false;
        if (q) { var s = [k.titlu, k.ce, k.rol, k.intrebare, (k.pasi || []).join(' '), (k.lista || []).join(' '), k.furnizor && k.furnizor.firma, k.de_ce].join(' ').toLowerCase(); if (s.indexOf(q) < 0) return false; }
        return true;
      });
    }
    function sel(id, lbl, optiuni, val) {
      return '<label class="fl"><span>' + esc(lbl) + '</span><select id="' + id + '"><option value="">Toate</option>' + optiuni.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === val ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></label>';
    }
    function grila() {
      var h = '<div class="tw"><table class="mx"><thead><tr><th>Tipul</th>';
      FAZE.forEach(function (f) { h += '<th class="n" title="' + esc(f[1]) + '">' + esc(f[0]) + '</th>'; });
      h += '</tr></thead><tbody>';
      TIPURI.forEach(function (t) {
        h += '<tr' + (st.tip === t[0] ? ' class="act"' : '') + '><td><button type="button" class="lk" data-tip="' + esc(t[0]) + '">' + esc(t[1]) + '</button></td>';
        FAZE.forEach(function (f) {
          var n = D.carduri.filter(function (k) { return k.faza === f[0] && k.tipuri !== 'toate' && seAplica(k, t[0]); }).length;
          var nt = D.carduri.filter(function (k) { return k.faza === f[0] && k.tipuri === 'toate'; }).length;
          var tot = n + nt;
          h += '<td class="n' + (n ? ' plin' : '') + (st.tip === t[0] && st.faza === f[0] ? ' sel' : '') + '">' + (tot ? '<button type="button" class="lk" data-tip="' + esc(t[0]) + '" data-faza="' + esc(f[0]) + '" title="' + esc(t[1] + ' · ' + f[1]) + '">' + tot + '</button>' : '·') + '</td>';
        });
        h += '</tr>';
      });
      return h + '</tbody></table></div>';
    }
    function deseneaza() {
      var lst = filtrate();
      var h = '<div class="card"><h2>Manualul</h2>';
      var ndc = D.carduri.filter(function (k) { return k.stare === 'de completat' || k.intrebare; }).length;
      h += '<p class="muted">' + nr(D.carduri.length, 'card', 'carduri') + ' în total' + (D.meta.actualizat ? ', actualizat ' + esc(D.meta.actualizat) : '') + '. Fiecare card are sursa lui; „De completat” = ce nu e în surse și trebuie aflat de la oameni (' + ndc + ').</p>';
      h += grila();
      h += '<div class="flt"><label class="fl fq"><span>Caută</span><input id="m-q" type="search" placeholder="ex. ISU, Layher, rider, voluntari" value="' + esc(st.q) + '"></label>' +
        sel('m-tip', 'Tipul', TIPURI, st.tip) + sel('m-faza', 'Faza', FAZE.map(function (f) { return [f[0], f[0] + ' ' + f[1]]; }), st.faza) + sel('m-fel', 'Felul', FELURI, st.fel) + sel('m-stare', 'Starea', STARI, st.stare) +
        sel('m-rol', 'Cine răspunde', roluri.map(function (r) { return [r, r]; }), st.rol) + '</div></div>';
      h += '<p class="muted" id="m-n">' + nr(lst.length, 'card', 'carduri') + (st.tip ? ' · ' + esc(nume(TIPURI, st.tip)) : '') + (st.faza ? ' · faza ' + esc(st.faza) : '') + '</p>';
      if (!lst.length) h += '<div class="card"><p class="muted">Niciun card pentru filtrele alese.</p></div>';
      var faza = null;
      lst.forEach(function (k) {
        if (k.faza !== faza) { if (faza !== null) h += '</section>'; faza = k.faza; var nf = lst.filter(function (x) { return x.faza === faza; }).length; h += '<section class="fz"><h3>' + esc(faza) + ' · ' + esc(nume(FAZE, faza)) + ' <span class="muted">(' + nf + ')</span></h3>'; }
        h += htmlCard(k, ed && (!st.tip || st.tip === ed.tip) ? ed : null, lst.length === 1);
      });
      if (faza !== null) h += '</section>';
      el.innerHTML = h;
      leaga();
    }
    function leaga() {
      var q = el.querySelector('#m-q');
      if (q) q.addEventListener('input', function () { st.q = q.value; var poz = q.selectionStart; deseneaza(); var n = el.querySelector('#m-q'); n.focus(); try { n.setSelectionRange(poz, poz); } catch (e) { /* */ } });
      [['m-tip', 'tip'], ['m-faza', 'faza'], ['m-fel', 'fel'], ['m-stare', 'stare'], ['m-rol', 'rol']].forEach(function (x) { var s = el.querySelector('#' + x[0]); if (s) s.addEventListener('change', function () { st[x[1]] = s.value; deseneaza(); }); });
      Array.prototype.forEach.call(el.querySelectorAll('button.lk'), function (b) { b.addEventListener('click', function () { st.tip = b.getAttribute('data-tip') || ''; st.faza = b.getAttribute('data-faza') || ''; deseneaza(); var m = el.querySelector('#m-n'); if (m && m.scrollIntoView) m.scrollIntoView({ block: 'start', behavior: 'smooth' }); }); });
    }

    function calendar() {
      var eds = D.meta.editii;
      if (!eds.length) { el.innerHTML = '<div class="card"><p class="muted">Nicio ediție definită încă.</p></div>'; return; }
      var e = st.ed ? eds.filter(function (x) { return x.id === st.ed; })[0] || eds[0] : eds[0];
      var cu = D.carduri.filter(function (k) { return seAplica(k, e.tip) && dateTermen(k.termen, e); });
      var fara = D.carduri.filter(function (k) { return seAplica(k, e.tip) && !dateTermen(k.termen, e); }).length;
      cu.sort(function (a, b) { var x = dateTermen(a.termen, e), y = dateTermen(b.termen, e); return x[0] - y[0] || x[1] - y[1] || ordineFaza(a.faza) - ordineFaza(b.faza); });
      var ta = tAzi(e, azi);
      var h = '<div class="card"><h2>Calendarul ' + esc(e.nume) + '</h2><div class="flt">' +
        '<label class="fl"><span>Ediția</span><select id="c-ed">' + eds.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === e.id ? ' selected' : '') + '>' + esc(x.nume) + '</option>'; }).join('') + '</select></label></div>' +
        '<p class="muted">Ziua 0 = ' + esc(fmt(zi(e.ziua0))) + (e.ultima && e.ultima !== e.ziua0 ? ', ultima zi = ' + esc(fmt(zi(e.ultima))) : '') + '. Azi = ' + (ta < 0 ? 'T' + ta : ta === 0 ? 'ziua 0' : 'după eveniment') + '. ' + nr(cu.length, 'card', 'carduri') + ' cu termen, ' + fara + ' fără termen.</p></div>';
      var luna = null;
      cu.forEach(function (k) {
        var r = dateTermen(k.termen, e), d = new Date(r[0]), l = d.getUTCFullYear() * 12 + d.getUTCMonth();
        if (l !== luna) { if (luna !== null) h += '</ul></section>'; luna = l; h += '<section class="fz"><h3>' + LUNI[d.getUTCMonth()] + ' ' + d.getUTCFullYear() + '</h3><ul class="cal">'; }
        var trecut = r[1] < azi, incurs = !trecut && r[0] <= azi;
        h += '<li class="' + (trecut ? 'trecut' : incurs ? 'incurs' : '') + '"><span class="cd">' + esc(textDate(r)) + '<small>' + esc(eticheta(k.termen)) + (trecut ? ' · trecut' : incurs ? ' · în curs' : '') + '</small></span><span class="ct"><a href="#k-' + esc(k.id || '') + '" data-id="' + esc(k.id || '') + '">' + esc(k.titlu) + '</a><small>' + esc(k.faza + ' · ' + nume(FAZE, k.faza)) + (k.rol ? ' · ' + esc(k.rol) : '') + '</small></span></li>';
      });
      if (luna !== null) h += '</ul></section>';
      el.innerHTML = h;
      var s = el.querySelector('#c-ed'); if (s) s.addEventListener('change', function () { st.ed = s.value; calendar(); });
      Array.prototype.forEach.call(el.querySelectorAll('ul.cal a'), function (a) { a.addEventListener('click', function (ev) { ev.preventDefault(); var id = a.getAttribute('data-id'); var k = D.carduri.filter(function (x) { return x.id === id; })[0]; if (!k) return; el.innerHTML = '<div class="bara"><button class="btn" type="button" id="c-inapoi">← Înapoi la calendar</button></div>' + htmlCard(k, e, true); el.querySelector('#c-inapoi').addEventListener('click', calendar); }); });
    }

    function deCompletat() {
      var lst = D.carduri.filter(function (k) { return k.stare === 'de completat' || k.intrebare; });
      var h = '<div class="card"><h2>De completat</h2><p class="muted">Ce nu e în surse (bugete, fișe, documente din Drive, emailuri, Cockpit) și trebuie aflat de la oameni. ' + nr(lst.length, 'punct', 'puncte') + '. Răspunsul tău se trece în card, cu sursa „Sebastian, data”.</p></div>';
      var faza = null;
      lst.sort(function (a, b) { return ordineFaza(a.faza) - ordineFaza(b.faza); }).forEach(function (k) {
        if (k.faza !== faza) { if (faza !== null) h += '</ol></section>'; faza = k.faza; h += '<section class="fz"><h3>' + esc(faza) + ' · ' + esc(nume(FAZE, faza)) + '</h3><ol class="dq">'; }
        h += '<li><b>' + esc(k.intrebare || k.titlu) + '</b>' + (k.pentru ? ' <span class="chip c-lipsa">' + esc(k.pentru) + '</span>' : '') + (k.intrebare && k.titlu && k.fel !== 'intrebare' ? '<small>Cardul: ' + esc(k.titlu) + '</small>' : '') + '</li>';
      });
      if (faza !== null) h += '</ol></section>';
      el.innerHTML = h;
    }

    var vederi = { manual: deseneaza, calendar: calendar, decompletat: deCompletat };
    (vederi[opt.vedere] || deseneaza)();
    return { date: D };
  }

  var api = { porneste: porneste, normalizeaza: normalizeaza, eticheta: eticheta, dateTermen: dateTermen, fmt: fmt, zi: zi, cheieTermen: cheieTermen, TIPURI: TIPURI, FAZE: FAZE, FELURI: FELURI };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ManualUI = api;
}(typeof window !== 'undefined' ? window : this));
