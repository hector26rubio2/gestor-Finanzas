const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..').replaceAll('\\', '/');
const esbuild = require(
  require.resolve('esbuild', { paths: [path.dirname(require.resolve('@angular/build', { paths: [root] }))] }),
);
const { chromium } = require(require.resolve('@playwright/test', { paths: [root] }));
const assert = require('node:assert/strict');
(async () => {
  const bundled = await esbuild.build({
    stdin: {
      contents:
        "export { RepositorioBorradoresOffline } from '" +
        root +
        "/src/app/core/pwa/borradores-offline-repositorio.ts'; export { crearBorradorOffline } from '" +
        root +
        "/src/app/core/pwa/borrador-offline.ts';",
      resolveDir: root,
      loader: 'ts',
    },
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'BorradoresQA',
    platform: 'browser',
    tsconfig: root + '/tsconfig.app.json',
  });
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const context = await browser.newContext();
    const url = 'http://127.0.0.1:46997/prueba-boveda';
    await context.route('http://127.0.0.1:46997/**', (r) =>
      r.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>Prueba aislada IndexedDB</body></html>' }),
    );
    async function pagina() {
      const p = await context.newPage();
      await p.goto(url);
      await p.addScriptTag({ content: bundled.outputFiles[0].text });
      await p.evaluate(() => {
        window.ahoraQA = Date.now();
        window.repo = new BorradoresQA.RepositorioBorradoresOffline(() => window.ahoraQA);
        window.frase = 'frase-qa-aislada-con-12-caracteres';
        window.cuenta = '12345678-1234-4234-9234-123456789abc';
        window.catalogo = {
          monedaBase: 'COP',
          decimales: 0,
          cuentas: [{ id: window.cuenta, nombre: 'Ahorros-secreto-QA' }],
        };
        window.confirmar = (scope = 'a', sesion = 'e') => ({
          alcance: scope.repeat(64),
          confirmadaEn: window.ahoraQA,
          expiraEn: window.ahoraQA + 60000,
          userId: 'dddddddd-dddd-4ddd-9ddd-dddddddddddd',
          organizationId: 'cccccccc-cccc-4ccc-9ccc-cccccccccccc',
          sessionInstance: sesion.repeat(32),
          catalogo: window.catalogo,
        });
        window.nuevo = (uuid, descripcion) =>
          BorradoresQA.crearBorradorOffline(
            {
              tipo: 'gasto',
              cuentaId: window.cuenta,
              fecha: new Date(window.ahoraQA).toLocaleDateString('sv-SE'),
              importe: '12345',
              descripcion,
            },
            window.catalogo,
            new Date(window.ahoraQA).toLocaleDateString('sv-SE'),
            uuid,
          );
        window.raw = () =>
          new Promise((resolve, reject) => {
            const req = indexedDB.open('finanzas-borradores-offline-v1', 1);
            req.onsuccess = () => {
              const db = req.result;
              const tx = db.transaction(['bovedas', 'borradores'], 'readonly');
              const a = tx.objectStore('bovedas').getAll(),
                b = tx.objectStore('borradores').getAll();
              tx.oncomplete = () => {
                db.close();
                resolve({ vaults: a.result, entries: b.result });
              };
              tx.onerror = () => reject(tx.error);
            };
            req.onerror = () => reject(req.error);
          });
        window.parar = window.repo.vigilarCambios();
      });
      return p;
    }
    const p1 = await pagina(),
      p2 = await pagina();
    await p1.evaluate(() => window.repo.prepararNueva(window.confirmar(), window.frase, () => true));
    assert.equal(await p1.evaluate(() => window.repo.contexto()), null);
    assert.equal(
      await p1.evaluate(() =>
        window.repo
          .prepararNueva(window.confirmar(), window.frase, () => true)
          .then(
            () => false,
            () => true,
          ),
      ),
      true,
    );
    await context.setOffline(true);
    await p1.waitForFunction(() => !navigator.onLine);
    await p2.waitForFunction(() => !navigator.onLine);
    assert.equal(
      await p1.evaluate(() =>
        window.repo
          .desbloquearOffline('a'.repeat(64), 'incorrecta-frase-larga', () => true)
          .then(
            () => false,
            () => true,
          ),
      ),
      true,
    );
    await Promise.all([
      p1.evaluate(() => window.repo.desbloquearOffline('a'.repeat(64), window.frase, () => true)),
      p2.evaluate(() => window.repo.desbloquearOffline('a'.repeat(64), window.frase, () => true)),
    ]);
    const ids = ['aaaaaaaa-aaaa-4aaa-9aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-9bbb-bbbbbbbbbbbb'];
    await Promise.all([
      p1.evaluate((id) => window.repo.guardarNuevo(window.nuevo(id, 'Secreto-Mercado-01')), ids[0]),
      p2.evaluate((id) => window.repo.guardarNuevo(window.nuevo(id, 'Secreto-Mercado-02')), ids[1]),
    ]);
    assert.equal(await p1.evaluate(async () => (await window.repo.listar()).length), 2);
    assert.equal(
      await p1.evaluate(async () => {
        const d = await window.raw();
        const serialized = JSON.stringify(d);
        return (
          !serialized.includes('Secreto-Mercado') &&
          !serialized.includes('Ahorros-secreto-QA') &&
          !serialized.includes('12345') &&
          !serialized.includes(window.cuenta) &&
          d.entries.length === 2 &&
          d.entries.every((e) => e.datos instanceof ArrayBuffer) &&
          d.vaults.every((v) => v.datos instanceof ArrayBuffer)
        );
      }),
      true,
    );
    console.log(
      'OK 1: preparación sin llave persistida, frase incorrecta rechazada y dos altas cifradas concurrentes sin pérdida.',
    );
    await p1.evaluate(() => window.repo.invalidar());
    await p2.waitForFunction(() => window.repo.contexto() === null);
    assert.equal(await p2.evaluate(async () => (await window.repo.listar()).length), 0);
    assert.equal(await p1.evaluate(async () => (await window.raw()).entries.length), 2);
    assert.equal(
      await p2.evaluate(() =>
        window.repo
          .desbloquearOffline('a'.repeat(64), window.frase, () => true)
          .then(
            () => false,
            () => true,
          ),
      ),
      true,
    );
    console.log(
      'OK 2: logout/invalida ámbito en dos pestañas, conserva ciphertext y bloquea desbloqueo offline antiguo.',
    );
    await context.setOffline(false);
    await p1.waitForFunction(() => navigator.onLine);
    await p2.waitForFunction(() => navigator.onLine);
    await new Promise((r) => setTimeout(r, 150));
    assert.equal(
      await p1.evaluate(() =>
        window.repo
          .previsualizarRecuperacion(
            { ...window.confirmar('b', 'f'), userId: 'ffffffff-ffff-4fff-9fff-ffffffffffff' },
            window.frase,
            () => true,
          )
          .then(
            () => false,
            () => true,
          ),
      ),
      true,
    );
    assert.equal(
      await p1.evaluate(() =>
        window.repo
          .previsualizarRecuperacion(window.confirmar('b', 'f'), 'incorrecta-frase-larga', () => true)
          .then(
            () => false,
            () => true,
          ),
      ),
      true,
    );
    const [rev1, rev2] = await Promise.all([
      p1.evaluate(() => window.repo.previsualizarRecuperacion(window.confirmar('b', 'f'), window.frase, () => true)),
      p2.evaluate(() => window.repo.previsualizarRecuperacion(window.confirmar('b', 'f'), window.frase, () => true)),
    ]);
    assert.equal(rev1.borradores.length, 2);
    assert.equal(rev2.borradores.length, 2);
    assert.equal(await p1.evaluate(() => window.repo.contexto()), null);
    assert.equal(
      await p1.evaluate(() =>
        window.repo
          .autorizarRecuperacion(window.confirmar('b', 'f'), 'token-incorrecto', () => true)
          .then(
            () => false,
            () => true,
          ),
      ),
      true,
    );
    await p1.evaluate(
      (token) => window.repo.autorizarRecuperacion(window.confirmar('b', 'f'), token, () => true),
      rev1.token,
    );
    assert.equal(
      await p2.evaluate(
        (token) =>
          window.repo
            .autorizarRecuperacion(window.confirmar('b', 'f'), token, () => true)
            .then(
              () => false,
              () => true,
            ),
        rev2.token,
      ),
      true,
    );
    assert.equal(await p1.evaluate(() => window.repo.contexto().alcance), 'b'.repeat(64));
    console.log(
      'OK 3: nueva sesión, misma identidad y frase requiere revisión y confirmación; otra identidad, frase, token o CAS obsoleto rechazados.',
    );
    const b = await p1.evaluate(async () => (await window.repo.listar())[0]);
    const siguiente = { ...b, estado: 'confirmado', movimientoId: '99999999-9999-4999-9999-999999999999' };
    assert.equal(await p1.evaluate(([a, s]) => window.repo.compararYActualizar(a, s), [b, siguiente]), true);
    assert.equal(await p1.evaluate(([a, s]) => window.repo.compararYActualizar(a, s), [b, siguiente]), false);
    assert.equal(
      await p1.evaluate(async () => (await window.repo.listar()).filter((b) => b.estado === 'confirmado').length),
      1,
    );
    await p1.evaluate(() => {
      window.ahoraQA += 120000;
    });
    assert.equal(await p1.evaluate(() => window.repo.contexto()), null);
    assert.equal(await p1.evaluate(async () => (await window.raw()).entries.length), 2);
    console.log(
      'OK 4: CAS de estado no modifica cuerpo ni repite transición; expiración retira llave y conserva ambos ciphertext.',
    );
    await context.close();
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
