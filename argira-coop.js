/*! argira-coop.js v1.4 · Cooperación con perfiles de acceso Argira.
 * Una web que lo incluye puede saber qué necesita la persona (perfil importado) y qué sabe hacer ella misma
 * (<meta name="perfil-soporta" content="tg,ca,gr,...">). Todo es LOCAL: no hace peticiones de red, no envía nada.
 * Uso:  <meta name="perfil-soporta" content="tg,ca,gr">  <script src="argira-coop.js" defer> (y su cierre)
 * API:  Argira.perfil            → {id, baja_vision, necesita:[…], mano} o null
 *       Argira.necesita('pas')   → true/false
 *       Argira.soporta('pas')    → true/false (según el meta de la página)
 *       Argira.falta()           → lo que la persona necesita y esta web no traduce (para el aviso «no disponible aquí»)
 *       Argira.importar(texto)   → {ok:true,…} | {ok:false,error}  (NUEVO 1.3: acepta el texto JSON de perfil-argira.json O un código suelto IK1/IK2/IK3-…;
 *                                  un enlace NO se acepta; el código manda y el nombre del perfil es solo etiqueta)
 *       Argira.leer(texto)       → como importar, pero SIN aplicar ni guardar nada (para preguntar «¿usar este perfil?») (NUEVO 1.4)
 *       Argira.codigo()          → el código IK normalizado del perfil actual, o null (NUEVO 1.3)
 *       Argira.codigo(ajustes)   → ESCRIBE el código IK desde {id,vis,tg,ca,osc,gr,pas,bar,mano,fz,vel,z,vz}; null si algo no vale (NUEVO 1.4)
 *       Argira.etiqueta()        → nombre del perfil según la tabla única de presets, o '' (NUEVO 1.3)
 *       Argira.presets           → tabla única de presets (la de IDEAKEY es la canónica) (NUEVO 1.3)
 *       Argira.importarArchivo(File) → Promise de lo anterior
 *       Argira.borrar()          → olvida el perfil en esta web
 *       Argira.origen            → 'local' (guardado aquí o de archivo) | 'extension' (lo pasa la extensión de Argira; NO se guarda aquí) | null
 *       evento 'argira:perfil' en document, con detail = {perfil, falta, origen}; clases argira-necesita-<k> en <html>.
 * Extensión: si la persona la tiene y ha permitido esta web, envía el evento 'argira:ext' (detail = texto JSON de perfil-argira.json;
 *       texto vacío = ha borrado el perfil). Solo se acepta si en esta web la persona no ha elegido ya otro perfil. La web avisa
 *       con 'argira:hola' al cargar. Nada de esto sale del navegador.
 * Dónde se guarda: 'argira-perfil@<app>' en localStorage, una clave POR APP (el primer tramo de la ruta: alt-text, tramites…). Lo que se elige
 *       en una app no cuenta como elegido en otra, así el perfil de la extensión no se rechaza por lo que la persona eligió en otra app de argira.eus.
 * Claves: tg texto grande · ca alto contraste · gr botones grandes · pas un paso por pantalla · bar barrido
 *         mir mirada · fz fuente fácil · mano-i mano izquierda · vz voz. */
(function (w, d) {
  'use strict';
  var APP = String((w.location && w.location.pathname || '').split('/')[1] || 'raiz').replace(/[^\w.-]/g, '').slice(0, 40) || 'raiz';
  var CLAVE = 'argira-perfil@' + APP, IDS = /^(man|tac|pul|mir|voz|uno|ning|bv)$/;
  var BITS = ['tg', 'ca', 'osc', 'gr', 'pas', 'bar'];
  function leerLS() { try { return JSON.parse(w.localStorage.getItem(CLAVE)); } catch (e) { return null; } }
  function guardar(p) { try { w.localStorage.setItem(CLAVE, JSON.stringify(p)); } catch (e) {} }
  // Tabla única de presets (la de IDEAKEY es la canónica). El código manda: esto es solo la etiqueta y lo que el preset suele activar.
  var PRESETS = {
    ning: { t: 'Sin perfil', aj: [] },
    bv: { t: 'Baja visión', aj: ['tg', 'ca'] },
    man: { t: 'Manos con fatiga', aj: ['gr', 'pas'] },
    tac: { t: 'Táctil limitado', aj: ['gr', 'tg', 'pas'] },
    pul: { t: 'Un pulsador', aj: ['bar', 'gr', 'tg', 'pas'] },
    mir: { t: 'Mirada', aj: ['gr', 'tg', 'pas'] },
    voz: { t: 'Voz o dictado', aj: ['gr', 'tg'] },
    uno: { t: 'Una sola mano', aj: ['gr', 'pas'] }
  };
  var COLA = '(?:-([1-9]|1\\d|20)(?!\\d))?(?:-([id])(?![a-z0-9]))?(?:-z([0-4])(?![a-z0-9]))?(?:-(f)(?![a-z0-9]))?(?:-v([12])(?![a-z0-9]))?';
  var RE_SUELTO = new RegExp('^IK([123])-(man|tac|pul|mir|voz|uno|ning|bv)-([01])-([01]{6})' + COLA + '$', 'i');
  var RE_JSON = new RegExp('IK([123])-(man|tac|pul|mir|voz|uno|ning|bv)-([01])-([01]{6})' + COLA, 'i');
  // Se reconstruye desde el código IK1/IK2/IK3 (lo que manda); la lista «necesita» del archivo solo es informativa.
  // estricto = true (código suelto): el texto entero debe ser el código. false (dentro del JSON): como en 1.2.
  function desdeCodigo(c, estricto) {
    var m = (estricto ? RE_SUELTO : RE_JSON).exec(String(c || ''));
    if (!m) return null;
    var id = m[2].toLowerCase(), n = [], i;
    for (i = 0; i < 6; i++) if (m[4][i] === '1' && BITS[i] !== 'osc') n.push(BITS[i]);
    if (id === 'mir') n.push('mir');
    if (m[8]) n.push('fz');
    var mano = m[1] === '3' && m[6] && m[6].toLowerCase() === 'i' ? 'i' : 'd';
    if (mano === 'i') n.push('mano-i');
    if (m[9]) n.push('vz');
    var cod = 'IK' + m[1] + '-' + id + '-' + m[3] + '-' + m[4] + (m[5] ? '-' + m[5] : '') + (m[6] ? '-' + m[6].toLowerCase() : '') +
      (m[7] ? '-z' + m[7] : '') + (m[8] ? '-f' : '') + (m[9] ? '-v' + m[9] : '');
    // osc viaja en el código y en perfil.osc, pero ninguna web lo aplica (decisión C): no entra en «necesita» ni en las clases.
    return { id: id, baja_vision: m[3] === '1' && id !== 'bv' && id !== 'ning', necesita: n, mano: mano, osc: m[4][2] === '1', codigo: cod };
  }
  // Código suelto: se quitan espacios y comillas o comillas angulares de alrededor. Nada más (ni enlaces ni texto alrededor).
  function limpiarSuelto(t) { return String(t).replace(/^[\s"'`«»“”‘’]+|[\s"'`«»“”‘’]+$/g, ''); }
  function valido(p) { return p && typeof p === 'object' && IDS.test(p.id) && Array.isArray(p.necesita); }
  var A = { version: 1, perfil: null, origen: null };
  function soportado() {
    var m = d.querySelector('meta[name="perfil-soporta"]');
    return m ? m.content.split(',').map(function (s) { return s.trim(); }).filter(Boolean) : [];
  }
  A.soporta = function (k) { return soportado().indexOf(k) > -1 || (k === 'mano-i' && soportado().indexOf('mano') > -1); };
  A.necesita = function (k) { return !!A.perfil && A.perfil.necesita.indexOf(k) > -1; };
  A.falta = function () { return A.perfil ? A.perfil.necesita.filter(function (k) { return !A.soporta(k); }) : []; };
  function aplicar() {
    var h = d.documentElement;
    Array.prototype.slice.call(h.classList).forEach(function (c) { if (c.indexOf('argira-necesita-') === 0) h.classList.remove(c); });
    if (A.perfil) A.perfil.necesita.forEach(function (k) { h.classList.add('argira-necesita-' + k); });
    var ev;
    try { ev = new w.CustomEvent('argira:perfil', { detail: { perfil: A.perfil, falta: A.falta(), origen: A.origen } }); } catch (e) { return; }
    d.dispatchEvent(ev);
  }
  // leer(texto): igual que importar pero SIN aplicar ni guardar nada (para enseñar antes «¿Usar este perfil?»).
  A.leer = function (texto) {
    var t = String(texto == null ? '' : texto), p, c;
    if (t.length > 20000) return { ok: false, error: 'demasiado-grande' };
    var f = t.replace(/^\s+/, '').charAt(0);
    if (f === '{') {
      var o; try { o = JSON.parse(t); } catch (e) { return { ok: false, error: 'no-json' }; }
      if (!o || o.formato !== 'argira-perfil' || o.version !== 1 || typeof o.codigo !== 'string') return { ok: false, error: 'formato' };
      p = desdeCodigo(o.codigo, false);
    } else {
      c = limpiarSuelto(t);
      if (!c) return { ok: false, error: 'vacio' };
      if (c.length > 200) return { ok: false, error: 'demasiado-grande' };
      p = desdeCodigo(c, true);
    }
    if (!p) return { ok: false, error: 'codigo' };
    return { ok: true, perfil: p, falta: p.necesita.filter(function (k) { return !A.soporta(k); }) };
  };
  A.importar = function (texto, desdeExt) {
    var r = A.leer(texto);
    if (!r.ok) return r;
    var p = r.perfil;
    if (desdeExt) { if (A.perfil && A.origen === 'local') return { ok: false, error: 'ya-hay-perfil' }; A.perfil = p; A.origen = 'extension'; }
    else { A.perfil = p; A.origen = 'local'; guardar(p); }
    aplicar();
    return { ok: true, perfil: p, falta: A.falta() };
  };
  // codigo(ajustes): ESCRIBE el código IK desde unos ajustes (NUEVO 1.4). Sin argumentos devuelve el del perfil actual (como en 1.3).
  // ajustes = { id, vis, tg, ca, osc, gr, pas, bar, mano:'d'|'i', fz, vel:1-20, z:0-4, vz:1|2 }; lo que falte cuenta como apagado/ausente.
  // Devuelve el código, o null si algún dato no es válido. Con mano 'i' escribe IK3-…-i; si no, IK2. «vis» se ignora en bv y ning.
  function bit(v) { return v ? '1' : '0'; }
  function entero(v, min, max) { if (v == null || v === '') return null; v = +v; return (v % 1 === 0 && v >= min && v <= max) ? v : NaN; }
  function escribir(aj) {
    if (!aj || typeof aj !== 'object') return null;
    var id = String(aj.id || '').toLowerCase();
    if (!IDS.test(id)) return null;
    var vel = entero(aj.vel, 1, 20), z = entero(aj.z, 0, 4), vz = entero(aj.vz, 1, 2);
    if (vel !== vel || z !== z || vz !== vz) return null;   // NaN = fuera de rango
    var izq = aj.mano === 'i', vis = !!aj.vis && id !== 'bv' && id !== 'ning';
    var c = 'IK' + (izq ? 3 : 2) + '-' + id + '-' + bit(vis) + '-' + [aj.tg, aj.ca, aj.osc, aj.gr, aj.pas, aj.bar].map(bit).join('') +
      (vel !== null ? '-' + vel : '') + (izq ? '-i' : '') + (z !== null ? '-z' + z : '') + (aj.fz ? '-f' : '') + (vz !== null ? '-v' + vz : '');
    return RE_SUELTO.test(c) ? c : null;
  }
  A.codigo = function (aj) { return arguments.length ? escribir(aj) : (A.perfil && A.perfil.codigo ? A.perfil.codigo : null); };
  A.etiqueta = function () { return A.perfil && PRESETS[A.perfil.id] ? PRESETS[A.perfil.id].t : ''; };
  A.presets = PRESETS;
  A.libreria = '1.4';
  A.importarArchivo = function (f) { return f.text().then(A.importar); };
  A.borrar = function () { A.perfil = null; A.origen = null; try { w.localStorage.removeItem(CLAVE); } catch (e) {} aplicar(); };
  try { w.localStorage.removeItem('argira-perfil'); } catch (e) {}   // copia compartida de versiones anteriores: ya no se lee
  var g = leerLS(); if (valido(g)) { A.perfil = g; A.origen = 'local'; }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', aplicar); else aplicar();
  w.Argira = A;
  d.addEventListener('argira:ext', function (e) {
    var t = e && e.detail;
    if (typeof t !== 'string') return;
    if (t === '') { if (A.origen === 'extension') { A.perfil = null; A.origen = null; aplicar(); } return; }
    A.importar(t, true);
  });
  try { d.dispatchEvent(new w.CustomEvent('argira:hola')); } catch (e) {}
})(window, document);
