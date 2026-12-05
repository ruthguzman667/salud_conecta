/* Genera las claves necesarias para las notificaciones push y el cron. Se ejecuta en su computador:
     node tools/generar-vapid.js
   Copie los valores a las variables de entorno de Vercel. NO los pegue en el código, en GitHub ni en chats. */
const crypto = require('crypto');
const par = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const jwk = par.privateKey.export({ format: 'jwk' });
const b64u = (b) => Buffer.from(b).toString('base64url');
const publica = b64u(Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, 'base64url'), Buffer.from(jwk.y, 'base64url')]));
console.log('VAPID_PUBLIC_KEY=' + publica);
console.log('VAPID_PRIVATE_KEY=' + jwk.d);
console.log('CRON_SECRET=' + crypto.randomBytes(24).toString('base64url'));
console.log('\nGuarde estos tres valores en Vercel (Settings > Environment Variables). La clave privada y CRON_SECRET son secretas.');
