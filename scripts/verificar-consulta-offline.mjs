import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import ts from 'typescript';

// No servidor habitual, no base financiera, no llamadas reales. El origen
// inventado se cumple con rutas Playwright; IndexedDB y WebCrypto sí son nativos.
const origen = 'http://localhost:43199';
const fuente = readFileSync(new URL('../src/app/core/pwa/consulta-offline-repositorio.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(fuente, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const contexto = await browser.newContext();
  await contexto.route(origen + '/**', (r) => {
    if (r.request().url().endsWith('/repo.js')) return r.fulfill({ contentType: 'text/javascript', body: js });
    return r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Prueba aislada offline</title>' });
  });
  const primera = await contexto.newPage();
  const segunda = await contexto.newPage();
  await Promise.all([primera.goto(origen), segunda.goto(origen)]);
  const resultado = await primera.evaluate(async () => {
    const { RepositorioConsultaOffline, huellaDeAlcance, EPOCA_OFFLINE } = await import('/repo.js');
    const repo = new RepositorioConsultaOffline();
    const frase = 'nunca usar contraseña de cuenta 2026';
    const copia = {
      organizacion: 'Org ficticia',
      monedaBase: 'COP',
      fechaDeSaldos: '2026-12-23',
      saldos: [{ nombre: 'CUENTA-FICTICIA-PRIVADA', tipo: 'cuenta', importe: '905800', moneda: 'COP' }],
      token: 'NO-GUARDAR-ESTE-CAMPO',
    };
    const alcance = await huellaDeAlcance(['uid-ficticio', 'org-ficticia', 'instancia-ficticia']);
    const confirmacion = () => ({ alcance, confirmadaEn: Date.now(), expiraEn: Date.now() + 60_000, copia });
    const esperarError = (promesa) =>
      promesa.then(
        () => false,
        () => true,
      );
    const leerRegistro = async (mutar) => {
      const db = await new Promise((resolve, reject) => {
        const req = indexedDB.open('finanzas-consulta-offline-v1', 1);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      try {
        return await new Promise((resolve, reject) => {
          const tx = db.transaction('copia', mutar ? 'readwrite' : 'readonly');
          const s = tx.objectStore('copia');
          let registro;
          const req = s.get('actual');
          req.onsuccess = () => {
            registro = req.result;
            if (mutar) {
              mutar(registro);
              s.put(registro, 'actual');
            }
          };
          tx.oncomplete = () => resolve(registro);
          tx.onerror = () => reject(tx.error);
        });
      } finally {
        db.close();
      }
    };
    const sinOptIn = (await repo.disponible()) === false;
    await repo.guardar(confirmacion(), frase, () => true);
    const registro = await leerRegistro();
    const claro = JSON.stringify(registro);
    const cifrado = new TextDecoder().decode(registro.cifrado);
    const cifradoReal =
      registro.cifrado instanceof ArrayBuffer &&
      registro.cifrado.byteLength > 16 &&
      !claro.includes(copia.saldos[0].nombre) &&
      !claro.includes(frase) &&
      !claro.includes('uid-ficticio') &&
      !cifrado.includes(copia.saldos[0].nombre) &&
      localStorage.length === 1 &&
      !!localStorage.getItem(EPOCA_OFFLINE) &&
      !localStorage.getItem(EPOCA_OFFLINE).includes('ficticia');
    const lectura = await repo.desbloquear(frase, () => true);
    const copiaMinima = lectura.copia.saldos[0].importe === '905800' && !('token' in lectura.copia);
    const incorrecta = await esperarError(repo.desbloquear('Frase incorrecta de prueba', () => true));
    const noPermitida = await esperarError(repo.desbloquear(frase, () => false));
    await leerRegistro((r) => {
      r.meta.expiraEn += 1000;
    });
    const alterada = await esperarError(repo.desbloquear(frase, () => true));
    await repo.guardar(confirmacion(), frase, () => true);
    await repo.validarAlcance(await huellaDeAlcance(['otra-org']));
    const otraOrganizacion = await esperarError(repo.desbloquear(frase, () => true));
    await repo.guardar(confirmacion(), frase, () => true);
    let autorizado = true;
    const enVuelo = esperarError(repo.guardar(confirmacion(), frase, () => autorizado));
    autorizado = false;
    await repo.invalidar();
    const sinResurreccion = (await enVuelo) && !(await repo.disponible());
    await repo.guardar(confirmacion(), frase, () => true);
    return { sinOptIn, cifradoReal, copiaMinima, incorrecta, noPermitida, alterada, otraOrganizacion, sinResurreccion };
  });
  for (const [caso, correcto] of Object.entries(resultado)) assert.equal(correcto, true, caso);
  const descifraOtraPestana = await segunda.evaluate(async () => {
    const { RepositorioConsultaOffline } = await import('/repo.js');
    const repo = new RepositorioConsultaOffline();
    const lectura = await repo.desbloquear('nunca usar contraseña de cuenta 2026', () => true);
    window.repo = repo;
    window.lectura = lectura;
    return lectura.copia.saldos.length === 1;
  });
  assert.equal(descifraOtraPestana, true, 'lectura cifrada al reabrir otra pestaña');
  await primera.evaluate(async () => {
    const { RepositorioConsultaOffline } = await import('/repo.js');
    await new RepositorioConsultaOffline().invalidar();
  });
  assert.equal(
    await segunda.evaluate(() => window.repo.sigueVigente(window.lectura)),
    false,
    'invalidación otra pestaña',
  );
  const expirada = await primera.evaluate(async () => {
    const { RepositorioConsultaOffline, huellaDeAlcance } = await import('/repo.js');
    const repo = new RepositorioConsultaOffline();
    const ahora = Date.now();
    await repo.guardar(
      {
        alcance: await huellaDeAlcance(['scope']),
        confirmadaEn: ahora,
        expiraEn: ahora + 2500,
        copia: { organizacion: 'Ficticia', monedaBase: 'COP', fechaDeSaldos: '2026-12-23', saldos: [] },
      },
      'frase de prueba larga',
      () => true,
    );
    await new Promise((r) => setTimeout(r, 2600));
    return (
      !(await repo.disponible()) &&
      (await repo
        .desbloquear('frase de prueba larga', () => true)
        .then(
          () => false,
          () => true,
        ))
    );
  });
  assert.equal(expirada, true, 'caducidad');
  console.log(JSON.stringify({ ...resultado, descifraOtraPestana, invalidaOtraPestana: true, expirada }, null, 2));
} finally {
  await browser.close();
}
