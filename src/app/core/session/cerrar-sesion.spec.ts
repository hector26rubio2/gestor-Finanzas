import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BloqueoDeSesion } from './bloqueo-de-sesion';
import { limpiarBloqueoDePrueba } from '@testing/bloqueo-de-prueba';
import { FinanceApiClient } from '@core/api/api-client';
import { RemoteBootstrap } from './remote-bootstrap';
import { RUNTIME_CONFIG } from '../arranque/runtime';
import { AppStore } from '@core/state/store';
import { USUARIO_DE_PRUEBA } from '@testing/usuario-de-prueba';
import { arranqueDe } from '@testing/arranque-de-prueba';

const sesionDePrueba = {
  user: { id: 'u1', displayName: 'Valentina', email: 'v@example.test', isActive: true },
  organization: { id: 'o1', name: 'Personal', slug: 'p', baseCurrency: 'COP', isActive: true, createdAt: '' },
  capabilities: [],
  organizations: [],
  expiresAt: '',
  permissions: ['dashboard.ver'],
};

describe('cerrar sesion', () => {
  function montar(api: Partial<FinanceApiClient> = {}) {
    window.__FINANZAS_CONFIG__ = { apiBaseUrl: 'https://api.example.test' };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'login', children: [] },
          { path: 'dashboard', children: [] },
        ]),
        {
          provide: RUNTIME_CONFIG,
          useValue: { apiBaseUrl: 'https://api.example.test' },
        },
        { provide: FinanceApiClient, useValue: { session: vi.fn(() => of(null)), ...api } },
      ],
    });
    return TestBed.inject(RemoteBootstrap);
  }

  beforeEach(() => {
    TestBed.resetTestingModule();
    limpiarBloqueoDePrueba();
  });
  afterEach(limpiarBloqueoDePrueba);

  it('mantiene el cierre sin red tras recarga y conserva comprobantes y borradores de la pestaña', async () => {
    const sinRed = vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
    const logout = vi.fn(() => of(void 0));
    const bootstrap = vi.fn(() => of(arranqueDe(sesionDePrueba)));
    sessionStorage.setItem('finanzas.recibo.demo.destinos', 'comprobante');
    sessionStorage.setItem('finanzas.borrador.demo', 'borrador');
    try {
      const primera = montar({ logout, bootstrap });
      await primera.initialize();
      await primera.cerrarSesion();
      expect(primera.bloqueo.estado()).toMatchObject({ compartido: true, confirmado: false });
      sinRed.mockReturnValue(true);
      const trasRecarga = montar({ logout, bootstrap });
      await trasRecarga.start();
      await trasRecarga.pollSession();
      // La consulta offline no inicializa una sesión por red ni usa datos remotos.
      expect(bootstrap).not.toHaveBeenCalled();
      expect(logout).not.toHaveBeenCalled();
      expect(TestBed.inject(AppStore).user()).toBeNull();
      expect(sessionStorage.getItem('finanzas.recibo.demo.destinos')).toBe('comprobante');
      expect(sessionStorage.getItem('finanzas.borrador.demo')).toBe('borrador');
    } finally {
      sessionStorage.removeItem('finanzas.recibo.demo.destinos');
      sessionStorage.removeItem('finanzas.borrador.demo');
      sinRed.mockRestore();
    }
  });

  it('una respuesta de la cookie anterior no levanta el bloqueo y el intento nuevo confirmado sí', async () => {
    const bootstrap = vi.fn(() => of(arranqueDe(sesionDePrueba)));
    const arranque = montar({ bootstrap, logout: vi.fn(() => throwError(() => new Error('sin red'))) });
    await arranque.initialize();
    await arranque.cerrarSesion();

    const intento = arranque.bloqueo.inicioExplicito();
    expect(await arranque.confirmarInicioExplicito(intento)).toBe(false);
    expect(TestBed.inject(AppStore).user()).toBeNull();
    expect(arranque.bloqueo.estado()?.confirmado).toBe(false);

    bootstrap.mockReturnValueOnce(of(arranqueDe({ ...sesionDePrueba, loginAttempt: intento.id })));
    expect(await arranque.confirmarInicioExplicito(intento)).toBe(true);
    expect(TestBed.inject(AppStore).user()?.id).toBe(sesionDePrueba.user.id);
    expect(arranque.bloqueo.estado()).toBeNull();
  });

  it('un cierre posterior prevalece sobre un inicio explícito que todavía esperaba la API', async () => {
    const enEspera = new Subject<ReturnType<typeof arranqueDe>>();
    const arranque = montar({ bootstrap: vi.fn(() => enEspera) });
    arranque.bloqueo.cerrar();
    const primero = arranque.bloqueo.inicioExplicito();
    const enVuelo = arranque.confirmarInicioExplicito(primero);
    const ultimo = new BloqueoDeSesion().cerrar();
    enEspera.next(arranqueDe({ ...sesionDePrueba, loginAttempt: primero.id }));
    expect(await enVuelo).toBe(false);
    expect(TestBed.inject(AppStore).user()).toBeNull();
    expect(TestBed.inject(AppStore).remoteState()).toBe('anonymous');
    expect(arranque.bloqueo.estado()?.id).toBe(ultimo);
  });

  it('iniciar un intento más reciente en la misma pestaña invalida el anterior', async () => {
    const arranque = montar({ bootstrap: vi.fn(() => of(arranqueDe(sesionDePrueba))) });
    arranque.bloqueo.cerrar();
    const anterior = arranque.bloqueo.inicioExplicito();
    arranque.bloqueo.inicioExplicito();
    const api = TestBed.inject(FinanceApiClient);
    expect(await arranque.confirmarInicioExplicito(anterior)).toBe(false);
    expect(api.bootstrap).not.toHaveBeenCalled();
    expect(arranque.bloqueo.estado()).not.toBeNull();
  });

  it('acepta un retorno Google solo si coincide con el intento de esa pestaña y la sesión autenticada', async () => {
    const previo = new BloqueoDeSesion();
    previo.cerrar();
    const intento = previo.inicioExplicito();
    expect(previo.guardarRetornoGoogle(intento)).toBe(true);
    const bootstrap = vi.fn(() => of(arranqueDe({ ...sesionDePrueba, loginAttempt: intento.id })));
    const arranque = montar({ bootstrap });
    const antes = window.location.href;
    try {
      window.history.replaceState(null, '', `/login?finIngreso=${intento.id}`);
      await arranque.start();
      expect(bootstrap).toHaveBeenCalledOnce();
      expect(arranque.bloqueo.estado()).toBeNull();
      expect(TestBed.inject(AppStore).user()?.id).toBe(sesionDePrueba.user.id);
      expect(window.location.search).not.toContain('finIngreso');
    } finally {
      window.history.replaceState(null, '', antes);
    }
  });

  it('no consulta bootstrap ante un retorno Google sin intento vigente en esta pestaña', async () => {
    const bloqueo = new BloqueoDeSesion();
    bloqueo.cerrar();
    const intento = bloqueo.inicioExplicito();
    const bootstrap = vi.fn(() => of(arranqueDe({ ...sesionDePrueba, loginAttempt: intento.id })));
    const arranque = montar({ bootstrap });
    const antes = window.location.href;
    try {
      window.history.replaceState(null, '', `/login?finIngreso=${intento.id}`);
      await arranque.start();
      expect(bootstrap).not.toHaveBeenCalled();
      expect(arranque.bloqueo.estado()).not.toBeNull();
      expect(TestBed.inject(AppStore).user()).toBeNull();
    } finally {
      window.history.replaceState(null, '', antes);
    }
  });

  it('si el servidor no responde, la sesion local se cierra igual', async () => {
    const logout = vi.fn(() => throwError(() => new Error('sin red')));
    const arranque = montar({ logout } as unknown as Partial<FinanceApiClient>);
    const store = TestBed.inject(AppStore);
    const router = TestBed.inject(Router);
    store.user.set(USUARIO_DE_PRUEBA);
    await router.navigateByUrl('/dashboard');

    await arranque.cerrarSesion();

    expect(logout).toHaveBeenCalledOnce();
    expect(arranque.bloqueo.estado()?.confirmado).toBe(false);
    expect(store.user()).toBeNull();
    expect(router.url).toBe('/login');
  });

  it('el sondeo no vuelve a entrar despues de cerrar sesion', async () => {
    const sesion = {
      user: { id: 'u1', displayName: 'Valentina', email: 'v@example.test', isActive: true },
      organization: { id: 'o1', name: 'Personal', slug: 'p', baseCurrency: 'COP', isActive: true, createdAt: '' },
      capabilities: [],
      organizations: [],
      expiresAt: '',
      permissions: ['dashboard.ver'],
    };
    const bootstrap = vi.fn(() => of(arranqueDe(sesion)));
    const arranque = montar({
      logout: vi.fn(() => of(void 0)),
      bootstrap,
    } as unknown as Partial<FinanceApiClient>);
    const store = TestBed.inject(AppStore);
    store.user.set(USUARIO_DE_PRUEBA);

    await arranque.cerrarSesion();
    const llamadasAlCerrar = bootstrap.mock.calls.length;

    await arranque.pollSession();

    expect(bootstrap.mock.calls.length).toBe(llamadasAlCerrar);
    expect(store.user()).toBeNull();
  });

  it('deja el estado en anonimo, no en cargando', async () => {
    const arranque = montar({
      logout: vi.fn(() => of(void 0)),
    } as unknown as Partial<FinanceApiClient>);
    const store = TestBed.inject(AppStore);
    store.user.set(USUARIO_DE_PRUEBA);

    await arranque.cerrarSesion();

    expect(store.remoteState()).toBe('anonymous');
  });

  it('detiene las nuevas lecturas locales mientras el servidor confirma el cierre', async () => {
    const remoto = new Subject<void>();
    const logout = vi.fn(() => remoto);
    const arranque = montar({ logout } as unknown as Partial<FinanceApiClient>);
    const store = TestBed.inject(AppStore);
    store.user.set(USUARIO_DE_PRUEBA);
    store.remoteState.set('ready');

    const cierre = arranque.cerrarSesion();
    expect(logout).toHaveBeenCalledTimes(1);
    expect(store.user()).toBeNull();
    expect(store.remoteState()).toBe('anonymous');

    remoto.next();
    await cierre;
    expect(TestBed.inject(Router).url).toBe('/login');
    expect(arranque.bloqueo.estado()?.confirmado).toBe(true);
  });

  it('envía el contexto observado en memoria al cerrar, sin tratarlo como credencial', async () => {
    const logout = vi.fn(() => of(void 0));
    const sessionInstance = 'c19342db57fd4dfcb8a3042ffc515cc3';
    const sesion = {
      user: { id: 'u1', displayName: 'Valentina', email: 'v@example.test', isActive: true },
      organization: { id: 'o1', name: 'Personal', slug: 'p', baseCurrency: 'COP', isActive: true, createdAt: '' },
      capabilities: [],
      organizations: [],
      expiresAt: '',
      permissions: ['dashboard.ver'],
      sessionInstance,
    };
    const arranque = montar({ logout, bootstrap: vi.fn(() => of(arranqueDe(sesion))) });

    await arranque.initialize();
    await arranque.cerrarSesion();

    expect(logout).toHaveBeenCalledExactlyOnceWith(sessionInstance);
    expect(Object.values(localStorage)).not.toContain(sessionInstance);
    expect(Object.values(sessionStorage)).not.toContain(sessionInstance);
  });

  it('cierra tambien la sesion del servidor cuando la hay', async () => {
    const logout = vi.fn(() => of(void 0));
    const arranque = montar({ logout } as unknown as Partial<FinanceApiClient>);
    TestBed.inject(AppStore).user.set(USUARIO_DE_PRUEBA);

    await arranque.cerrarSesion();

    expect(logout).toHaveBeenCalledTimes(1);
  });
});
