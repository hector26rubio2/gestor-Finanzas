import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';

const salida = process.argv[2] ?? 'dist/browser';
const configuracion = process.argv[3] ?? 'public/config.js';
const origenesDeDesarrollo = 'http://localhost:* http://api.invalido.local';

function origenDeLaApi() {
  const coincidencia = readFileSync(configuracion, 'utf8').match(/apiBaseUrl:\s*["']([^"']+)["']/);
  if (!coincidencia) throw new Error(`No se encontro apiBaseUrl en ${configuracion}`);
  return new URL(coincidencia[1]).origin;
}

function endurecerScripts(html) {
  const politicas = [...html.matchAll(/<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]+)"\s*\/?\s*>/gi)];
  const generada = politicas.find(([, content]) =>
    content.split(';').some((part) => part.trim().startsWith('script-src ')),
  );
  if (!generada) throw new Error('Angular no generó política script-src; no se puede cerrar la CSP');
  const directivas = generada[1]
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean);
  const scriptSrc = directivas.find((part) => part.startsWith('script-src '));
  const hashes = [...new Set(scriptSrc.match(/'sha256-[A-Za-z0-9+/=]+'/g) ?? [])];
  if (!hashes.length) throw new Error('La política script-src no contiene hashes de Angular');
  // Parsear igual que el navegador, sin ejecutar scripts ni cargar recursos.
  // No serializar el DOM: solo se modifica la metapolitica original.
  const dom = new JSDOM(html);
  try {
    for (const script of dom.window.document.querySelectorAll('script')) {
      if (script.hasAttribute('src')) continue;
      const hash = "'sha256-" + createHash('sha256').update(script.textContent).digest('base64') + "'";
      if (!hashes.includes(hash)) throw new Error('Un script inline no coincide con los hashes declarados por Angular');
    }
  } finally {
    dom.window.close();
  }
  // Validar primero contra los hashes generados y retirar el fallback permisivo, sin autorizar scripts nuevos.
  const nueva = [
    "script-src 'self' " + hashes.join(' '),
    ...directivas.filter((part) => !part.startsWith('script-src ') && !part.startsWith('base-uri ')),
    "base-uri 'self'",
  ].join('; ');
  return html.replace(generada[0], generada[0].replace(generada[1], nueva));
}

function actualizarHashDelServiceWorker(contenido) {
  const manifiesto = join(salida, 'ngsw.json');
  if (!existsSync(manifiesto)) return;
  const ngsw = JSON.parse(readFileSync(manifiesto, 'utf8'));
  if (!('/index.html' in ngsw.hashTable)) throw new Error('ngsw.json no registra /index.html');
  ngsw.hashTable['/index.html'] = createHash('sha1').update(contenido).digest('hex');
  writeFileSync(manifiesto, JSON.stringify(ngsw, null, 2));
}

const indice = join(salida, 'index.html');
const html = readFileSync(indice, 'utf8');
if (!html.includes(origenesDeDesarrollo)) throw new Error('index.html no tiene los origenes de desarrollo de la CSP');

const origen = origenDeLaApi();
const fijado = endurecerScripts(html.replaceAll(origenesDeDesarrollo, origen));
writeFileSync(indice, fijado);
actualizarHashDelServiceWorker(Buffer.from(fijado, 'utf8'));
console.log(`CSP fijada al origen de la API ${origen} y hash del service worker actualizado`);
