import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = process.env.FIJAR_CSP_SCRIPT ?? fileURLToPath(new URL('./fijar-csp.mjs', import.meta.url));

function prepararSalida() {
  const carpeta = mkdtempSync(join(tmpdir(), 'fijar-csp-'));
  const html = `<meta http-equiv="Content-Security-Policy" content="connect-src 'self' http://localhost:* http://api.invalido.local" />`;
  writeFileSync(join(carpeta, 'index.html'), html);
  writeFileSync(
    join(carpeta, 'ngsw.json'),
    JSON.stringify({ hashTable: { '/index.html': createHash('sha1').update(html).digest('hex'), '/main.js': 'abc' } }),
  );
  writeFileSync(
    join(carpeta, 'config.js'),
    `window.__FINANZAS_CONFIG__ = { apiBaseUrl: "https://api.ejemplo.test/v1" };`,
  );
  return carpeta;
}

function fijar(carpeta) {
  return spawnSync(process.execPath, [script, carpeta, join(carpeta, 'config.js')], { encoding: 'utf8' });
}

test('fija connect-src al origen de la API', () => {
  const carpeta = prepararSalida();
  assert.equal(fijar(carpeta).status, 0);
  const html = readFileSync(join(carpeta, 'index.html'), 'utf8');
  assert.ok(html.includes(`connect-src 'self' https://api.ejemplo.test"`));
  assert.ok(!html.includes('localhost'));
});

test('el hash de index.html en ngsw.json coincide con el archivo publicado', () => {
  const carpeta = prepararSalida();
  assert.equal(fijar(carpeta).status, 0);
  const publicado = readFileSync(join(carpeta, 'index.html'));
  const ngsw = JSON.parse(readFileSync(join(carpeta, 'ngsw.json'), 'utf8'));
  assert.equal(ngsw.hashTable['/index.html'], createHash('sha1').update(publicado).digest('hex'));
  assert.equal(ngsw.hashTable['/main.js'], 'abc');
});
