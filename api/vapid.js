/* Entrega la clave pública VAPID (es pública por diseño) para suscribirse a las notificaciones. */
var h = require('../lib/http');
module.exports = function (req, res) {
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return h.responder(res, 405, { error: 'metodo' }); }
  var k = process.env.VAPID_PUBLIC_KEY; if (!k) return h.responder(res, 500, { error: 'config' });
  return h.responder(res, 200, { key: k });
};
