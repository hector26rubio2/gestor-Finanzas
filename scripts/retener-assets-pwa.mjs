import { createHash } from 'node:crypto';
import { lstat, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const ORIGIN = 'https://finanzas.hectorrubio.dev';
const ASSET = /^\/(?:chunk|main|polyfills|styles)-[A-Za-z0-9_-]{8}\.(?:js|css)$/;
const MAX_FILE = 16 * 1024 * 1024;
const MAX_TOTAL = 64 * 1024 * 1024;
const sha1 = (data) => createHash('sha1').update(data).digest('hex');

async function download(path, limit, fetchPublic, deadline) {
  const url = ORIGIN + path;
  const response = await fetchPublic(url, {
    redirect: 'error',
    cache: 'no-store',
    credentials: 'omit',
    signal: AbortSignal.any([deadline, AbortSignal.timeout(20_000)]),
  });
  if (!response.ok || response.redirected || (response.url && response.url !== url) || !response.body) {
    throw new Error(`Cannot verify ${path}: HTTP ${response.status}`);
  }
  const reader = response.body.getReader();
  const parts = [];
  let total = 0;
  try {
    if (Number(response.headers.get('content-length')) > limit) throw new Error(`Size limit: ${path}`);
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > limit) throw new Error(`Size limit: ${path}`);
      parts.push(value);
    }
    return Buffer.concat(parts, total);
  } finally {
    await reader.cancel();
  }
}

async function existing(file, expected) {
  let info;
  try {
    info = await lstat(file);
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
  if (!info.isFile() || info.size > MAX_FILE || sha1(await readFile(file)) !== expected) {
    throw new Error('Immutable asset collision: new file differs from published hash');
  }
  return true;
}

// Fetch only from the current public release; never modify the new manifest.
export async function retainPwaAssets(directory, fetchPublic = fetch) {
  const deadline = AbortSignal.timeout(180_000);
  const manifest = JSON.parse(await download('/ngsw.json', 2 * 1024 * 1024, fetchPublic, deadline));
  const table = manifest?.hashTable;
  if (manifest?.configVersion !== 1 || !table || typeof table !== 'object' || Array.isArray(table)) {
    throw new Error('Invalid public PWA manifest');
  }
  const assets = Object.entries(table).filter(([path]) => path === path.trim() && ASSET.test(path));
  if (
    assets.length > 1024 ||
    !assets.some(([path]) => /^\/main-.*\.js$/.test(path)) ||
    !assets.some(([path]) => /^\/styles-.*\.css$/.test(path))
  ) {
    throw new Error('Invalid public PWA shell or excessive asset count');
  }
  for (const [, hash] of assets) {
    if (typeof hash !== 'string' || !/^[0-9a-f]{40}$/.test(hash)) throw new Error('Invalid public PWA hash');
  }
  const pending = [];
  let total = 0;
  for (const [path, expected] of assets) {
    const file = join(directory, path.slice(1));
    if (await existing(file, expected)) continue;
    const data = await download(path, Math.min(MAX_FILE, MAX_TOTAL - total), fetchPublic, deadline);
    if (sha1(data) !== expected) throw new Error(`Incorrect public PWA hash: ${path}`);
    total += data.length;
    pending.push({ file, data });
  }
  // Write only after verifying every byte; do not overwrite the new build.
  for (const { file, data } of pending) await writeFile(file, data, { flag: 'wx' });
  return { files: pending.length, bytes: total };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const result = await retainPwaAssets(process.argv[2] ?? 'dist/browser');
    console.log(`PWA: retained ${result.files} verified previous assets (${result.bytes} bytes).`);
  } catch (error) {
    console.error('Cannot publish while preserving previous PWA assets:', error.message);
    process.exitCode = 1;
  }
}
