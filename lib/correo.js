/* Validación y envío del correo al cuidador (EmailJS, llamada desde el servidor con la clave privada). */
var EMAILJS_URL = 'https://api.emailjs.com/api/v1.0/email/send';
var RE_CORREO = /^[A-Za-z0-9._%+\-]+@[A-Za-z0-9\-]+(\.[A-Za-z0-9\-]+)*\.[A-Za-z]{2,}$/;
var RE_NOMBRE = /^(?!.*\p{L}\.\p{L})[\p{L}\p{N} .,'()\-]{1,40}$/u; // sin 'palabra.palabra' para que no parezca un enlace
var RE_HORA = /^\d{1,2}:\d{2}(\s?[apAP]\.?\s?[mM]\.?)?$/;
function limpiar(v) { return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : ''; }
function esCorreo(c) { c = limpiar(c).toLowerCase(); return c.length <= 80 && RE_CORREO.test(c); }
function validar(b) {
  if (!b || typeof b !== 'object') return null;
  var correo = limpiar(b.to_email).toLowerCase(), cuidador = limpiar(b.cuidador), paciente = limpiar(b.paciente), hora = limpiar(b.hora), min = Number(b.minutos);
  if (!esCorreo(correo)) return null;
  if (!RE_NOMBRE.test(cuidador) || !RE_NOMBRE.test(paciente)) return null;
  if (!(hora.length <= 14 && RE_HORA.test(hora))) return null;
  if (!(Number.isInteger(min) && min >= 1 && min <= 1440)) return null;
  return { to_email: correo, cuidador: cuidador, paciente: paciente, hora: hora.replace(/\.$/, ''), minutos: String(min) };
}
function config() {
  var c = { s: process.env.EMAILJS_SERVICE_ID, t: process.env.EMAILJS_TEMPLATE_ID, u: process.env.EMAILJS_PUBLIC_KEY, p: process.env.EMAILJS_PRIVATE_KEY };
  return (c.s && c.t && c.u && c.p) ? c : null;
}
/* Devuelve { ok, estado }. Nunca incluye datos personales en los registros. */
async function enviar(datos) {
  var c = config(); if (!c) { console.error('correo: faltan variables de entorno'); return { ok: false, estado: 'config' }; }
  var ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, 8000);
  try {
    var r = await fetch(EMAILJS_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctl.signal,
      body: JSON.stringify({ service_id: c.s, template_id: c.t, user_id: c.u, accessToken: c.p, template_params: datos }) });
    if (!r.ok) console.error('correo: EmailJS respondió ' + r.status);
    return { ok: r.ok, estado: r.status };
  } catch (e) { console.error('correo: fallo de red o tiempo agotado'); return { ok: false, estado: 'red' }; }
  finally { clearTimeout(timer); }
}
module.exports = { validar: validar, enviar: enviar, esCorreo: esCorreo, limpiar: limpiar, RE_NOMBRE: RE_NOMBRE, config: config };
