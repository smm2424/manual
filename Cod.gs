/* Manualul TEG - serverul (Apps Script, web app „execută ca mine”, acces „oricine”).
   v0.1.0, 14.12.2026. Pagina manual.teg.ro (GitHub Pages) nu are date: le cere de aici, după cheie.
   Rolurile: „asociati” (tot, inclusiv Fișa de evaluare și sumele) și „echipa” (manualul, fără sume).
   Cheile nu stau nicăieri în clar: doar amprenta SHA-256 cu sare, în Script Properties.
   Cheile le setează Sebastian în pagina ?p=chei (doar contul sebastian@teg.ro).
   Datele: folderul Drive DATE_FOLDER_ID (Sebastian Maul/MANUALUL TEG/Date), subfolderele „fise” și „manual”. */
var VER = '0.1.0';
var PROPRIETAR = 'sebastian@teg.ro';
var SESIUNE_ORE = 12;
var MAX_FISA = 200 * 1024;
/* Sebastian Maul/MANUALUL TEG/Date (Shared drive TEG Management); proprietatea DATE_FOLDER, dacă există, are prioritate. */
var DATE_FOLDER_ID = '1haRB_c-c3P4-IdfnHJPi0-bX4GRiDDQ_';

function prop_() { return PropertiesService.getScriptProperties(); }

function secret_() {
  var p = prop_(), s = p.getProperty('SECRET_SESIUNI');
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); p.setProperty('SECRET_SESIUNI', s); }
  return s;
}

function hex_(bytes) {
  return bytes.map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}
function amprenta_(sare, cheie) {
  return hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, sare + '|' + cheie, Utilities.Charset.UTF_8));
}
function egal_(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  var d = 0; for (var i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
function b64u_(s) { return Utilities.base64EncodeWebSafe(s, Utilities.Charset.UTF_8).replace(/=+$/, ''); }
function semn_(payload) { return b64u_(hex_(Utilities.computeHmacSha256Signature(payload, secret_(), Utilities.Charset.UTF_8))); }

function token_(rol) {
  var payload = b64u_(JSON.stringify({ r: rol, exp: Date.now() + SESIUNE_ORE * 3600 * 1000, v: prop_().getProperty('GENERATIE') || '1' }));
  return payload + '.' + semn_(payload);
}
function verifica_(tok) {
  if (typeof tok !== 'string' || tok.indexOf('.') < 1) return null;
  var parti = tok.split('.');
  if (parti.length !== 2 || !egal_(semn_(parti[0]), parti[1])) return null;
  var o;
  try { o = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(parti[0] + '==='.slice((parti[0].length + 3) % 4))).getDataAsString('UTF-8')); } catch (e) { return null; }
  if (!o || o.exp < Date.now()) return null;
  if (String(o.v) !== String(prop_().getProperty('GENERATIE') || '1')) return null;
  if (o.r !== 'asociati' && o.r !== 'echipa') return null;
  return o;
}

/* Frâna: după 10 încercări greșite în 10 minute, intrarea stă 10 minute (pentru toți). */
function franat_() { return CacheService.getScriptCache().get('frana') === '1'; }
function greseala_() {
  var c = CacheService.getScriptCache(), n = Number(c.get('gresite') || 0) + 1;
  c.put('gresite', String(n), 600);
  if (n >= 10) c.put('frana', '1', 600);
}

function intra_(cheie) {
  if (franat_()) return { ok: false, eroare: 'Prea multe încercări. Mai încearcă peste 10 minute.' };
  if (typeof cheie !== 'string' || cheie.length < 8 || cheie.length > 200) { greseala_(); return { ok: false, eroare: 'Cheie greșită.' }; }
  var p = prop_(), roluri = ['asociati', 'echipa'];
  for (var i = 0; i < roluri.length; i++) {
    var sare = p.getProperty('SARE_' + roluri[i]), amp = p.getProperty('CHEIE_' + roluri[i]);
    if (sare && amp && egal_(amprenta_(sare, cheie), amp)) return { ok: true, rol: roluri[i], sesiune: token_(roluri[i]), ver: VER };
  }
  greseala_();
  return { ok: false, eroare: 'Cheie greșită.' };
}

function folder_(nume) {
  var id = prop_().getProperty('DATE_FOLDER') || DATE_FOLDER_ID;
  var radacina = DriveApp.getFolderById(id);
  if (!nume) return radacina;
  var it = radacina.getFoldersByName(nume);
  return it.hasNext() ? it.next() : radacina.createFolder(nume);
}

function citesteJsonuri_(folder) {
  var out = [], it = folder.getFiles();
  while (it.hasNext()) {
    var f = it.next();
    if (!/\.json$/i.test(f.getName())) continue;
    try { out.push(JSON.parse(f.getBlob().getDataAsString('UTF-8'))); } catch (e) { /* fișier stricat: sărit */ }
  }
  return out;
}

function date_(s) {
  var raspuns = { ok: true, rol: s.r, ver: VER, manual: citesteJsonuri_(folder_('manual')) };
  if (s.r !== 'asociati') {
    raspuns.manual = raspuns.manual.filter(function (c) { return c && c.vizibil !== 'admin'; });
    return raspuns;
  }
  raspuns.fise = citesteJsonuri_(folder_('fise'));
  return raspuns;
}

function salveazaFisa_(s, fisa) {
  if (s.r !== 'asociati') return { ok: false, eroare: 'Doar asociații salvează Fișa de evaluare.' };
  if (!fisa || typeof fisa.id !== 'string' || !/^[a-z0-9-]{3,60}$/.test(fisa.id)) return { ok: false, eroare: 'Fișa nu are un id valid.' };
  var txt = JSON.stringify(fisa, null, 1);
  if (txt.length > MAX_FISA) return { ok: false, eroare: 'Fișa e prea mare.' };
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var f = folder_('fise'), nume = fisa.id + '.json', it = f.getFilesByName(nume);
    var ora = Utilities.formatDate(new Date(), 'Europe/Bucharest', 'yyyy-MM-dd HH-mm-ss');
    if (it.hasNext()) {
      var vechi = it.next();
      var arh = f.getFoldersByName('_versiuni');
      var fa = arh.hasNext() ? arh.next() : f.createFolder('_versiuni');
      fa.createFile(fisa.id + ' (' + ora + ').json', vechi.getBlob().getDataAsString('UTF-8'), 'application/json');
      vechi.setContent(txt);
    } else {
      f.createFile(nume, txt, 'application/json');
    }
    return { ok: true, salvat: ora };
  } finally { lock.releaseLock(); }
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function doPost(e) {
  try {
    var c = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (c.act === 'intra') return json_(intra_(c.cheie));
    var s = verifica_(c.sesiune);
    if (!s) return json_({ ok: false, eroare: 'Sesiunea a expirat. Intră din nou.', iesire: true });
    if (c.act === 'date') return json_(date_(s));
    if (c.act === 'salveaza_fisa') return json_(salveazaFisa_(s, c.fisa));
    return json_({ ok: false, eroare: 'Cerere necunoscută.' });
  } catch (err) {
    return json_({ ok: false, eroare: 'Eroare pe server: ' + (err && err.message ? err.message : String(err)) });
  }
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.ping) return json_({ ok: true, ver: VER, chei: !!prop_().getProperty('CHEIE_asociati') && !!prop_().getProperty('CHEIE_echipa') });
  if (p.p === 'chei') return HtmlService.createHtmlOutputFromFile('Chei').setTitle('Manualul TEG - cheile').addMetaTag('viewport', 'width=device-width, initial-scale=1');
  return HtmlService.createHtmlOutput('<p style="font:16px sans-serif">Manualul TEG - serverul. Pagina: https://manual.teg.ro</p>');
}

/* Apelat din pagina ?p=chei (google.script.run). Doar proprietarul. Schimbarea cheilor închide toate sesiunile. */
function seteazaCheile(asociati, echipa) {
  var email = Session.getActiveUser().getEmail();
  if (email !== PROPRIETAR) throw new Error('Doar ' + PROPRIETAR + ' poate seta cheile (acum: ' + (email || 'necunoscut') + ').');
  [['asociati', asociati], ['echipa', echipa]].forEach(function (x) {
    if (typeof x[1] !== 'string' || x[1].length < 8) throw new Error('Fiecare cheie are cel puțin 8 caractere.');
  });
  if (asociati === echipa) throw new Error('Cele două chei trebuie să fie diferite.');
  var p = prop_();
  [['asociati', asociati], ['echipa', echipa]].forEach(function (x) {
    var sare = Utilities.getUuid();
    p.setProperty('SARE_' + x[0], sare);
    p.setProperty('CHEIE_' + x[0], amprenta_(sare, x[1]));
  });
  p.setProperty('GENERATIE', String(Number(p.getProperty('GENERATIE') || '1') + 1));
  return 'Cheile sunt setate. Sesiunile vechi s-au închis.';
}
