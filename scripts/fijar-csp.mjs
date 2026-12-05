import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const salida = process.argv[2] ?? 'dist/browser';
const configuracion = process.argv[3] ?? 'public/config.js';
const origenesDeDesarrollo = 'http://localhost:* http://api.invalido.local';

function origenDeLaApi() {
  const coincidencia = readFileSync(configuracion, 'utf8').match(/apiBaseUrl:\s*["']([^"']+)["']/);
  if (!coincidencia) throw new Error(`No se encontro apiBaseUrl en ${configuracion}`);
  return new URL(coincidencia[1]).origin;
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
const fijado = html.replaceAll(origenesDeDesarrollo, origen);
writeFileSync(indice, fijado);
actualizarHashDelServiceWorker(Buffer.from(fijado, 'utf8'));
console.log(`CSP fijada al origen de la API ${origen} y hash del service worker actualizado`);
