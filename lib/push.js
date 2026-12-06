/* Envío de notificaciones push (Web Push con claves VAPID). La librería 'web-push' se instala al desplegar. */
var impl = null;
function usar(f) { impl = f; } // solo para pruebas
function claves() {
  var pub = process.env.VAPID_PUBLIC_KEY, priv = process.env.VAPID_PRIVATE_KEY;
  return (pub && priv) ? { pub: pub, priv: priv, asunto: process.env.VAPID_SUBJECT || 'https://saludconecta-eta.vercel.app' } : null;
}
/* Devuelve { ok, gone }: gone = la suscripción ya no existe y debe borrarse. */
async function enviar(sub, carga) {
  var k = claves(); if (!k) { console.error('push: faltan claves VAPID'); return { ok: false }; }
  try {
    if (impl) await impl(sub, JSON.stringify(carga), k);
    else { var wp = require('web-push'); wp.setVapidDetails(k.asunto, k.pub, k.priv); await wp.sendNotification(sub, JSON.stringify(carga), { TTL: 600, urgency: 'high' }); }
    return { ok: true };
  } catch (e) {
    var s = e && e.statusCode;
    if (s === 404 || s === 410) return { ok: false, gone: true };
    console.error('push: error ' + (s || 'red')); return { ok: false };
  }
}
module.exports = { enviar: enviar, usar: usar, claves: claves };
