// Genera index.html (página completa para Vercel) a partir de src/bucle.html,
// que es el mismo contenido que se publica como Artifact en claude.ai.
import { readFileSync, writeFileSync } from 'node:fs';
const body = readFileSync(new URL('./src/bucle.html', import.meta.url), 'utf8');
const head = '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#14161B"><style>:root{color-scheme:light;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0;font:14px system-ui,sans-serif}img{max-width:100%}[hidden]{display:none!important}</style></head><body>';
writeFileSync(new URL('./index.html', import.meta.url), head + body + '</body></html>\n');
console.log('index.html generado');
