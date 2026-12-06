/* Guarda el horario del usuario en el servidor para que los avisos salgan aunque el celular esté en reposo. */
var h = require('../lib/http'), r = require('../lib/redis'), v = require('../lib/validar'), ag = require('../lib/agenda'), av = require('../lib/avisos');
var porIp = h.limitador(10 * 60000, 120), porId = h.limitador(60 * 60000, 120);
var TTL_DIAS = 60;
module.exports = async function (req, res) {
  if (!h.entradaPost(req, res)) return;
  var d = v.validarSync(req.body); if (!d) return h.responder(res, 400, { error: 'datos' });
  if (porIp(h.ipDe(req)) || porId(d.id)) return h.responder(res, 429, { error: 'limite' });
  try {
    var llave = 'sc:u:' + d.id, ahora = Date.now();
    var sentTxt = await r.cmd(['HGET', llave, 'sent']), sent = {}; try { sent = JSON.parse(sentTxt || '{}'); } catch (e) {}
    var hecho = av.aSet(JSON.stringify(d.done));
    var prox = ag.siguiente(d.cfg, ahora, hecho, sent);
    if (ag.pendientes(d.cfg, ahora, hecho, sent).enviar.length) prox = ahora;
    var campos = ['HSET', llave, 'cfg', JSON.stringify(d.cfg), 'done', JSON.stringify(d.done)];
    if (d.sub) campos.push('sub', JSON.stringify(d.sub));
    await r.pipe([campos, ['EXPIRE', llave, String(TTL_DIAS * 86400)], ['ZADD', 'sc:due', String(prox), d.id]]);
    return h.responder(res, 200, { ok: true });
  } catch (e) { console.error('sync: fallo del almacenamiento'); return h.responder(res, 502, { error: 'almacen' }); }
};
