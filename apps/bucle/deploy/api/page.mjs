// Sirve la página de Bucle desde una versión fija del repositorio público.
// Solo se usa en el despliegue por subida directa (ver README); con Vercel conectado a GitHub se sirve index.html.
const COMMIT = 'cf29686e1ee7df6217b25a3bef055e289470e367';
const SRC = `https://raw.githubusercontent.com/jesussaes-ai/agent-skills/${COMMIT}/apps/bucle/index.html`;

export async function GET() {
  const r = await fetch(SRC);
  if (!r.ok) return new Response('No se pudo cargar Bucle. Inténtalo de nuevo en un momento.', { status: 502, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  return new Response(await r.text(), {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300, s-maxage=31536000, immutable' },
  });
}
