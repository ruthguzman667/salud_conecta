/* Función de servidor (Vercel) que envía el aviso por correo al cuidador.
   Las claves de EmailJS viven SOLO en variables de entorno de Vercel; nunca en el navegador ni en GitHub.
   Variables: EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, EMAILJS_PUBLIC_KEY, EMAILJS_PRIVATE_KEY.
   Requiere activar "API para aplicaciones que no son navegador" en EmailJS > Account > Security. */

var EMAILJS_URL = 'https://api.emailjs.com/api/v1.0/email/send';
var LIMITES = { ipVentanaMs: 10 * 60 * 1000, ipMax: 5, globalVentanaMs: 60 * 60 * 1000, globalMax: 30, destinoVentanaMs: 24 * 60 * 60 * 1000, destinoMax: 4 };
var registro = { ip: new Map(), destino: new Map(), global: [] }; // memoria de la instancia: límite de mejor esfuerzo

function podar(lista, ahora, ventana) { while (lista.length && ahora - lista[0] > ventana) lista.shift(); return lista; }
function excede(mapa, clave, ahora, ventana, max) {
  var l = podar(mapa.get(clave) || [], ahora, ventana);
  if (l.length >= max) { mapa.set(clave, l); return true; }
  l.push(ahora); mapa.set(clave, l); return false;
}
function responder(res, codigo, obj) { res.statusCode = codigo; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(obj)); }

var RE_CORREO = /^[A-Za-z0-9._%+\-]+@[A-Za-z0-9\-]+(\.[A-Za-z0-9\-]+)*\.[A-Za-z]{2,}$/;
var RE_NOMBRE = /^(?!.*\p{L}\.\p{L})[\p{L}\p{N} .,'()\-]{1,40}$/u; // sin 'palabra.palabra' para que no parezca un enlace
var RE_HORA = /^\d{1,2}:\d{2}(\s?[apAP]\.?\s?[mM]\.?)?$/;

function limpiar(v) { return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : ''; }

function validar(b) {
  if (!b || typeof b !== 'object') return null;
  var correo = limpiar(b.to_email).toLowerCase(), cuidador = limpiar(b.cuidador), paciente = limpiar(b.paciente), hora = limpiar(b.hora);
  var min = Number(b.minutos);
  if (!(correo.length <= 80 && RE_CORREO.test(correo))) return null;
  if (!RE_NOMBRE.test(cuidador) || !RE_NOMBRE.test(paciente)) return null;
  if (!(hora.length <= 14 && RE_HORA.test(hora))) return null;
  if (!(Number.isInteger(min) && min >= 1 && min <= 1440)) return null;
  return { to_email: correo, cuidador: cuidador, paciente: paciente, hora: hora.replace(/\.$/, ''), minutos: String(min) };
}

function origenValido(req) {
  var o = req.headers.origin || '', h = req.headers.host || '';
  if (!o || !h) return false;
  try { return new URL(o).host === h; } catch (e) { return false; }
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return responder(res, 405, { error: 'metodo' }); }
  if (!origenValido(req)) return responder(res, 403, { error: 'origen' });
  var tipo = String(req.headers['content-type'] || '');
  if (tipo.indexOf('application/json') !== 0) return responder(res, 415, { error: 'tipo' });

  var cfg = { s: process.env.EMAILJS_SERVICE_ID, t: process.env.EMAILJS_TEMPLATE_ID, u: process.env.EMAILJS_PUBLIC_KEY, p: process.env.EMAILJS_PRIVATE_KEY };
  if (!cfg.s || !cfg.t || !cfg.u || !cfg.p) { console.error('enviar: faltan variables de entorno'); return responder(res, 500, { error: 'config' }); }

  var datos = validar(req.body);
  if (!datos) return responder(res, 400, { error: 'datos' });

  var ahora = Date.now();
  var ip = String(req.headers['x-forwarded-for'] || (req.socket && req.socket.remoteAddress) || 'desconocida').split(',')[0].trim();
  podar(registro.global, ahora, LIMITES.globalVentanaMs);
  if (registro.global.length >= LIMITES.globalMax || excede(registro.ip, ip, ahora, LIMITES.ipVentanaMs, LIMITES.ipMax) || excede(registro.destino, datos.to_email, ahora, LIMITES.destinoVentanaMs, LIMITES.destinoMax)) {
    res.setHeader('Retry-After', '600'); return responder(res, 429, { error: 'limite' });
  }
  registro.global.push(ahora);

  var ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, 8000);
  try {
    var r = await fetch(EMAILJS_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctl.signal,
      body: JSON.stringify({ service_id: cfg.s, template_id: cfg.t, user_id: cfg.u, accessToken: cfg.p, template_params: datos }) });
    if (!r.ok) { console.error('enviar: EmailJS respondió ' + r.status); return responder(res, 502, { error: 'proveedor' }); }
    return responder(res, 200, { ok: true });
  } catch (e) {
    console.error('enviar: fallo de red o tiempo agotado'); return responder(res, 502, { error: 'proveedor' });
  } finally { clearTimeout(timer); }
};
module.exports._validar = validar; module.exports._reset = function () { registro.ip.clear(); registro.destino.clear(); registro.global.length = 0; };
