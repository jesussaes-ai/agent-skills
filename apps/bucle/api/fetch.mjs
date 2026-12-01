// GET /api/fetch?url=<enlace>
// Trae un video, GIF o imagen de un enlace público para que la app pueda convertirlo.
// Si el enlace es una página (Giphy, Tenor, Imgur…), busca el video en sus etiquetas og:video / og:image.
// Solo devuelve video/* o image/*, hasta 60 MB, y rechaza direcciones privadas o locales.
import { lookup } from 'node:dns/promises';
import net from 'node:net';

const MAX_BYTES = 60 * 1024 * 1024;
const MAX_HTML = 2 * 1024 * 1024;
const MAX_REDIRECTS = 5;
const UA = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36';

const json = (status, error) =>
  new Response(JSON.stringify({ error }), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

export function privateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 198 && (b === 18 || b === 19)) || a >= 224;
  }
  const v = ip.toLowerCase();
  if (v.startsWith('::ffff:')) return privateIp(v.slice(7));
  return v === '::' || v === '::1' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe8') || v.startsWith('fe9') ||
    v.startsWith('fea') || v.startsWith('feb') || v.startsWith('ff');
}

async function assertPublic(u) {
  if (!/^https?:$/.test(u.protocol)) throw new Error('Solo se aceptan enlaces http o https.');
  if (u.username || u.password) throw new Error('El enlace no puede llevar usuario ni contraseña.');
  if (u.port && !['80', '443'].includes(u.port)) throw new Error('Ese puerto no está permitido.');
  const host = u.hostname.replace(/^\[|\]$/g, '');
  const addrs = net.isIP(host) ? [{ address: host }] : await lookup(host, { all: true, verbatim: true });
  if (!addrs.length || addrs.some(a => privateIp(a.address))) throw new Error('Ese enlace apunta a una dirección privada.');
}

async function get(url) {
  let u = new URL(url);
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    await assertPublic(u);
    const r = await fetch(u, {
      redirect: 'manual',
      headers: { 'user-agent': UA, accept: 'video/*,image/*,text/html;q=0.8,*/*;q=0.5' },
      signal: AbortSignal.timeout(20000),
    });
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { u = new URL(r.headers.get('location'), u); continue; }
    return { r, u };
  }
  throw new Error('Demasiadas redirecciones.');
}

async function readText(r, max) {
  const reader = r.body.getReader(); const parts = []; let n = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); n += value.length; if (n > max) { reader.cancel(); break; } }
  return new TextDecoder().decode(Buffer.concat(parts));
}

export function mediaFromHtml(html, base) {
  const metas = {};
  for (const tag of html.match(/<meta\b[^>]*>/gi) || []) {
    const key = (tag.match(/\b(?:property|name)\s*=\s*["']([^"']+)["']/i) || [])[1];
    const val = (tag.match(/\bcontent\s*=\s*["']([^"']+)["']/i) || [])[1];
    if (key && val && !(key.toLowerCase() in metas)) metas[key.toLowerCase()] = val.replace(/&amp;/g, '&');
  }
  const order = ['og:video:secure_url', 'og:video:url', 'og:video', 'twitter:player:stream', 'og:image:secure_url', 'og:image'];
  for (const k of order) {
    if (!metas[k]) continue;
    if (k.startsWith('og:image') && !/\.(gif|webp)(\?|$)/i.test(metas[k])) continue;
    try { return new URL(metas[k], base).href; } catch {}
  }
  const m = html.match(/https?:\/\/[^"'\s<>]+?\.(?:mp4|webm|gif)(?:\?[^"'\s<>]*)?/i);
  return m ? m[0].replace(/\\u002F/g, '/') : null;
}

export async function GET(request) {
  const target = new URL(request.url).searchParams.get('url');
  if (!target) return json(400, 'Falta el enlace.');
  let url;
  try { url = new URL(target); } catch { return json(400, 'Ese enlace no es válido.'); }
  if (/(^|\.)(youtube\.com|youtu\.be|tiktok\.com|instagram\.com|facebook\.com|fb\.watch)$/i.test(url.hostname)) {
    return json(422, 'YouTube, TikTok, Instagram y Facebook no permiten descargar sus videos desde otras apps. Descárgalo con su opción de guardar y usa «Video».');
  }
  try {
    let { r, u } = await get(url.href);
    let type = (r.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (r.ok && type === 'text/html') {
      const media = mediaFromHtml(await readText(r, MAX_HTML), u);
      if (!media) return json(422, 'En esa página no encontré ningún video ni GIF.');
      ({ r, u } = await get(media));
      type = (r.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    }
    if (!r.ok) return json(502, `El sitio respondió con el error ${r.status}.`);
    if (!/^(video|image)\//.test(type)) return json(415, 'El enlace no lleva a un video ni a una imagen.');
    const len = Number(r.headers.get('content-length') || 0);
    if (len > MAX_BYTES) return json(413, 'El archivo pesa más de 60 MB.');
    let sent = 0;
    const limited = r.body.pipeThrough(new TransformStream({
      transform(chunk, ctrl) { sent += chunk.length; if (sent > MAX_BYTES) ctrl.error(new Error('too large')); else ctrl.enqueue(chunk); },
    }));
    const headers = { 'content-type': type, 'cache-control': 'public, max-age=0, s-maxage=600' };
    if (len) headers['content-length'] = String(len);
    return new Response(limited, { status: 200, headers });
  } catch (e) {
    const msg = e && e.name === 'TimeoutError' ? 'El sitio tardó demasiado en responder.' : (e && /^[A-ZÁÉÍÓÚ]/.test(e.message || '') && !/fetch failed/i.test(e.message) ? e.message : 'No se pudo conectar con ese enlace.');
    return json(502, msg);
  }
}
