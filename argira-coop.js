/*! argira-coop.js v1.2 · Cooperación con perfiles de acceso Argira.
 * Una web que lo incluye puede saber qué necesita la persona (perfil importado) y qué sabe hacer ella misma
 * (<meta name="perfil-soporta" content="tg,ca,gr,...">). Todo es LOCAL: no hace peticiones de red, no envía nada.
 * Uso:  <meta name="perfil-soporta" content="tg,ca,gr">  <script src="argira-coop.js" defer> (y su cierre)
 * API:  Argira.perfil            → {id, baja_vision, necesita:[…], mano} o null
 *       Argira.necesita('pas')   → true/false
 *       Argira.soporta('pas')    → true/false (según el meta de la página)
 *       Argira.falta()           → lo que la persona necesita y esta web no traduce (para el aviso «no disponible aquí»)
 *       Argira.importar(texto)   → {ok:true,…} | {ok:false,error}  (texto JSON de perfil-argira.json)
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
  // Se reconstruye desde el código IK2/IK3 (lo que manda); la lista «necesita» del archivo solo es informativa.
  function desdeCodigo(c) {
    var m = /IK([123])-(man|tac|pul|mir|voz|uno|ning|bv)-([01])-([01]{6})(?:-([1-9]|1\d|20)(?!\d))?(?:-([id])(?![a-z0-9]))?(?:-z([0-4])(?![a-z0-9]))?(?:-(f)(?![a-z0-9]))?(?:-v([12])(?![a-z0-9]))?/i.exec(String(c || ''));
    if (!m) return null;
    var id = m[2].toLowerCase(), n = [], i;
    for (i = 0; i < 6; i++) if (m[4][i] === '1' && BITS[i] !== 'osc') n.push(BITS[i]);
    if (id === 'mir') n.push('mir');
    if (m[8]) n.push('fz');
    var mano = m[1] === '3' && m[6] && m[6].toLowerCase() === 'i' ? 'i' : 'd';
    if (mano === 'i') n.push('mano-i');
    if (m[9]) n.push('vz');
    return { id: id, baja_vision: m[3] === '1' && id !== 'bv' && id !== 'ning', necesita: n, mano: mano };
  }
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
  A.importar = function (texto, desdeExt) {
    if (String(texto).length > 20000) return { ok: false, error: 'demasiado-grande' };
    var o; try { o = JSON.parse(texto); } catch (e) { return { ok: false, error: 'no-json' }; }
    if (!o || o.formato !== 'argira-perfil' || o.version !== 1 || typeof o.codigo !== 'string') return { ok: false, error: 'formato' };
    var p = desdeCodigo(o.codigo);
    if (!p) return { ok: false, error: 'codigo' };
    if (desdeExt) { if (A.perfil && A.origen === 'local') return { ok: false, error: 'ya-hay-perfil' }; A.perfil = p; A.origen = 'extension'; }
    else { A.perfil = p; A.origen = 'local'; guardar(p); }
    aplicar();
    return { ok: true, perfil: p, falta: A.falta() };
  };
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
