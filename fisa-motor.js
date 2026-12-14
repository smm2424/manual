/* Manualul TEG - motorul Fișei de evaluare (v0.1.1, 14.12.2026; v0.1.1: costuri_complete, pragul pe costuri incomplete se arată ca minim)
   Funcții pure, fără date: rulează la fel în pagină și în node (teste).
   Reguli: nicio valoare inventată; ce lipsește rămâne null, se numără ca lipsă și se vede în verdict.
   Mecanica biletului iaBilet: MEMORIE - Vanzari, marketing si ads.md, „Mecanica prețurilor” (Sebastian, 17.11.2026):
   prețul biletului include TVA 21%; timbrul muzical 5% și Crucea Roșie 1% se iau din prețul fără TVA;
   NET organizator = preț × 0,94 / 1,21; clientul plătește în plus comisionul de emitere 6,05%. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FisaMotor = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var IABILET = {
    tva: 0.21, timbru: 0.05, crucea_rosie: 0.01, comision_client: 0.0605,
    sursa: 'MEMORIE - Vanzari, marketing si ads.md, mecanica din 17.11.2026 (verificată pe captura SQUAD of 6, 51 EUR)'
  };

  function rot2(x) { return Math.round(x * 100) / 100; }
  function esteNr(x) { return typeof x === 'number' && isFinite(x); }

  /* NET organizator dintr-un preț de bilet (raportul iaBilet, cu TVA). */
  function netDinPret(pret, p) {
    p = p || IABILET;
    var faraTva = pret / (1 + p.tva);
    return faraTva * (1 - p.timbru - p.crucea_rosie);
  }
  /* Prețul biletului (raportul iaBilet) dintr-un NET dorit. */
  function pretDinNet(net, p) {
    p = p || IABILET;
    return net * (1 + p.tva) / (1 - p.timbru - p.crucea_rosie);
  }
  function pretClient(pret, p) { p = p || IABILET; return pret * (1 + p.comision_client); }

  /* O sumă în lei: lei direct sau eur × cursul zilei (BNR). null dacă lipsește. */
  function lei(linie, curs) {
    if (!linie) return null;
    if (esteNr(linie.lei)) return linie.lei;
    if (esteNr(linie.eur) && curs && esteNr(curs.valoare)) return linie.eur * curs.valoare;
    if (esteNr(linie.usd) && curs && esteNr(curs.usd)) return linie.usd * curs.usd;
    return null;
  }

  function sumaListei(lista, curs) {
    var s = 0, lipsa = [];
    (lista || []).forEach(function (l) {
      var v = lei(l, curs);
      if (v === null) lipsa.push(l); else s += v;
    });
    return { cunoscut: s, lipsa: lipsa };
  }

  /* NET pe bilet: din net_lei sau din pret_lei. */
  function netBilet(bilet) {
    if (!bilet) return null;
    if (esteNr(bilet.net_lei)) return bilet.net_lei;
    if (esteNr(bilet.pret_lei)) return netDinPret(bilet.pret_lei);
    return null;
  }

  /* Rezultatul TEG după partea artistului.
     fix: fee-ul e deja cost fix. profit_share: artistul ia procentul din rezultatul pozitiv;
     o pierdere rămâne întreagă la TEG (ipoteza implicită a Fișei; se schimbă doar prin contract). */
  function dupaArtist(rezultat, artist) {
    if (!artist || artist.tip !== 'profit_share') return { artist: 0, teg: rezultat };
    if (!esteNr(artist.procent_artist)) return { artist: null, teg: rezultat > 0 ? null : rezultat };
    if (rezultat <= 0) return { artist: 0, teg: rezultat };
    var a = rezultat * artist.procent_artist;
    return { artist: a, teg: rezultat - a };
  }

  function evalueaza(ev) {
    var curs = ev.curs || null;
    var lipsuri = [];
    function lipseste(ce, critic, unde) { lipsuri.push({ ce: ce, critic: !!critic, unde: unde || '' }); }

    var cf = sumaListei(ev.costuri_fixe, curs);
    cf.lipsa.forEach(function (l) { lipseste(l.desc, l.critic !== false, 'cost fix: ' + (l.cat || '')); });

    var artistFix = 0;
    var a = ev.artist || { tip: 'necunoscut' };
    if (a.tip === 'fix') {
      var fa = lei(a, curs);
      if (fa === null) lipseste('Fee-ul artistului', true, 'artist'); else artistFix = fa;
    } else if (a.tip === 'profit_share') {
      if (!esteNr(a.procent_artist)) lipseste('Procentul artistului din profit', true, 'artist');
    } else {
      lipseste('Artistul și tipul înțelegerii (fee fix sau profit share)', true, 'artist');
    }
    var costFix = cf.cunoscut + artistFix;
    var costuriComplete = cf.lipsa.length === 0 && !(a.tip === 'fix' && lei(a, curs) === null) && a.tip !== 'necunoscut';

    var cp = sumaListei(ev.costuri_pe_participant, curs);
    cp.lipsa.forEach(function (l) { lipseste(l.desc, l.critic === true, 'cost pe participant'); });
    var vs = sumaListei(ev.venituri_sigure, curs);
    vs.lipsa.forEach(function (l) { lipseste(l.desc, false, 'venit sigur'); });
    var vp = sumaListei(ev.venituri_pe_participant, curs);
    vp.lipsa.forEach(function (l) { lipseste(l.desc, false, 'venit pe participant'); });

    var net = netBilet(ev.bilet);
    if (net === null) lipseste('Prețul biletului', true, 'bilet');

    var cap = ev.capacitate && esteNr(ev.capacitate.valoare) ? ev.capacitate.valoare : null;
    if (cap === null) lipseste('Capacitatea', true, 'locație');

    var marja = net === null ? null : net + vp.cunoscut - cp.cunoscut;
    var deAcoperit = costFix - vs.cunoscut;
    var prag = null, pragProc = null;
    if (marja !== null) {
      if (marja <= 0) prag = Infinity;
      else prag = deAcoperit <= 0 ? 0 : Math.ceil(deAcoperit / marja);
      if (cap !== null && isFinite(prag)) pragProc = prag / cap;
    }

    var scen = [];
    var sc = ev.scenarii || {};
    ['pesimist', 'realist', 'optimist'].forEach(function (k) {
      var s = sc[k];
      var n = s && esteNr(s.participanti) ? s.participanti : (s && esteNr(s.umplere) && cap !== null ? Math.round(s.umplere * cap) : null);
      if (n === null) { scen.push({ nume: k, participanti: null }); return; }
      if (marja === null) { scen.push({ nume: k, participanti: n, rezultat: null }); return; }
      var rez = n * marja - deAcoperit;
      var d = dupaArtist(rez, a);
      scen.push({ nume: k, participanti: n, venit_net: n * (net + vp.cunoscut) + vs.cunoscut, costuri: costFix + n * cp.cunoscut, rezultat: rez, artist: d.artist, teg: d.teg });
    });
    if (!scen.some(function (s) { return s.participanti !== null; })) lipseste('Scenariile de participanți (pesimist, realist, optimist)', true, 'scenarii');

    /* Sensibilitate: pragul la prețuri NET date (ipotetice, doar ca să se vadă forma). */
    var sens = (ev.sensibilitate_net || []).map(function (p) {
      var m = p + vp.cunoscut - cp.cunoscut;
      var pr = m <= 0 ? Infinity : (deAcoperit <= 0 ? 0 : Math.ceil(deAcoperit / m));
      return { net: p, pret: rot2(pretDinNet(p)), client: rot2(pretClient(pretDinNet(p))), prag: pr, procent: (cap && isFinite(pr)) ? pr / cap : null };
    });

    var critice = lipsuri.filter(function (l) { return l.critic; });
    var verdict;
    var realist = scen.filter(function (s) { return s.nume === 'realist'; })[0];
    var pesimist = scen.filter(function (s) { return s.nume === 'pesimist'; })[0];
    if (critice.length) {
      verdict = { cod: 'INCOMPLET', motiv: critice.length + ' date critice lipsesc: ' + critice.map(function (l) { return l.ce; }).join('; ') };
    } else if (prag === Infinity || (cap !== null && prag > cap)) {
      verdict = { cod: 'NU', motiv: 'Nici cu toate locurile vândute nu se acoperă costurile.' };
    } else if (!realist || realist.teg === null || realist.teg === undefined) {
      verdict = { cod: 'INCOMPLET', motiv: 'Lipsește scenariul realist.' };
    } else if (realist.teg < 0) {
      verdict = { cod: 'NU', motiv: 'Scenariul realist iese pe pierdere.' };
    } else if (pesimist && pesimist.teg !== null && pesimist.teg !== undefined && pesimist.teg >= 0) {
      verdict = { cod: 'DA', motiv: 'Și scenariul pesimist acoperă costurile.' };
    } else {
      verdict = { cod: 'DA CU CONDIȚII', motiv: 'Realistul iese pe plus, pesimistul pe pierdere: condiția = pragul atins înainte de termenul de decizie.' };
    }

    return {
      curs: curs,
      cost_fix_cunoscut: costFix,
      venituri_sigure: vs.cunoscut,
      de_acoperit: deAcoperit,
      net_bilet: net,
      marja_participant: marja,
      prag: prag,
      prag_procent: pragProc,
      costuri_complete: costuriComplete,
      la_10000_lei: (marja && marja > 0) ? Math.ceil(10000 / marja) : null,
      scenarii: scen,
      sensibilitate: sens,
      lipsuri: lipsuri,
      verdict: verdict
    };
  }

  return { IABILET: IABILET, netDinPret: netDinPret, pretDinNet: pretDinNet, pretClient: pretClient, lei: lei, dupaArtist: dupaArtist, evalueaza: evalueaza, rot2: rot2 };
}));
