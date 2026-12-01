# Bucle

Crea GIFs, video‑GIFs (MP4) y stickers animados para WhatsApp (WebP 512×512, ≤ 500 KB) y Telegram (WEBM VP9, ≤ 3 s, ≤ 256 KB) desde fotos, videos, la cámara, un GIF existente, texto o un enlace. Todo el procesado ocurre en el navegador.

## Archivos

- `src/bucle.html` — la app (HTML, CSS y JS en un solo archivo, sin dependencias). Es el mismo contenido que se publica como Artifact en claude.ai.
- `index.html` — página completa generada con `node build.mjs`. No la edites a mano.
- `api/fetch.mjs` — función de Vercel que trae el video de un enlace (`/api/fetch?url=…`). Si el enlace es una página (Giphy, Tenor, Imgur…), busca el video en sus etiquetas `og:video`/`og:image`. Solo devuelve `video/*` o `image/*`, hasta 60 MB, y rechaza direcciones privadas o locales.

## Enlaces

- Dentro de claude.ai la página no puede conectarse a otros sitios, así que «Enlace» solo funciona en la versión desplegada en Vercel.
- YouTube, TikTok, Instagram y Facebook no permiten descargar sus videos desde otras apps; hay que guardarlos primero y usar «Video».

## Desplegar en Vercel

1. `node build.mjs`
2. Crea un proyecto en Vercel con **Root Directory** `apps/bucle` y sin framework ni comando de build.
3. Vercel sirve `index.html` y publica `api/fetch.mjs` como función.

## Despliegue actual

Publicado en Vercel (proyecto `bucle`) por subida directa, porque Vercel no tiene acceso a GitHub en esta cuenta. Se suben los archivos de `deploy/` más `api/fetch.mjs`: `deploy/api/page.mjs` sirve `index.html` desde una versión fija (commit) del repositorio público. Al cambiar la app, actualiza `COMMIT` en ese archivo y vuelve a desplegar.
