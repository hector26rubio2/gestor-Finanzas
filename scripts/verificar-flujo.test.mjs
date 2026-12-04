import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ErrorDeUso, parsearArgumentos } from './flujo/argumentos.mjs';
import { arranqueCompleto } from './flujo/arranque.mjs';
import {
  armarResumen,
  codigoDeSalida,
  cuerpoLegible,
  esEscritura,
  mensajeDeFallo,
  resumirConsola,
  respuestaDeEscritura,
  truncar,
} from './flujo/resumen.mjs';
import { cuerpoCreado } from './flujo/creados.mjs';
import { parsearFlujo, validarFlujo } from './flujo/validacion.mjs';

const cli = fileURLToPath(new URL('./verificar-flujo.mjs', import.meta.url));

const vacio = { fallo: null, consola: [], peticiones: [], validaciones: [], dialogoAbierto: false, campos: [] };

test('un flujo completo es valido', () => {
  const flujo = {
    ruta: 'movements',
    ancho: 390,
    pasos: [
      { atajo: ['n', 'g'] },
      { llenar: { amount: '30000' } },
      { elegir: { 'Categoría:': 'Mercado' } },
      { elegirPendientes: true },
      { clic: 'Guardar' },
      { enviar: true },
      { esperar: 'Listo' },
    ],
    respuestas: { 'POST /api/v1/movements': { status: 400, body: {} } },
  };
  assert.deepEqual(validarFlujo(flujo), flujo);
});

test('el ejemplo del repositorio es valido', () => {
  const texto = readFileSync(new URL('./flujos/gasto.json', import.meta.url), 'utf8');
  assert.equal(parsearFlujo(texto).ruta, 'movements');
});

test('rechaza flujos mal formados con un mensaje claro', () => {
  const casos = [
    [null, /objeto/],
    [{ pasos: [] }, /ruta/],
    [{ ruta: 'movements' }, /pasos/],
    [{ ruta: 'movements', pasos: [], extra: 1 }, /extra/],
    [{ ruta: 'movements', pasos: [], ancho: -1 }, /ancho/],
    [{ ruta: 'movements', pasos: [{ saltar: true }] }, /paso 0.*saltar/],
    [{ ruta: 'movements', pasos: [{ clic: 'a', enviar: true }] }, /paso 0.*una sola/],
    [{ ruta: 'movements', pasos: [{}] }, /paso 0/],
    [{ ruta: 'movements', pasos: [{ enviar: false }] }, /enviar/],
    [{ ruta: 'movements', pasos: [{ atajo: 'ng' }] }, /atajo/],
    [{ ruta: 'movements', pasos: [{ llenar: {} }] }, /llenar/],
    [{ ruta: 'movements', pasos: [{ elegir: { a: 1 } }] }, /elegir/],
    [{ ruta: 'movements', pasos: [{ clic: '' }] }, /clic/],
    [{ ruta: 'movements', pasos: [], respuestas: { '/api/v1/movements': {} } }, /respuestas/],
    [{ ruta: 'movements', pasos: [], respuestas: { 'POST /api/v1/movements': { status: 'x' } } }, /status/],
  ];
  for (const [flujo, patron] of casos) assert.throws(() => validarFlujo(flujo), patron, JSON.stringify(flujo));
});

test('un JSON roto se reporta como flujo invalido', () => {
  assert.throws(() => parsearFlujo('{ruta'), /JSON/);
});

test('los argumentos aceptan archivo o texto', () => {
  assert.deepEqual(parsearArgumentos(['a.json']), { archivo: 'a.json' });
  assert.deepEqual(parsearArgumentos(['--', 'a.json']), { archivo: 'a.json' });
  assert.deepEqual(parsearArgumentos(['--flujo', '{}']), { texto: '{}' });
});

test('los argumentos invalidos fallan', () => {
  for (const argumentos of [[], ['--flujo'], ['--otra'], ['a.json', 'b.json'], ['--flujo', '{}', 'a.json']])
    assert.throws(() => parsearArgumentos(argumentos), ErrorDeUso, JSON.stringify(argumentos));
});

test('solo cuentan como escritura las llamadas que cambian datos', () => {
  assert.equal(esEscritura('POST', '/api/v1/movements'), true);
  assert.equal(esEscritura('DELETE', '/api/v1/movements/1'), true);
  assert.equal(esEscritura('PUT', '/api/v1/preferences'), true);
  assert.equal(esEscritura('GET', '/api/v1/movements'), false);
  assert.equal(esEscritura('OPTIONS', '/api/v1/movements'), false);
  assert.equal(esEscritura('POST', '/api/v1/movements/search'), false);
  assert.equal(esEscritura('POST', '/otra/cosa'), false);
});

test('la escritura simulada responde 200 con id o la respuesta indicada', () => {
  const creado = { id: 'id-nuevo' };
  assert.deepEqual(respuestaDeEscritura(undefined, creado), { status: 200, body: creado });
  assert.deepEqual(respuestaDeEscritura({ status: 400, body: { code: 'x' } }, creado), {
    status: 400,
    body: { code: 'x' },
  });
  assert.deepEqual(respuestaDeEscritura({ status: 204 }, creado), { status: 204, body: undefined });
});

test('truncar respeta el limite', () => {
  assert.equal(truncar('corto', 10), 'corto');
  const largo = truncar('x'.repeat(500), 300);
  assert.equal(largo.length, 300);
  assert.ok(largo.endsWith('…'));
});

test('el cuerpo se muestra como JSON y se recorta si es enorme', () => {
  assert.deepEqual(cuerpoLegible('{"a":1}'), { a: 1 });
  assert.equal(cuerpoLegible(null), null);
  assert.equal(cuerpoLegible('texto'), 'texto');
  assert.equal(cuerpoLegible(JSON.stringify({ a: 'x'.repeat(5000) })).length, 600);
});

test('el mensaje de fallo es la primera linea sin colores', () => {
  const error = new Error(`\u001b[31mTimeout\u001b[0m ${'y'.repeat(400)}\nsegunda`);
  const mensaje = mensajeDeFallo(error);
  assert.ok(mensaje.startsWith('Timeout y'));
  assert.equal(mensaje.length, 300);
});

test('la consola se deduplica, se recorta y se limita a diez', () => {
  const entradas = ['a', 'a', 'z'.repeat(1000), ...Array.from({ length: 20 }, (_, i) => `error ${i}`)];
  const salida = resumirConsola(entradas);
  assert.equal(salida.length, 10);
  assert.equal(salida.filter((s) => s === 'a').length, 1);
  assert.ok(salida[1].length <= 200);
});

test('ok exige sin fallo, sin errores de consola y sin escrituras rechazadas', () => {
  assert.equal(armarResumen(vacio).ok, true);
  assert.equal(armarResumen({ ...vacio, fallo: { paso: 0, mensaje: 'x' } }).ok, false);
  assert.equal(armarResumen({ ...vacio, consola: ['boom'] }).ok, false);
  const rechazada = { metodo: 'POST', ruta: '/api/v1/movements', cuerpo: null, estado: 400 };
  assert.equal(armarResumen({ ...vacio, peticiones: [rechazada] }).ok, false);
  assert.equal(armarResumen({ ...vacio, peticiones: [{ ...rechazada, estado: 200 }] }).ok, true);
});

test('ok es falso si queda una validacion visible', () => {
  assert.equal(armarResumen({ ...vacio, validaciones: ['El monto debe ser mayor a 0.'] }).ok, false);
  assert.equal(armarResumen({ ...vacio, validaciones: ['  ', ''] }).ok, true);
});

test('el resumen tiene las claves del contrato y deduplica validaciones', () => {
  const resumen = armarResumen({ ...vacio, validaciones: [' Falta  monto ', 'Falta monto', ''] });
  assert.deepEqual(Object.keys(resumen), [
    'ok',
    'fallo',
    'consola',
    'peticiones',
    'validaciones',
    'dialogoAbierto',
    'campos',
  ]);
  assert.deepEqual(resumen.validaciones, ['Falta monto']);
});

test('las claves sensibles quedan ocultas y los valores recortados', () => {
  const resumen = armarResumen({
    ...vacio,
    campos: [
      { etiqueta: 'Clave', valor: 'secreta', secreto: true },
      { etiqueta: 'Nota', valor: 'n'.repeat(500) },
    ],
  });
  assert.deepEqual(resumen.campos[0], { etiqueta: 'Clave', valor: '***' });
  assert.equal(resumen.campos[1].valor.length, 120);
});

test('el codigo de salida sigue a ok', () => {
  assert.equal(codigoDeSalida({ ok: true }), 0);
  assert.equal(codigoDeSalida({ ok: false }), 1);
});

test('un flujo invalido sale con codigo 2 y un solo objeto JSON', () => {
  const resultado = spawnSync(process.execPath, [cli, '--flujo', '{"ruta":"movements","pasos":[{"saltar":1}]}'], {
    encoding: 'utf8',
    timeout: 20_000,
  });
  assert.equal(resultado.status, 2);
  const salida = JSON.parse(resultado.stdout);
  assert.equal(salida.ok, false);
  assert.match(salida.fallo.mensaje, /saltar/);
  assert.match(resultado.stderr, /saltar/);
});

test('el arranque simulado trae las categorias que el formulario necesita', async () => {
  const arranque = await arranqueCompleto();
  assert.ok(arranque.categories.some((categoria) => categoria.name === 'Mercado'));
  assert.ok(arranque.accounts.length > 0);
});

test('crear un movimiento devuelve la forma que la pantalla sabe leer', () => {
  const pedido = {
    date: '2026-01-02',
    kind: 2,
    effect: 2,
    flow: 2,
    amount: { amount: '30000', currency: 'COP' },
    links: { account: 'cuenta' },
    description: 'x',
  };
  const creado = cuerpoCreado('POST', '/api/v1/movements', JSON.stringify(pedido), 'nuevo');
  assert.equal(creado.id, 'nuevo');
  assert.deepEqual(creado.links, { account: 'cuenta' });
  assert.deepEqual(creado.linkNames, {});
  assert.deepEqual(creado.amount.base, pedido.amount);
  assert.deepEqual(creado.amount.original, pedido.amount);
});

test('otras escrituras devuelven solo el id', () => {
  assert.deepEqual(cuerpoCreado('POST', '/api/v1/accounts', '{"name":"a"}', 'nuevo'), { id: 'nuevo' });
  assert.deepEqual(cuerpoCreado('POST', '/api/v1/movements', null, 'nuevo'), { id: 'nuevo' });
});
