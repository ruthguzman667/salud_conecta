/* Procesa los avisos pendientes de un usuario: recordatorios push, avisos de citas y correo al cuidador. */
var agenda = require('./agenda'), correo = require('./correo');
var DIAS3 = 3 * 86400000;
function aSet(txt) { var s = {}; try { (JSON.parse(txt || '[]')).forEach(function (k) { s[k] = 1; }); } catch (e) {} return s; }
function primera(t) { return String(t || '').trim().split(/\s+/)[0]; }
function podar(sent, ahora) {
  Object.keys(sent).forEach(function (k) { var v = sent[k], t = (v && typeof v === 'object') ? v.t : v; if (typeof t !== 'number' || t < ahora - DIAS3) delete sent[k]; });
}
/* deps: { redis: {cmd,pipe,objeto}, push(sub,carga)->{ok,gone}, correo(params)->{ok} } */
async function procesar(id, ahora, deps) {
  var llave = 'sc:u:' + id, r = deps.redis, res = { push: 0, correo: 0 };
  var h = r.objeto(await r.cmd(['HGETALL', llave]));
  if (!h.cfg) { await r.cmd(['ZREM', 'sc:due', id]); return res; }
  var cfg = JSON.parse(h.cfg), done = aSet(h.done), sent = {}, sub = null, fallo = false, subGone = false;
  try { sent = JSON.parse(h.sent || '{}'); } catch (e) {}
  try { sub = h.sub ? JSON.parse(h.sub) : null; } catch (e) {}
  var p = agenda.pendientes(cfg, ahora, done, sent);
  p.omitidos.forEach(function (e) { sent[e.id] = ahora; });
  for (var i = 0; i < p.enviar.length; i++) {
    var e = p.enviar[i];
    if (e.tipo === 'push' || e.tipo === 'cita') {
      if (!sub) { sent[e.id] = ahora; continue; }
      var carga = e.tipo === 'push'
        ? { title: 'Es hora de su medicamento', body: e.med.name + (e.med.dose ? ' (' + e.med.dose + ')' : '') + ' de las ' + agenda.horaBonita(e.hm), tag: e.key, url: '/?dose=' + encodeURIComponent(e.key), renotify: true }
        : { title: 'Tiene un control médico', body: e.cita.title + ' a las ' + agenda.horaBonita(e.cita.time) + (e.cita.place ? ' · ' + e.cita.place : ''), tag: 'cita:' + e.cita.id, url: '/', renotify: false };
      var x = await deps.push(sub, carga);
      if (x.ok) { sent[e.id] = ahora; res.push++; } else if (x.gone) { subGone = true; sub = null; sent[e.id] = ahora; } else fallo = true;
    } else if (e.tipo === 'alerta') {
      var cg = cfg.caregiver || {}, c = cg.contact;
      if (c && correo.esCorreo(c)) {
        var params = correo.validar({ to_email: c, cuidador: primera(cg.name) || 'familiar', paciente: primera(cfg.paciente) || 'su familiar', hora: agenda.horaBonita(e.hm), minutos: Math.max(1, Math.round((ahora - e.due) / 60000)) });
        if (!params) { sent[e.id] = ahora; continue; }
        var y = await deps.correo(params);
        if (y.ok) { sent[e.id] = ahora; res.correo++; }
        else { var n = ((sent[e.id + '!'] && sent[e.id + '!'].n) || 0) + 1; sent[e.id + '!'] = { n: n, t: ahora }; if (n >= 3) sent[e.id] = ahora; else fallo = true; }
      } else {
        if (sub) { var z = await deps.push(sub, { title: 'No confirmó su medicamento', body: 'Avise a su cuidador desde la aplicación.', tag: e.key + '#a', url: '/?dose=' + encodeURIComponent(e.key), renotify: true }); if (z.gone) { subGone = true; sub = null; } }
        sent[e.id] = ahora;
      }
    }
  }
  podar(sent, ahora);
  var prox = fallo ? ahora + 60000 : agenda.siguiente(cfg, ahora, done, sent);
  var cmds = [['HSET', llave, 'sent', JSON.stringify(sent)], ['ZADD', 'sc:due', String(prox), id]];
  if (subGone) cmds.push(['HDEL', llave, 'sub']);
  await r.pipe(cmds);
  return res;
}
module.exports = { procesar: procesar, aSet: aSet };
