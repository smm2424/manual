/* Manualul TEG - pagina manual.teg.ro (v0.2, 14.12.2026). Fără date în pagină: totul vine de la server, după cheie. */
(function () {
  'use strict';
  var SERVER = 'https://script.google.com/macros/s/AKfycbzk0aTW39NjUfAn6BEyp2i1z7Q76PknRAHpe-QlhBA-D_dSWPRCckchYLHAofsFMSgkrQ/exec';
  var VER = '0.2.0';
  var TIPURI = [
    ['festival-mare', 'Festival mare (CODRU)'], ['concert', 'Concert / solo-show'], ['festival-mic', 'Festival mic / de weekend'],
    ['sezon', "Sezon (Valentine's, 1 Mai, Revelion)"], ['corporate', 'Corporate / privat'], ['bani-publici', 'Bani publici (licitații, finanțări)'],
    ['plantari', 'Plantările CODRU']
  ];
  var FAZE = [['0', 'Decizie'], ['1', 'Planificare și buget'], ['2', 'Booking și contracte'], ['2b', 'Advancing'], ['3', 'Locație, autorizații, siguranță'],
    ['4', 'Producție'], ['5', 'Bar, cashless, vendori'], ['6', 'Marketing și vânzări'], ['6b', 'Sponsori și parteneri'], ['7', 'Echipă, voluntari, furnizori'],
    ['8', 'Ziua evenimentului'], ['9', 'Închidere']];
  var mem = {};
  function store(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { if (v === undefined) return mem[k] || null; if (v === null) delete mem[k]; else mem[k] = v; } return null; }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function api(corp) {
    if (SERVER.indexOf('__' + 'SERVER_ID__') >= 0) return Promise.reject(new Error('Serverul nu e încă legat.'));
    return fetch(SERVER, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(corp), redirect: 'follow' })
      .then(function (r) { if (!r.ok) throw new Error('Serverul a răspuns ' + r.status); return r.json(); })
      .then(function (o) { if (o && o.iesire) { iesi(); } if (!o || !o.ok) throw new Error((o && o.eroare) || 'Răspuns gol de la server.'); return o; });
  }

  function arata(vedere) { ['intrare', 'aplicatie'].forEach(function (v) { $(v).hidden = v !== vedere; }); }
  function iesi() { store('mt_sesiune', null); store('mt_rol', null); arata('intrare'); $('cheie').value = ''; $('cheie').focus(); }

  function intra(ev) {
    ev.preventDefault();
    var m = $('mesaj'); m.textContent = 'Se verifică…';
    api({ act: 'intra', cheie: $('cheie').value }).then(function (o) {
      store('mt_sesiune', o.sesiune); store('mt_rol', o.rol); $('cheie').value = ''; m.textContent = ''; incarca();
    }, function (e) { m.textContent = e.message; });
  }

  function incarca() {
    arata('aplicatie');
    $('continut').innerHTML = '<div class="st">Se încarcă…</div>';
    api({ act: 'date', sesiune: store('mt_sesiune') }).then(function (o) {
      var rol = o.rol;
      $('rol').textContent = rol === 'asociati' ? 'Asociați' : 'Echipă';
      var nav = $('nav'); nav.innerHTML = '';
      var vederi = rol === 'asociati' ? [['manual', 'Manualul'], ['calendar', 'Calendar'], ['decompletat', 'De completat'], ['fisa', 'Fișa de evaluare (pe hold)']] : [['manual', 'Manualul'], ['calendar', 'Calendar']];
      vederi.forEach(function (v, i) {
        var b = document.createElement('button'); b.className = 'tab'; b.textContent = v[1]; b.setAttribute('role', 'tab');
        b.onclick = function () { Array.prototype.forEach.call(nav.children, function (x) { x.setAttribute('aria-selected', 'false'); }); b.setAttribute('aria-selected', 'true'); deschide(v[0], o); };
        nav.appendChild(b); if (i === 0) b.setAttribute('aria-selected', 'true');
      });
      deschide(vederi[0][0], o);
    }, function (e) { $('continut').innerHTML = '<div class="st">' + esc(e.message) + '</div>'; });
  }

  function deschide(v, o) {
    var c = $('continut'); c.innerHTML = '';
    if (v === 'fisa') {
      c.innerHTML = '<p class="note" style="margin:0 0 16px">Pe hold până după 15.01.2027 (decizia lui Sebastian, 14.12.2026). Calculul și cazurile rămân salvate.</p><nav class="tabs" id="f-tabs" role="tablist"></nav><div class="grid"><section id="f-intrari"></section><section id="f-rez" aria-live="polite"></section></div>';
      var fise = (o.fise || []).slice().sort(function (a, b) { return String(a.ziua0 || '9').localeCompare(String(b.ziua0 || '9')); });
      window.FisaUI.porneste({ tabs: $('f-tabs'), intrari: $('f-intrari'), rezultat: $('f-rez') }, fise, {
        curs: fise[0] && fise[0].curs,
        onSalveaza: function (caz) { return api({ act: 'salveaza_fisa', sesiune: store('mt_sesiune'), fisa: caz }).then(function (r) { return r.salvat; }); }
      });
      return;
    }
    window.ManualUI.porneste(c, o.manual || [], { vedere: v });
  }

  document.addEventListener('DOMContentLoaded', function () {
    $('ver').textContent = 'v' + VER;
    $('formular').addEventListener('submit', intra);
    $('iesire').addEventListener('click', iesi);
    if (store('mt_sesiune')) incarca(); else arata('intrare');
  });
}());
