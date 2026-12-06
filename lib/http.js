/* Utilidades comunes de las funciones de servidor. */
function responder(res, codigo, obj) { res.statusCode = codigo; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(obj)); }
function origenValido(req) {
  var o = req.headers.origin || '', h = req.headers.host || '';
  if (!o || !h) return false;
  try { return new URL(o).host === h; } catch (e) { return false; }
}
function ipDe(req) { return String(req.headers['x-forwarded-for'] || (req.socket && req.socket.remoteAddress) || 'desconocida').split(',')[0].trim(); }
/* Límite de frecuencia en memoria de la instancia (mejor esfuerzo, sin base de datos). */
function limitador(ventanaMs, max) {
  var m = new Map();
  function f(clave) {
    var ahora = Date.now(), l = m.get(clave) || [];
    while (l.length && ahora - l[0] > ventanaMs) l.shift();
    if (l.length >= max) { m.set(clave, l); return true; }
    l.push(ahora); m.set(clave, l); if (m.size > 5000) m.clear(); return false;
  }
  f.reset = function () { m.clear(); };
  return f;
}
/* Verificaciones comunes de un POST desde la propia página. */
function entradaPost(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); responder(res, 405, { error: 'metodo' }); return false; }
  if (!origenValido(req)) { responder(res, 403, { error: 'origen' }); return false; }
  if (String(req.headers['content-type'] || '').indexOf('application/json') !== 0) { responder(res, 415, { error: 'tipo' }); return false; }
  return true;
}
module.exports = { responder: responder, origenValido: origenValido, ipDe: ipDe, limitador: limitador, entradaPost: entradaPost };
