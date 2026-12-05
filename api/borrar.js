/* Borra del servidor todo lo guardado de este usuario (horarios, cuidador y suscripción). */
var h = require('../lib/http'), r = require('../lib/redis'), v = require('../lib/validar');
var porIp = h.limitador(10 * 60000, 30);
module.exports = async function (req, res) {
  if (!h.entradaPost(req, res)) return;
  var b = req.body || {}; if (!v.esId(b.id)) return h.responder(res, 400, { error: 'datos' });
  if (porIp(h.ipDe(req))) return h.responder(res, 429, { error: 'limite' });
  try { await r.pipe([['DEL', 'sc:u:' + b.id], ['ZREM', 'sc:due', b.id]]); return h.responder(res, 200, { ok: true }); }
  catch (e) { console.error('borrar: fallo del almacenamiento'); return h.responder(res, 502, { error: 'almacen' }); }
};
