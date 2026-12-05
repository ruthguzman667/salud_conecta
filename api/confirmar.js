/* Marca una toma como confirmada para que no se envíen más avisos ni se alerte al cuidador. */
var h = require('../lib/http'), r = require('../lib/redis'), v = require('../lib/validar'), av = require('../lib/avisos');
var porIp = h.limitador(10 * 60000, 120);
module.exports = async function (req, res) {
  if (!h.entradaPost(req, res)) return;
  var b = req.body || {}; if (!v.esId(b.id) || typeof b.key !== 'string' || !v.RE_CLAVE_TOMA.test(b.key)) return h.responder(res, 400, { error: 'datos' });
  if (porIp(h.ipDe(req))) return h.responder(res, 429, { error: 'limite' });
  try {
    var llave = 'sc:u:' + b.id, x = await r.pipe([['HGET', llave, 'cfg'], ['HGET', llave, 'done']]);
    if (!x[0]) return h.responder(res, 404, { error: 'sin_datos' });
    var lista = Object.keys(av.aSet(x[1])); if (lista.indexOf(b.key) < 0) lista.push(b.key);
    lista = lista.slice(-300);
    await r.cmd(['HSET', llave, 'done', JSON.stringify(lista)]);
    return h.responder(res, 200, { ok: true });
  } catch (e) { console.error('confirmar: fallo del almacenamiento'); return h.responder(res, 502, { error: 'almacen' }); }
};
