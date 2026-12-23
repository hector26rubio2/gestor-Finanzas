import assert from 'node:assert/strict';
import { test } from 'node:test';
import { opcionesApiOffline, reenviarRespuestaOffline } from './proxy-offline-real.mjs';

test('el proxy fija host y puerto, ruta y metodo, y codifica query como datos', () => {
  const opciones = opcionesApiOffline('GET', '/api/v1/bootstrap?asOf=2026-12-23&x=https://externo.test/a?b', {
    host: 'externo.test',
    origin: 'https://externo.test',
    cookie: 'fixture',
  });
  assert.equal(opciones.hostname, '127.0.0.1');
  assert.equal(opciones.port, 5212);
  assert.equal(opciones.method, 'GET');
  assert.equal(opciones.path, '/api/v1/bootstrap?asOf=2026-12-23&x=https%3A%2F%2Fexterno.test%2Fa%3Fb');
  assert.equal(opciones.headers.host, '127.0.0.1:5212');
  assert.equal(opciones.headers.origin, 'http://127.0.0.1:5212');
  assert.equal(opciones.headers.cookie, 'fixture');
  assert.equal(opcionesApiOffline('POST', '/api/v1/movements/sync').path, '/api/v1/movements/sync');
  assert.equal(opcionesApiOffline('GET', '/api/v1/crypto/public-key').path, '/api/v1/crypto/public-key');
  assert.equal(opcionesApiOffline('POST', '/api/v1/crypto/public-key'), null);
  for (const ruta of ['/api/v1/organization/members', '/api/v1/superadmin/roles']) {
    assert.equal(opcionesApiOffline('GET', ruta).path, ruta);
    assert.equal(opcionesApiOffline('POST', ruta), null);
  }
});

for (const target of [
  'https://externo.test/api/v1/bootstrap',
  '//externo.test/api/v1/bootstrap',
  '/api/v1/../../admin',
  '/api/v1/%2e%2e/%2e%2e/admin',
  '/api/v1/%2f%2fexterno.test/bootstrap',
  '/api/v1/../v1/bootstrap',
  '/api/v1/\\externo.test/bootstrap',
  '/api/v1/bootstrap#foo',
  '/api/v1/superadmin/users',
  '/api/v1/movements',
  '/api/v1/bootstrap/extra',
]) {
  test(`rechaza destino o ruta no autorizada: ${target}`, () => {
    assert.equal(opcionesApiOffline('GET', target), null);
    assert.equal(opcionesApiOffline('POST', target), null);
  });
}

test('rechaza metodo no autorizado en una ruta conocida', () => {
  assert.equal(opcionesApiOffline('DELETE', '/api/v1/accounts'), null);
  assert.equal(opcionesApiOffline('POST', '/api/v1/accounts'), null);
  assert.equal(opcionesApiOffline('GET', '/api/v1/movements/sync'), null);
});

test('no propaga redirecciones aunque el upstream responda con Location', () => {
  let codigo;
  let consumido = false;
  let terminado = false;
  reenviarRespuestaOffline(
    {
      statusCode: 302,
      headers: { location: 'https://externo.test' },
      resume() {
        consumido = true;
      },
      pipe() {
        assert.fail('no redireccionar');
      },
    },
    {
      writeHead(status, headers) {
        codigo = status;
        assert.equal(headers, undefined);
      },
      end() {
        terminado = true;
      },
    },
  );
  assert.equal(codigo, 502);
  assert.ok(consumido && terminado);
});
