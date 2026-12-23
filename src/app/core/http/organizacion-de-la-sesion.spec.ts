import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IR_AL_INICIO } from '@core/session/ir-al-inicio';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { ApiRequest, HttpApiTransport } from './api-http-client';
import { OrganizacionDeLaSesion } from './organizacion-de-la-sesion';

const BASE = 'https://api.example.test';
const CABECERA = 'X-Organization-Id';

describe('cada petición dice para qué organización es', () => {
  const irAlInicio = vi.fn<() => void>();

  function montar(organizacion: string | null) {
    window.__FINANZAS_CONFIG__ = { apiBaseUrl: BASE };
    irAlInicio.mockClear();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        HttpApiTransport,
        { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: BASE } },
        { provide: IR_AL_INICIO, useValue: irAlInicio },
      ],
    });
    TestBed.inject(OrganizacionDeLaSesion).actual = organizacion;
    const transport = TestBed.inject(HttpApiTransport);
    const red = TestBed.inject(HttpTestingController);

    const pedir = (peticion: ApiRequest) => {
      const resultado = firstValueFrom(transport.request(peticion)).catch((error: unknown) => error);
      if (peticion.method !== 'GET')
        red.match(`${BASE}/api/v1/auth/csrf`).forEach((token) => token.flush({ token: 't' }));
      return { resultado, enviada: red.expectOne(`${BASE}${peticion.path}`) };
    };
    return { pedir, red };
  }

  it('descarta una respuesta anterior incluso al volver a la organización inicial', async () => {
    const { pedir } = montar('o1');
    const { enviada, resultado } = pedir({ method: 'GET', path: '/api/v1/accounts' });
    const sesion = TestBed.inject(OrganizacionDeLaSesion);
    sesion.actual = 'o2';
    sesion.actual = 'o1';
    enviada.flush({ id: 'vieja' });
    expect(await resultado).toMatchObject({ name: 'EmptyError' });
  });

  const rechazar = (enviada: TestRequest, code: string) =>
    enviada.flush({ code } satisfies Partial<HttpErrorResponse['error']>, { status: 403, statusText: 'Forbidden' });

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('las lecturas y las escrituras llevan la organización de la sesión cargada', () => {
    const { pedir } = montar('o1');

    for (const peticion of [
      { method: 'GET', path: '/api/v1/accounts' },
      { method: 'POST', path: '/api/v1/accounts' },
    ] as const) {
      const { enviada } = pedir(peticion);
      expect(enviada.request.headers.get(CABECERA)).toBe('o1');
      enviada.flush({});
    }
  });

  it('entrar, salir y cambiar de organización van sin ella', () => {
    const { pedir } = montar('o1');

    for (const peticion of [
      { method: 'POST', path: '/api/v1/auth/login' },
      { method: 'GET', path: '/api/v1/auth/methods' },
      { method: 'GET', path: '/api/v1/session' },
      { method: 'GET', path: '/api/v1/bootstrap' },
      { method: 'PUT', path: '/api/v1/session/organization' },
      { method: 'POST', path: '/api/v1/session/revoke-all' },
    ] as const) {
      const resultado = pedir(peticion);
      expect(resultado.enviada.request.headers.has(CABECERA)).toBe(false);
      resultado.enviada.flush({});
    }
  });

  it('no repite logout por CSRF obsoleto con la cookie que esté vigente después', async () => {
    const { pedir, red } = montar('o1');
    const path = '/api/v1/auth/logout';
    const instancia = 'c19342db57fd4dfcb8a3042ffc515cc3';
    const { resultado, enviada } = pedir({
      method: 'POST',
      path,
      headers: { 'X-Finanzas-Session-Instance': instancia },
    });
    expect(enviada.request.headers.get('X-Finanzas-Session-Instance')).toBe(instancia);
    expect(enviada.request.headers.has(CABECERA)).toBe(false);
    rechazar(enviada, 'security.csrf_invalid');
    expect(await resultado).toMatchObject({ status: 403 });
    red.expectNone(`${BASE}/api/v1/auth/csrf`);
    red.expectNone(`${BASE}${path}`);
  });

  it('la sincronización lleva la organización y sesión esperadas, además del CSRF normal', async () => {
    const { pedir } = montar('o1');
    const { resultado, enviada } = pedir({
      method: 'POST',
      path: '/api/v1/movements/sync',
      headers: { 'X-Organization-Id': 'o1', 'X-Finanzas-Session-Instance': 'c19342db57fd4dfcb8a3042ffc515cc3' },
      body: {},
    });
    expect(enviada.request.headers.get(CABECERA)).toBe('o1');
    expect(enviada.request.headers.get('X-Finanzas-Session-Instance')).toBe('c19342db57fd4dfcb8a3042ffc515cc3');
    expect(enviada.request.headers.get('X-CSRF-Token')).toBe('t');
    enviada.flush({ id: 'm1' });
    expect(await resultado).toEqual({ id: 'm1' });
  });

  it('no sobreescribe la organización esperada por una distinta ni envía el POST tras cambiar de organización durante CSRF', async () => {
    const { red } = montar('o1');
    const transport = TestBed.inject(HttpApiTransport);
    const peticion = {
      method: 'POST' as const,
      path: '/api/v1/movements/sync',
      headers: { 'X-Organization-Id': 'o2', 'X-Finanzas-Session-Instance': 'c19342db57fd4dfcb8a3042ffc515cc3' },
    };
    await expect(firstValueFrom(transport.request(peticion))).rejects.toMatchObject({
      status: 409,
      problem: { code: 'authentication.session_changed' },
    });
    red.expectNone(BASE + peticion.path);
    const resultado = firstValueFrom(
      transport.request({ ...peticion, headers: { ...peticion.headers, 'X-Organization-Id': 'o1' } }),
    );
    const csrf = red.expectOne(BASE + '/api/v1/auth/csrf');
    TestBed.inject(OrganizacionDeLaSesion).actual = 'o2';
    const rechazo = expect(resultado).rejects.toMatchObject({
      status: 409,
      problem: { code: 'authentication.session_changed' },
    });
    csrf.flush({ token: 't' });
    await rechazo;
    red.expectNone(BASE + peticion.path);
  });

  it('sin sesión cargada no inventa la cabecera', () => {
    const { pedir } = montar(null);

    const { enviada } = pedir({ method: 'GET', path: '/api/v1/bootstrap' });

    expect(enviada.request.headers.has(CABECERA)).toBe(false);
    enviada.flush({});
  });

  it('si la API dice que la organización ya no es la de la sesión, recarga la app', async () => {
    const { pedir } = montar('o1');
    const { resultado, enviada } = pedir({ method: 'POST', path: '/api/v1/accounts' });

    rechazar(enviada, 'organization.denied');

    await resultado;
    expect(irAlInicio).toHaveBeenCalledOnce();
  });

  it('otro rechazo no recarga nada', async () => {
    const { pedir } = montar('o1');
    const { resultado, enviada } = pedir({ method: 'GET', path: '/api/v1/accounts' });

    rechazar(enviada, 'authorization.denied');

    await resultado;
    expect(irAlInicio).not.toHaveBeenCalled();
  });

  it('un rechazo sin haber mandado la cabecera no entra en bucle de recargas', async () => {
    const { pedir } = montar(null);
    const { resultado, enviada } = pedir({ method: 'GET', path: '/api/v1/bootstrap' });

    rechazar(enviada, 'organization.denied');

    await resultado;
    expect(irAlInicio).not.toHaveBeenCalled();
  });
});
