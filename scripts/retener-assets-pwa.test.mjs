import { createHash } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { retainPwaAssets } from './retener-assets-pwa.mjs';

const hash = (data) => createHash('sha1').update(data).digest('hex');
const origin = 'https://finanzas.hectorrubio.dev';
const main = '/main-ABCDEFGH.js';
const styles = '/styles-ABCDefgh.css';
const chunk = '/chunk-abc-_123.js';
const body = { [main]: 'old main', [styles]: 'old styles', [chunk]: 'old chunk' };

async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), 'retain-pwa-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  for (const file of ['ngsw.json', 'index.html', 'config.js']) await writeFile(join(dir, file), 'NEW');
  return dir;
}

function server({
  table = Object.fromEntries(Object.entries(body).map(([path, data]) => [path, hash(data)])),
  respond,
} = {}) {
  const requests = [];
  const fetchPublic = async (url, options) => {
    assert.equal(new URL(url).origin, origin);
    assert.equal(options.redirect, 'error');
    assert.equal(options.credentials, 'omit');
    const path = new URL(url).pathname;
    requests.push(path);
    const special = respond?.(path);
    if (special) return special;
    if (path === '/ngsw.json') return new Response(JSON.stringify({ configVersion: 1, hashTable: table }));
    assert.ok(Object.hasOwn(body, path), `Unexpected request: ${path}`);
    return new Response(body[path]);
  };
  return { fetchPublic, requests, table };
}

test('retain only valid immutable assets; ignore traversal, origins and mutable files', async (t) => {
  const dir = await fixture(t);
  const { table } = server();
  for (const path of [
    '/index.html',
    '/config.js',
    '/ngsw.json',
    '/manifest.webmanifest',
    '/ngsw-worker.js',
    '/vendor/chunk-ABCDEFGH.js',
    '/../../chunk-ABCDEFGH.js',
    '/%2e%2e/chunk-ABCDEFGH.js',
    '//other.example/chunk-ABCDEFGH.js',
    'https://other.example/chunk-ABCDEFGH.js',
    '/chunk-ABCDEFGH.js?x=1',
    '/chunk-ABCDEFGH.js\n',
    '/chunk-ABCDEFGH.js#x',
    '/chunk-ABCDEFGH.js/../config.js',
  ])
    table[path] = hash('ignore');
  const { fetchPublic, requests } = server({ table });
  await writeFile(join(dir, main.slice(1)), body[main]);
  assert.deepEqual(await retainPwaAssets(dir, fetchPublic), {
    files: 2,
    bytes: Buffer.byteLength(body[styles] + body[chunk]),
  });
  assert.deepEqual(requests, ['/ngsw.json', styles, chunk]);
  assert.equal(await readFile(join(dir, chunk.slice(1)), 'utf8'), body[chunk]);
  for (const file of ['ngsw.json', 'index.html', 'config.js'])
    assert.equal(await readFile(join(dir, file), 'utf8'), 'NEW');
});

test('reject redirects for manifest and asset', async (t) => {
  const dir = await fixture(t);
  for (const path of ['/ngsw.json', main]) {
    const { fetchPublic } = server({
      respond: (p) => (p === path ? Response.redirect('https://other.example/') : null),
    });
    await assert.rejects(retainPwaAssets(dir, fetchPublic), /HTTP 302/);
  }
});

test('reject mismatched hash or missing asset without partial writes', async (t) => {
  const dir = await fixture(t);
  for (const response of [new Response('modified'), new Response(null, { status: 404 })]) {
    const { fetchPublic } = server({ respond: (path) => (path === chunk ? response : null) });
    await assert.rejects(retainPwaAssets(dir, fetchPublic), /Incorrect public PWA hash|HTTP 404/);
    assert.deepEqual((await readdir(dir)).sort(), ['config.js', 'index.html', 'ngsw.json']);
  }
});

test('never overwrite a new file whose hash differs', async (t) => {
  const dir = await fixture(t);
  await writeFile(join(dir, main.slice(1)), 'NEW');
  await assert.rejects(retainPwaAssets(dir, server().fetchPublic), /collision/);
  assert.equal(await readFile(join(dir, main.slice(1)), 'utf8'), 'NEW');
});

test('reject malformed manifests and hashes', async (t) => {
  const dir = await fixture(t);
  for (const table of [{}, { [main]: 'invalid', [styles]: hash(body[styles]) }]) {
    await assert.rejects(retainPwaAssets(dir, server({ table }).fetchPublic), /Invalid public PWA/);
  }
});

test('bound declared and streamed content size', async (t) => {
  const dir = await fixture(t);
  for (const response of [
    new Response('x', { headers: { 'content-length': String(17 * 1024 * 1024) } }),
    new Response(new Uint8Array(17 * 1024 * 1024)),
  ]) {
    const { fetchPublic } = server({ respond: (path) => (path === chunk ? response : null) });
    await assert.rejects(retainPwaAssets(dir, fetchPublic), /Size limit/);
    assert.deepEqual((await readdir(dir)).sort(), ['config.js', 'index.html', 'ngsw.json']);
  }
});
