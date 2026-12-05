/* Validación de lo que envía la aplicación al servidor. Devuelve null si algo no cumple. */
var correo = require('./correo');
var RE_ID = /^[a-f0-9]{32}$/;
var RE_HM = /^([01]\d|2[0-3]):[0-5]\d$/;
var RE_FECHA = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
var RE_CLAVE_TOMA = /^\d{4}-\d{2}-\d{2}\|[a-z0-9]{3,12}\|([01]\d|2[0-3]):[0-5]\d$/;
var RE_TEXTO = /^[\p{L}\p{N} .,'()\-+\/%:;]{1,80}$/u;
var RE_ID_CORTO = /^[a-z0-9]{3,12}$/;
var RE_B64 = /^[A-Za-z0-9_\-+\/=]{8,200}$/;
function txt(v, max) { var t = correo.limpiar(v); return (t.length >= 1 && t.length <= max && RE_TEXTO.test(t)) ? t : null; }
function esId(id) { return typeof id === 'string' && RE_ID.test(id); }

function contacto(c) {
  c = correo.limpiar(c); if (!c) return '';
  if (correo.esCorreo(c)) return c.toLowerCase();
  return /^[+\d][\d ()\-]{6,18}$/.test(c) ? c : null;
}
function suscripcion(s) {
  if (!s) return undefined;
  if (typeof s !== 'object' || typeof s.endpoint !== 'string' || s.endpoint.length > 600 || s.endpoint.indexOf('https://') !== 0 || !s.keys || !RE_B64.test(s.keys.p256dh || '') || !RE_B64.test(s.keys.auth || '')) return null;
  return { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } };
}
function validarSync(b) {
  if (!b || typeof b !== 'object' || !esId(b.id)) return null;
  var tz = Number(b.tz), grace = Number(b.grace);
  if (!(Number.isInteger(tz) && tz >= -840 && tz <= 840)) return null;
  if ([5, 10, 15, 30].indexOf(grace) < 0) return null;
  var paciente = correo.limpiar(b.paciente); if (!correo.RE_NOMBRE.test(paciente)) return null;
  var cuid = null;
  if (b.caregiver) {
    var nom = correo.limpiar(b.caregiver.name), con = contacto(b.caregiver.contact);
    if (con === null || (nom && !correo.RE_NOMBRE.test(nom))) return null;
    cuid = { name: nom, contact: con };
  }
  if (!Array.isArray(b.meds) || b.meds.length > 20 || !Array.isArray(b.appts) || b.appts.length > 30 || !Array.isArray(b.done) || b.done.length > 300) return null;
  var meds = [], appts = [], done = [];
  for (var i = 0; i < b.meds.length; i++) {
    var m = b.meds[i], t = []; if (!m || !RE_ID_CORTO.test(m.id || '')) return null;
    var nombre = txt(m.name, 60), dosis = m.dose ? txt(m.dose, 60) : '';
    if (!nombre || dosis === null || !Array.isArray(m.times) || m.times.length < 1 || m.times.length > 8) return null;
    for (var j = 0; j < m.times.length; j++) { if (!RE_HM.test(m.times[j])) return null; t.push(m.times[j]); }
    var cr = (m.created === null || m.created === undefined) ? 0 : Number(m.created); if (!Number.isFinite(cr) || cr < 0) return null;
    meds.push({ id: m.id, name: nombre, dose: dosis, times: t, created: cr });
  }
  for (var k = 0; k < b.appts.length; k++) {
    var a = b.appts[k]; if (!a || !RE_ID_CORTO.test(a.id || '') || !RE_FECHA.test(a.date || '') || !RE_HM.test(a.time || '')) return null;
    var titulo = txt(a.title, 80), lugar = a.place ? txt(a.place, 80) : ''; if (!titulo || lugar === null) return null;
    appts.push({ id: a.id, title: titulo, date: a.date, time: a.time, place: lugar });
  }
  for (var d = 0; d < b.done.length; d++) { if (typeof b.done[d] !== 'string' || !RE_CLAVE_TOMA.test(b.done[d])) return null; done.push(b.done[d]); }
  var sub = suscripcion(b.sub); if (sub === null) return null;
  var since = (b.since === undefined || b.since === null) ? 0 : Number(b.since); if (!Number.isFinite(since) || since < 0 || since > Date.now() + 86400000) return null;
  return { id: b.id, cfg: { tz: tz, grace: grace, paciente: paciente, caregiver: cuid, meds: meds, appts: appts, since: since }, done: done, sub: sub };
}
module.exports = { esId: esId, validarSync: validarSync, RE_CLAVE_TOMA: RE_CLAVE_TOMA, suscripcion: suscripcion, contacto: contacto };
