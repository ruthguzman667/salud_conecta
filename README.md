# Salud Conecta – MVP

Aplicación web de recordatorios de medicamentos y controles, con aviso a un cuidador.
Es un proyecto estático: HTML, CSS y JavaScript, sin servidor. Los datos se guardan en el navegador (localStorage).

## Archivos
- `index.html`  → estructura de la aplicación
- `app.js`      → funcionamiento (recordatorios, datos, avisos)
- `styles.css`  → estilos (colores, tamaños, modo oscuro)
- `manifest.webmanifest` e `icons/` → permiten instalarla en el celular
- `sw.js` → permite abrirla sin conexión
- `vercel.json` → configuración de Vercel

## Probar en el computador
1. Abrir la carpeta en Visual Studio Code.
2. Instalar la extensión "Live Server" y hacer clic en "Go Live" (o ejecutar `npx serve .` en la terminal).

## Publicar en Vercel
Ver los pasos en la conversación: subir a GitHub e importar el repositorio en vercel.com (sin comandos de compilación).

## Versión 2 (cambios respecto a la primera versión del MVP)
- Editar medicamentos y controles desde la pestaña Hoy, y confirmación antes de quitarlos.
- Sonido del recordatorio prolongado (se repite cerca de un minuto), con alerta visual intermitente y parpadeo del título de la pestaña.
- Desbloqueo del audio al primer toque (mejora para iPhone) y aviso para subir el volumen.
- Correo opcional en el registro.
- Sugerencias de nombres de medicamentos al escribir.
- Aviso de control médico: una ventana 1 hora antes de la cita.
- Botón y guía para instalar la aplicación (Android, computador e iPhone).
- Pantalla Prueba: separa las confirmaciones a tiempo de las confirmadas después del aviso, y los cronómetros empiezan al tocar el primer campo.
- Íconos nuevos con el logo de la aplicación.
- Aviso por correo al cuidador: si el contacto del cuidador es un correo, se envía solo cuando pasa el tiempo de espera sin confirmar. Solo funciona con la aplicación abierta. Con un número de teléfono, el aviso de WhatsApp se abre listo para enviar. El correo no incluye el nombre del medicamento.

## Versión 3: avisos con la aplicación cerrada (servidor + notificaciones push)
Con la pantalla apagada o la app cerrada, el navegador detiene el reloj interno de la página. Por eso la versión 3 añade un servidor mínimo (todo en planes gratuitos):
- **Vercel** (funciones en `api/`): guarda el horario, envía las notificaciones y el correo.
- **Upstash Redis**: guarda los horarios (se borran al desactivar los avisos o tras 60 días sin usar la app).
- **cron-job.org**: llama cada minuto a `/api/cron` con una clave secreta, porque las tareas programadas del plan gratuito de Vercel solo corren una vez al día.
- **EmailJS**: correo al cuidador (sin el nombre del medicamento).
- Notificaciones **Web Push** (claves VAPID). En iPhone solo funcionan con la app instalada en la pantalla de inicio.

Archivos: `api/` (puntos de entrada), `lib/` (lógica: calendario, validación, Redis, push, correo), `tools/generar-vapid.js` (genera las claves), `package.json` (dependencia `web-push`).

### Variables de entorno (Vercel > Project > Settings > Environment Variables, luego volver a desplegar)
Ver `.env.example`. Nunca subir claves a GitHub.

### Puesta en marcha
1. EmailJS > Account > Security: activar las llamadas desde aplicaciones que no son navegador.
2. Crear una base de datos gratuita en Upstash Redis y copiar `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN`.
3. En su computador: `node tools/generar-vapid.js` (genera `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` y `CRON_SECRET`).
4. Crear todas las variables en Vercel y volver a desplegar.
5. En cron-job.org crear una tarea: dirección `https://<su-dominio>/api/cron`, cada minuto, con la cabecera `Authorization: Bearer <CRON_SECRET>`.
6. En la app: pestaña Cuidador > Avisos con la aplicación cerrada > aceptar > Activar avisos > Enviar notificación de prueba.

### Límites conocidos
- El sonido es el de la notificación del sistema (no la alarma larga). El servidor repite el aviso cada 3 minutos durante el tiempo de espera.
- Posponer en la app no pausa las notificaciones del servidor.
- Si el celular está sin internet cuando confirma una toma, el servidor puede avisar al cuidador antes de recibir la confirmación.
- Los límites de frecuencia de las funciones viven en memoria (mejor esfuerzo). Cualquiera que conozca el identificador aleatorio de un dispositivo puede modificar sus datos: es un MVP sin cuentas.
- Notificaciones push en iPhone: dependen de iOS 16.4 o superior y de que la app esté instalada.

## Correo al cuidador desde el navegador (si no se activan los avisos del servidor)
La función `api/enviar.js` envía el correo cuando el cuidador tiene un correo y la app está abierta. Usa las mismas variables de EmailJS.
