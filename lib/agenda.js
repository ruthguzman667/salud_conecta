/* Calendario de avisos (funciones puras, sin red). Las horas del usuario se interpretan con su desfase horario (tz, en minutos). */
var REPETIR_MS = 3 * 60000, MAX_PUSH = 4, OBSOLETO_MS = 2 * 3600000, CITA_ANTES_MS = 3600000, CITA_DESPUES_MS = 1800000, REFRESCO_MS = 6 * 3600000;
function p2(n) { return (n < 10 ? '0' : '') + n; }
function fechaLocal(ts, tz) { var d = new Date(ts + tz * 60000); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() }; }
function sumarDias(f, n) { var d = new Date(Date.UTC(f.y, f.m - 1, f.d + n)); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() }; }
function clave(f) { return f.y + '-' + p2(f.m) + '-' + p2(f.d); }
function utcDe(fecha, hm, tz) { var a = fecha.split('-').map(Number), h = hm.split(':').map(Number); return Date.UTC(a[0], a[1] - 1, a[2], h[0], h[1]) - tz * 60000; }
function horaBonita(hm) { var a = hm.split(':').map(Number), h = a[0]; return (h % 12 === 0 ? 12 : h % 12) + ':' + p2(a[1]) + ' ' + (h >= 12 ? 'p. m.' : 'a. m.'); }

/* Todos los avisos posibles alrededor de 'ahora' (ayer, hoy y mañana en la hora local del usuario). */
function eventos(cfg, ahora) {
  var out = [], hoy = fechaLocal(ahora, cfg.tz), graceMs = cfg.grace * 60000;
  [-1, 0, 1].forEach(function (off) {
    var f = clave(sumarDias(hoy, off));
    (cfg.meds || []).forEach(function (m) {
      (m.times || []).forEach(function (t) {
        var due = utcDe(f, t, cfg.tz); if ((m.created && due < m.created) || (cfg.since && due < cfg.since)) return;
        var key = f + '|' + m.id + '|' + t;
        for (var k = 0; k < MAX_PUSH; k++) { var at = due + k * REPETIR_MS; if (at >= due + graceMs) break; out.push({ id: key + '#p' + k, at: at, tipo: 'push', key: key, med: m, due: due, hm: t }); }
        out.push({ id: key + '#a', at: due + graceMs, tipo: 'alerta', key: key, med: m, due: due, hm: t });
      });
    });
    (cfg.appts || []).forEach(function (a) {
      if (a.date !== f) return; var t = utcDe(a.date, a.time, cfg.tz); if (cfg.since && t < cfg.since) return;
      out.push({ id: 'cita:' + a.id + ':' + a.date + '#p', at: t - CITA_ANTES_MS, tipo: 'cita', cita: a, start: t });
    });
  });
  return out;
}

/* Avisos que toca enviar ya (no enviados antes, no obsoletos, tomas no confirmadas). Solo el último recordatorio de cada toma. */
function pendientes(cfg, ahora, done, sent) {
  var graceMs = cfg.grace * 60000, lista = [], ultimoPush = {}, descartar = [];
  eventos(cfg, ahora).forEach(function (e) {
    if (sent[e.id] || e.at > ahora || e.at < ahora - OBSOLETO_MS) return;
    if (e.tipo !== 'cita' && done[e.key]) return;
    if (e.tipo === 'push') {
      if (ahora >= e.due + graceMs) return;
      var previo = ultimoPush[e.key]; if (previo) descartar.push(previo);
      ultimoPush[e.key] = e; return;
    }
    if (e.tipo === 'cita' && ahora >= e.start + CITA_DESPUES_MS) return;
    lista.push(e);
  });
  Object.keys(ultimoPush).forEach(function (k) { lista.push(ultimoPush[k]); });
  return { enviar: lista, omitidos: descartar };
}

/* Próximo instante en que hay algo que hacer (como mucho, dentro de 6 horas para renovar la ventana). */
function siguiente(cfg, ahora, done, sent) {
  var min = ahora + REFRESCO_MS;
  eventos(cfg, ahora).forEach(function (e) {
    if (sent[e.id] || e.at <= ahora) return;
    if (e.tipo !== 'cita' && done[e.key]) return;
    if (e.at < min) min = e.at;
  });
  return min;
}
module.exports = { eventos: eventos, pendientes: pendientes, siguiente: siguiente, horaBonita: horaBonita, fechaLocal: fechaLocal, clave: clave, sumarDias: sumarDias, utcDe: utcDe };
