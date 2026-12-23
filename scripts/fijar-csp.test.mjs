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
  const inline = "document.documentElement.setAttribute('data-qa', 'synthetic');";
  const hash = createHash('sha256').update(inline).digest('base64');
  const html = `<meta http-equiv="Content-Security-Policy" content="script-src 'strict-dynamic' 'sha256-${hash}' https: 'unsafe-inline';object-src 'none';base-uri 'self';"><meta http-equiv="Content-Security-Policy" content="connect-src 'self' http://localhost:* http://api.invalido.local" /><script>${inline}</script>`;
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

test('conserva hashes legítimos y solo permite scripts del mismo origen', () => {
  const carpeta = prepararSalida();
  assert.equal(fijar(carpeta).status, 0);
  const html = readFileSync(join(carpeta, 'index.html'), 'utf8');
  const scriptSrc = html.match(/script-src [^;"]+/)[0];
  assert.match(scriptSrc, /^script-src 'self' 'sha256-/);
  assert.doesNotMatch(scriptSrc, /unsafe-inline|unsafe-eval|https:|strict-dynamic/);
  assert.ok(html.includes("base-uri 'self'"));
});

test('rechaza un script inline no autorizado por la política generada', () => {
  const carpeta = prepararSalida();
  const indice = join(carpeta, 'index.html');
  writeFileSync(indice, readFileSync(indice, 'utf8') + '<script>window.qaMarker = 1;</script>');
  const resultado = fijar(carpeta);
  assert.notEqual(resultado.status, 0);
  assert.match(resultado.stderr, /no coincide con los hashes/);
});

test('rechaza un artefacto sin CSP de scripts generada por Angular', () => {
  const carpeta = prepararSalida();
  const indice = join(carpeta, 'index.html');
  writeFileSync(indice, readFileSync(indice, 'utf8').replace(/<meta[^>]+script-src[^>]+>/, ''));
  assert.notEqual(fijar(carpeta).status, 0);
});

for (const scriptNoAutorizado of [
  '<script>window.qaMarker = 1;</script >',
  '<ScRiPt>window.qaMarker = 1;</sCrIpT atributo="">',
  '<script data-src="main.js">window.qaMarker = 1;</script>',
  '<script title="src=algo">window.qaMarker = 1;</script>',
  '<script>window.qaMarker = 1;',
]) {
  test(`rechaza script inline no autorizado: ${scriptNoAutorizado}`, () => {
    const carpeta = prepararSalida();
    const indice = join(carpeta, 'index.html');
    writeFileSync(indice, readFileSync(indice, 'utf8') + scriptNoAutorizado);
    const resultado = fijar(carpeta);
    assert.notEqual(resultado.status, 0);
    assert.match(resultado.stderr, /no coincide con los hashes/);
  });
}

test('acepta cierre con espacio y normaliza fin de linea como HTML sin reserializar', () => {
  const carpeta = prepararSalida();
  const indice = join(carpeta, 'index.html');
  const html = readFileSync(indice, 'utf8').replace('</script>', '</script >') + '<SCRIPT SRC="main.js"></SCRIPT>';
  writeFileSync(indice, html);
  assert.equal(fijar(carpeta).status, 0);
  const resultado = readFileSync(indice, 'utf8');
  assert.ok(resultado.includes('</script ><SCRIPT SRC="main.js"></SCRIPT>'));
});
