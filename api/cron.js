/* Se ejecuta cada minuto (lo llama cron-job.org con una clave secreta): envía los avisos que toquen. */
var crypto = require('crypto'), h = require('../lib/http'), r = require('../lib/redis'), av = require('../lib/avisos'), push = require('../lib/push'), correo = require('../lib/correo');
function autorizado(req) {
  var esperado = process.env.CRON_SECRET; if (!esperado || esperado.length < 16) return false;
  var dado = String(req.headers.authorization || '').replace(/^Bearer /, '');
  var a = Buffer.from(dado), b = Buffer.from(esperado); return a.length === b.length && crypto.timingSafeEqual(a, b);
}
module.exports = async function (req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') return h.responder(res, 405, { error: 'metodo' });
  if (!autorizado(req)) return h.responder(res, 401, { error: 'no_autorizado' });
  var ahora = Date.now(), tot = { revisados: 0, push: 0, correos: 0, errores: 0 };
  try {
    var cerrojo = await r.cmd(['SET', 'sc:lock', '1', 'NX', 'EX', '55']);
    if (cerrojo !== 'OK') return h.responder(res, 200, { omitido: true });
    try {
      var ids = await r.cmd(['ZRANGEBYSCORE', 'sc:due', '-inf', String(ahora), 'LIMIT', '0', '200']);
      var deps = { redis: r, push: push.enviar, correo: correo.enviar };
      for (var i = 0; i < ids.length; i += 10) {
        await Promise.all(ids.slice(i, i + 10).map(function (id) {
          return av.procesar(id, ahora, deps).then(function (x) { tot.revisados++; tot.push += x.push; tot.correos += x.correo; }, function () { tot.errores++; console.error('cron: error procesando un usuario'); });
        }));
      }
    } finally { await r.cmd(['DEL', 'sc:lock']).catch(function () {}); }
    return h.responder(res, 200, tot);
  } catch (e) { console.error('cron: fallo del almacenamiento: ' + String(e && e.message).slice(0, 120)); return h.responder(res, 502, { error: 'almacen', motivo: String(e && e.message).slice(0, 60) }); }
};
