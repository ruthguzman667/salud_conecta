/* Cliente mínimo de Upstash Redis por HTTP (REST). No usa librerías externas. */
function limpio(v) { return v ? String(v).trim().replace(/^["']+|["']+$/g, '') : v; } // tolera comillas o espacios pegados por error en Vercel
function conf() {
  return { url: limpio(process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL), token: limpio(process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN) };
}
async function llamar(ruta, cuerpo) {
  var c = conf(); if (!c.url || !c.token) throw new Error('redis-config');
  var r = await fetch(c.url.replace(/\/$/, '') + ruta, { method: 'POST', headers: { Authorization: 'Bearer ' + c.token, 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) });
  var j = await r.json().catch(function () { return null; });
  if (!r.ok || !j) throw new Error('redis-http-' + r.status);
  return j;
}
async function cmd(args) { var j = await llamar('', args); if (j.error) throw new Error('redis-error'); return j.result; }
async function pipe(lista) {
  var j = await llamar('/pipeline', lista);
  return j.map(function (x) { if (x.error) throw new Error('redis-error'); return x.result; });
}
function objeto(plano) { var o = {}; for (var i = 0; plano && i < plano.length; i += 2) o[plano[i]] = plano[i + 1]; return o; }
module.exports = { cmd: cmd, pipe: pipe, objeto: objeto };
