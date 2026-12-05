/* Envía una notificación de prueba a este dispositivo 6 segundos después, para poder bloquear la pantalla y comprobar. */
var h = require('../lib/http'), r = require('../lib/redis'), v = require('../lib/validar'), push = require('../lib/push');
var porId = h.limitador(10 * 60000, 5), ESPERA_MS = 6000;
module.exports = async function (req, res) {
  if (!h.entradaPost(req, res)) return;
  var b = req.body || {}; if (!v.esId(b.id)) return h.responder(res, 400, { error: 'datos' });
  if (porId(b.id)) return h.responder(res, 429, { error: 'limite' });
  try {
    var txt = await r.cmd(['HGET', 'sc:u:' + b.id, 'sub']); if (!txt) return h.responder(res, 404, { error: 'sin_suscripcion' });
    var sub = JSON.parse(txt);
    await new Promise(function (ok) { setTimeout(ok, module.exports._espera === undefined ? ESPERA_MS : module.exports._espera); });
    var x = await push.enviar(sub, { title: 'Prueba de Salud Conecta', body: 'Si ve este aviso, las notificaciones funcionan.', tag: 'prueba', url: '/', renotify: true });
    return h.responder(res, x.ok ? 200 : 502, x.ok ? { ok: true } : { error: x.gone ? 'suscripcion_vencida' : 'proveedor' });
  } catch (e) { console.error('probar: fallo'); return h.responder(res, 502, { error: 'almacen' }); }
};
