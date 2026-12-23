import { Location } from '@angular/common';
import { Provider } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { RemoteBootstrap } from '@core/session';
import { AppStore } from '@core/state';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { arranqueDe } from '@testing/arranque-de-prueba';
import { limpiarBloqueoDePrueba } from '@testing/bloqueo-de-prueba';
import { pruebaRender } from '@app/testing/prueba-render';
import { TransportFalso } from '@app/testing/transport-falso';
import { pantallaDe } from '@app/testing/pantalla-de-prueba';
import { LoginComponent } from './login';
import { LoginFachada } from './login.fachada';

/**
 * Specs de la pantalla de acceso (ticket 02).
 *
 * Nota sobre CSRF: la obtención del token CSRF vive en `HttpApiTransport`
 * (GET /api/v1/auth/csrf antes de cualquier petición no segura, con
 * reintentos ante `security.csrf_invalid`) y ya está cubierta en
 * `core/api/api-client.spec.ts`. En estos specs, `TransportFalso` sustituye
 * esa capa entera, así que el login llega directo a `POST /api/v1/auth/login`
 * sin paso previo de CSRF: no se puede (ni hace falta) asertarlo aquí.
 */
describe('pantalla de acceso', () => {
  afterEach(limpiarBloqueoDePrueba);
  const METODOS = 'GET /api/v1/auth/methods';
  const LOGIN = 'POST /api/v1/auth/login';

  interface Montado {
    fixture: ComponentFixture<LoginComponent>;
    component: LoginFachada;
    store: AppStore;
    transport: TransportFalso;
    escribir(selector: string, valor: string): void;
    pantalla(): HTMLElement;
    aviso(): string | null;
    espera(): Promise<void>;
  }

  const montar = async (
    transport: TransportFalso,
    opciones: {
      returnUrl?: string;
      movil?: boolean;
      tableta?: boolean;
      tabletaHorizontal?: boolean;
      escritorio?: boolean;
    } = {},
  ): Promise<Montado> => {
    const resultado = pruebaRender(LoginComponent, {
      transport,
      providers: [
        ...(opciones.movil ? [pantallaDe('compacto')] : []),
        ...(opciones.escritorio ? [pantallaDe('expandido')] : []),
        ...(opciones.tableta ? [pantallaDe('medio')] : []),
        ...(opciones.tabletaHorizontal ? [pantallaDe('amplio')] : []),
        provideRouter([]) as unknown as Provider, // EnvironmentProviders no entra en el Provider[] del harness
        { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'https://api.prueba.test' } },
      ],
    });
    resultado.store.remoteState.set('anonymous');
    resultado.store.remoteError.set('');
    if (opciones.returnUrl !== undefined) {
      const route = TestBed.inject(ActivatedRoute);
      Object.defineProperty(route.snapshot, 'queryParamMap', {
        value: convertToParamMap({ returnUrl: opciones.returnUrl }),
        configurable: true,
      });
    }
    resultado.cambios();
    await resultado.fixture.whenStable();
    resultado.fixture.detectChanges();
    const pantalla = () => resultado.fixture.nativeElement as HTMLElement;
    const escribir = (selector: string, valor: string) => {
      const input = pantalla().querySelector<HTMLInputElement>(selector)!;
      input.value = valor;
      input.dispatchEvent(new Event('input'));
    };
    return {
      fixture: resultado.fixture,
      component: resultado.component.f,
      store: resultado.store,
      transport: resultado.transport,
      escribir,
      pantalla,
      aviso: () => {
        resultado.fixture.detectChanges();
        return pantalla().querySelector('p[role="alert"]')?.textContent?.trim() ?? null;
      },
      espera: async () => {
        await resultado.fixture.whenStable();
        resultado.fixture.detectChanges();
      },
    };
  };

  const escribe = (montado: Montado, usuario: string, contrasena: string) => {
    montado.escribir('input[autocomplete="username"]', usuario);
    montado.escribir('input[autocomplete="current-password"]', contrasena);
    return { userName: usuario.trim(), password: contrasena };
  };

  /**
   * jsdom no implementa navegaciones completas; si `location` no es
   * sustituible (es "unforgeable" en jsdom) el intento solo queda registrado
   * como aviso: lo que el componente hace antes del salto es lo testeado.
   */
  const silenciarNavegacionDePagina = (): void => {
    try {
      vi.spyOn(window.location, 'assign').mockImplementation(() => undefined);
    } catch {
      /* no-op */
    }
  };

  it('muestra google y el formulario con contraseña cuando el servidor los ofrece', async () => {
    const transport = new TransportFalso().responder(METODOS, { body: { google: true, password: true } });
    const montado = await montar(transport);
    await montado.espera();

    expect(montado.component.methods()).toEqual({ google: true, password: true });
    expect(montado.component.showPassword()).toBe(true);
    expect(montado.component.showGoogle()).toBe(true);
    expect(montado.pantalla().querySelector('form')).not.toBeNull();
    expect(montado.pantalla().querySelector('a.api-login')).not.toBeNull();
  });

  it('permite mostrar y ocultar la contraseña también en pantallas amplias sin enviar el formulario', async () => {
    const transport = new TransportFalso().responder(METODOS, { body: { google: true, password: true } });
    const montado = await montar(transport, { escritorio: true });
    const campo = montado.pantalla().querySelector<HTMLInputElement>('#login-clave-escritorio')!;
    const boton = montado.pantalla().querySelector<HTMLButtonElement>('form button[aria-pressed]')!;
    montado.escribir('#login-clave-escritorio', 'dato-sintetico');
    expect(campo.type).toBe('password');
    expect(boton.type).toBe('button');
    boton.click();
    await montado.espera();
    expect(campo.type).toBe('text');
    expect(campo.value).toBe('dato-sintetico');
    expect(boton.getAttribute('aria-pressed')).toBe('true');
    boton.click();
    await montado.espera();
    expect(campo.type).toBe('password');
    expect(campo.value).toBe('dato-sintetico');
  });

  it('sin acceso con contraseña en el servidor, no se muestra el formulario', async () => {
    const transport = new TransportFalso().responder(METODOS, { body: { google: true, password: false } });
    const montado = await montar(transport);
    await montado.espera();

    expect(montado.component.methods()).toEqual({ google: true, password: false });
    expect(montado.component.showPassword()).toBe(false);
    expect(montado.pantalla().querySelector('form')).toBeNull();
    expect(montado.pantalla().querySelector('a.api-login')).not.toBeNull();
  });

  it('si la consulta de métodos falla, la pantalla no se rompe y la contraseña queda oculta', async () => {
    const transport = new TransportFalso().responder(METODOS, {
      error: { status: 503, code: 'system.error' },
    });
    const montado = await montar(transport);
    await montado.espera();

    expect(montado.component.methods()).toBeNull();
    expect(montado.component.showPassword()).toBe(false);
    expect(montado.component.showGoogle()).toBe(true);
  });

  it('exige usuario y contraseña antes de consultar la API', async () => {
    silenciarNavegacionDePagina();
    const transport = new TransportFalso()
      .responder(METODOS, { body: { google: true, password: true } })
      .responder(LOGIN, { body: null });
    const montado = await montar(transport);
    // campos vacíos: el propio componente valida antes de pedir la API
    montado.component.userName = '';
    montado.component.password = '';
    montado.fixture.detectChanges();

    await montado.component.loginWithPassword();
    // campos vacíos: el propio componente valida antes de pedir la API
    expect(montado.aviso()).toBe('Escribe tu usuario y tu contraseña.');
    expect(montado.component.passwordError()).toBe(montado.component.i18n.t('login.password.required'));
    expect(montado.transport.peticiones.map((p) => `${p.method} ${p.path}`)).toEqual([METODOS]);

    montado.escribir('input[autocomplete="username"]', 'lectora');
    await montado.component.loginWithPassword();
    expect(montado.aviso()).toBe('Escribe tu usuario y tu contraseña.');
    expect(montado.transport.peticiones.map((p) => `${p.method} ${p.path}`)).toEqual([METODOS]);
  });

  it('bloquea el formulario mientras la petición está en vuelo', async () => {
    silenciarNavegacionDePagina();
    const transport = new TransportFalso()
      .responder(METODOS, { body: { google: true, password: true } })
      .responder(LOGIN, { latenciaMs: 25, body: null });
    const montado = await montar(transport);
    montado.escribir('input[autocomplete="username"]', 'lectora');
    montado.escribir('input[autocomplete="current-password"]', 'secreta');

    void montado.component.loginWithPassword();
    montado.fixture.detectChanges();
    expect(montado.component.signingIn()).toBe(true);
    expect(montado.pantalla().querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(true);

    await new Promise((resolucion) => setTimeout(resolucion, 40));
    expect(montado.component.signingIn()).toBe(true); // el éxito no desbloquea: salta a página completa
  });

  it('manda el usuario recortado a la API y limpia la contraseña al entrar', async () => {
    silenciarNavegacionDePagina();
    const transport = new TransportFalso()
      .responder(METODOS, { body: { google: true, password: true } })
      .responder(LOGIN, { body: null });
    const montado = await montar(transport);
    escribe(montado, '  lectora  ', 'secreta');

    await montado.component.loginWithPassword();

    expect(montado.transport.peticiones.find((p) => p.path === '/api/v1/auth/login')).toMatchObject({
      method: 'POST',
      path: '/api/v1/auth/login',
      body: { userName: 'lectora', password: 'secreta' },
    });
    expect(montado.component.password).toBe('');
    expect(montado.component.passwordError()).toBe('');
  });

  it('un inicio de contraseña explícito pide una correlación y levanta la barrera al confirmarla', async () => {
    const instancia = 'c19342db57fd4dfcb8a3042ffc515cc3';
    const datos = {
      user: { id: 'u1', displayName: 'Valentina', email: 'v@example.test', isActive: true },
      organization: { id: 'o1', name: 'Personal', slug: 'p', baseCurrency: 'COP', isActive: true, createdAt: '' },
      capabilities: [],
      organizations: [],
      expiresAt: '',
      permissions: ['dashboard.ver'],
    };
    const transport = new TransportFalso()
      .responder(METODOS, { body: { google: false, password: true } })
      .responder(LOGIN, { body: null });
    const montado = await montar(transport);
    const bloqueo = TestBed.inject(RemoteBootstrap).bloqueo;
    bloqueo.cerrar();
    const intento = bloqueo.inicioExplicito();
    vi.spyOn(bloqueo, 'inicioExplicito').mockReturnValue(intento);
    transport.responder('GET /api/v1/bootstrap', {
      body: arranqueDe({ ...datos, loginAttempt: intento.id, sessionInstance: instancia }),
    });
    escribe(montado, 'lectora', 'prueba-ficticia');
    await montado.component.loginWithPassword();
    expect(transport.peticiones.find((p) => p.path === '/api/v1/auth/login')?.body).toMatchObject({
      loginAttempt: intento.id,
    });
    expect(montado.store.user()?.id).toBe(datos.user.id);
    expect(bloqueo.estado()).toBeNull();
  });

  it.each([{ movil: true }, { tableta: true }, { escritorio: true }])(
    'distingue cierre local de cierre remoto en $movil $tableta $escritorio',
    async (dispositivo) => {
      const transport = new TransportFalso().responder(METODOS, { body: { google: true, password: true } });
      const montado = await montar(transport, dispositivo);
      const bloqueo = TestBed.inject(RemoteBootstrap).bloqueo;
      const id = bloqueo.cerrar();
      await montado.espera();
      const aviso = () =>
        montado.pantalla().querySelector('[data-slot=aviso-cierre-sesion][role=status]')?.textContent?.trim();
      expect(aviso()).toBe(montado.component.i18n.t('login.closedLocal'));
      bloqueo.confirmarCierre(id);
      await montado.espera();
      expect(aviso()).toBe(montado.component.i18n.t('login.closedRemote'));
    },
  );

  it.each([{ movil: true }, { tableta: true }, { escritorio: true }])(
    'Recordar dispositivo está desmarcado y envía opt-in para ambos métodos en $movil $tableta $escritorio',
    async (dispositivo) => {
      silenciarNavegacionDePagina();
      const transport = new TransportFalso()
        .responder(METODOS, { body: { google: true, password: true, rememberDevice: true } })
        .responder(LOGIN, { body: null });
      const montado = await montar(transport, dispositivo);
      const control = montado
        .pantalla()
        .querySelector<HTMLElement>('[role=checkbox][id="login-recordar-dispositivo"]')!;
      expect(control).not.toBeNull();
      expect(control.getAttribute('aria-checked')).toBe('false');
      expect(new URL(montado.component.googleLoginUrl()).searchParams.has('rememberDevice')).toBe(false);
      control.click();
      await montado.espera();
      expect(montado.component.recordarDispositivo()).toBe(true);
      expect(new URL(montado.component.googleLoginUrl()).searchParams.get('rememberDevice')).toBe('true');
      escribe(montado, 'lectora', 'clave-ficticia');
      await montado.component.loginWithPassword();
      expect(transport.peticiones.find((p) => p.path === '/api/v1/auth/login')?.body).toMatchObject({
        rememberDevice: true,
      });
      expect(Object.keys(localStorage).some((key) => /remember|recordar/i.test(key))).toBe(false);
      expect(Object.keys(sessionStorage).some((key) => /remember|recordar/i.test(key))).toBe(false);
    },
  );

  it('no ofrece Recordar dispositivo si el servidor no lo anuncia', async () => {
    const transport = new TransportFalso().responder(METODOS, { body: { google: true, password: false } });
    const montado = await montar(transport);
    expect(montado.pantalla().querySelector('#login-recordar-dispositivo')).toBeNull();
    expect(new URL(montado.component.googleLoginUrl()).searchParams.has('rememberDevice')).toBe(false);
  });

  it('las credenciales inválidas (401) muestran el mensaje específico y dejan reintentar', async () => {
    const transport = new TransportFalso()
      .responder(METODOS, { body: { google: true, password: true } })
      .responder(LOGIN, { error: { status: 401, code: 'authorization.invalid' } });
    const montado = await montar(transport);
    escribe(montado, 'lectora', 'clave-mal');

    await montado.component.loginWithPassword();

    expect(montado.component.passwordError()).toBe('Usuario o contraseña incorrectos.');
    expect(montado.aviso()).toBe('Usuario o contraseña incorrectos.');
    expect(montado.component.signingIn()).toBe(false);
    expect(montado.component.password).toBe('');
  });

  it('el bloqueo por intentos repetidos (429) anuncia que espere un minuto', async () => {
    const transport = new TransportFalso()
      .responder(METODOS, { body: { google: true, password: true } })
      .responder(LOGIN, { error: { status: 429, code: 'authorization.throttled' } });
    const montado = await montar(transport);
    escribe(montado, 'lectora', 'clave');

    await montado.component.loginWithPassword();

    expect(montado.component.passwordError()).toBe('Demasiados intentos. Espera un minuto y vuelve a probar.');
    expect(montado.component.signingIn()).toBe(false);
  });

  it('cuando el servidor no ofrece acceso con contraseña (404/503) lo explica', async () => {
    for (const status of [404, 503]) {
      const transport = new TransportFalso()
        .responder(METODOS, { body: { google: true, password: true } })
        .responder(LOGIN, { error: { status, code: 'system.notfound' } });
      const montado = await montar(transport);
      escribe(montado, 'lectora', 'clave');

      await montado.component.loginWithPassword();

      expect(montado.component.passwordError()).toBe('El acceso con contraseña no está disponible en este servidor.');
    }
  });

  it('un rechazo del servidor (403, 409, 422) no culpa a la conexión', async () => {
    for (const status of [403, 409, 422]) {
      const transport = new TransportFalso()
        .responder(METODOS, { body: { google: true, password: true } })
        .responder(LOGIN, { error: { status, code: 'user.super_admin_already_exists' } });
      const montado = await montar(transport);
      escribe(montado, 'lectora', 'clave');

      await montado.component.loginWithPassword();

      expect(montado.component.passwordError()).toBe(
        'El servidor no permitió entrar con esta cuenta. Avisa a quien administra la aplicación.',
      );
    }
  });

  it('cualquier otro fallo anuncia que revise la conexión', async () => {
    const transport = new TransportFalso()
      .responder(METODOS, { body: { google: true, password: true } })
      .responder(LOGIN, { error: { status: 500, code: 'system.error' } });
    const montado = await montar(transport);
    escribe(montado, 'lectora', 'clave');

    await montado.component.loginWithPassword();

    expect(montado.component.passwordError()).toBe(
      'No se pudo iniciar sesión. Revisa la conexión e inténtalo de nuevo.',
    );
  });

  it('después de entrar con éxito prepara el salto a la URL pedida, no siempre al dashboard', async () => {
    silenciarNavegacionDePagina();
    const transport = new TransportFalso()
      .responder(METODOS, { body: { google: true, password: true } })
      .responder(LOGIN, { body: null });
    const montado = await montar(transport, { returnUrl: '/movements?pagina=3' });
    escribe(montado, 'lectora', 'secreta');
    const preparar = vi.spyOn(TestBed.inject(Location), 'prepareExternalUrl');

    await montado.component.loginWithPassword();

    expect(preparar).toHaveBeenCalledWith('/movements?pagina=3');
  });

  it('sin returnUrl pedida, el salto tras entrar va al dashboard', async () => {
    silenciarNavegacionDePagina();
    const transport = new TransportFalso()
      .responder(METODOS, { body: { google: true, password: true } })
      .responder(LOGIN, { body: null });
    const montado = await montar(transport);
    escribe(montado, 'lectora', 'secreta');
    const preparar = vi.spyOn(TestBed.inject(Location), 'prepareExternalUrl');

    await montado.component.loginWithPassword();

    expect(preparar).toHaveBeenCalledWith('/dashboard');
  });

  it('el enlace de Google recuerda a dónde volver tras autenticar', async () => {
    const transport = new TransportFalso().responder(METODOS, { body: { google: true, password: true } });
    const montado = await montar(transport, { returnUrl: '/movements?pagina=3' });

    expect(montado.component.googleLoginUrl()).toBe(
      `https://api.prueba.test/api/v1/auth/google?returnUrl=${encodeURIComponent(
        `${window.location.origin}/movements?pagina=3`,
      )}`,
    );
  });

  it('una returnUrl externa o peligrosa se ignora y se vuelve al dashboard', async () => {
    const transport = new TransportFalso().responder(METODOS, { body: { google: true, password: true } });
    const montado = await montar(transport, { returnUrl: 'https://otro.example/x' });

    expect(montado.component.googleLoginUrl()).toBe(
      `https://api.prueba.test/api/v1/auth/google?returnUrl=${encodeURIComponent(
        `${window.location.origin}/dashboard`,
      )}`,
    );
  });

  it('cuando no puede conectar, la pantalla explica el fallo y "Reintentar" vuelve a arrancar', async () => {
    const transport = new TransportFalso().responder(METODOS, { body: { google: true, password: true } });
    const montado = await montar(transport);
    const inicializar = vi.spyOn(TestBed.inject(RemoteBootstrap), 'initialize').mockResolvedValue();

    montado.store.remoteState.set('error');
    montado.store.remoteError.set('No se pudo hablar con el servidor.');
    montado.fixture.detectChanges();

    const alerta = montado.pantalla().querySelector('p[role="alert"]');
    expect(alerta?.textContent).toContain('No se pudo hablar con el servidor.');
    const boton = [...montado.pantalla().querySelectorAll('button')].find((b) => b.textContent?.includes('Reintentar'));
    expect(boton).not.toBeNull();
    boton!.click();
    expect(inicializar).toHaveBeenCalledOnce();
  });
  describe('móvil', () => {
    const METODOS_OK = { body: { google: true, password: true } };

    it('muestra el formulario y luego Google como botón secundario', async () => {
      const montado = await montar(new TransportFalso().responder(METODOS, METODOS_OK), { movil: true });
      await montado.espera();
      const pantalla = montado.pantalla();

      expect(pantalla.querySelector('[data-slot="login-movil"]')).not.toBeNull();
      expect(pantalla.querySelector('button[type="submit"]')?.textContent).toContain('Entrar');
      const google = pantalla.querySelector('a.api-login')!;
      expect(google.querySelector('svg')).not.toBeNull();
      expect(
        pantalla.querySelector('form')!.compareDocumentPosition(google) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });

    it('el ojo alterna la visibilidad de la contraseña con aria-pressed', async () => {
      const montado = await montar(new TransportFalso().responder(METODOS, METODOS_OK), { movil: true });
      await montado.espera();
      const campo = () => montado.pantalla().querySelector<HTMLInputElement>('input[autocomplete="current-password"]')!;
      const ojo = montado.pantalla().querySelector<HTMLButtonElement>('button[aria-pressed]')!;

      expect(campo().type).toBe('password');
      expect(ojo.getAttribute('aria-pressed')).toBe('false');
      ojo.click();
      montado.fixture.detectChanges();
      expect(campo().type).toBe('text');
      expect(ojo.getAttribute('aria-pressed')).toBe('true');
    });

    it('los campos tienen autocomplete y placeholder', async () => {
      const montado = await montar(new TransportFalso().responder(METODOS, METODOS_OK), { movil: true });
      await montado.espera();
      const usuario = montado.pantalla().querySelector<HTMLInputElement>('input[autocomplete="username"]')!;
      const clave = montado.pantalla().querySelector<HTMLInputElement>('input[autocomplete="current-password"]')!;

      expect(usuario.placeholder).not.toBe('');
      expect(clave.placeholder).not.toBe('');
    });

    it('idioma y tema salen del formulario como chips que abren su hoja', async () => {
      const montado = await montar(new TransportFalso().responder(METODOS, METODOS_OK), { movil: true });
      await montado.espera();
      const chips = [...montado.pantalla().querySelectorAll<HTMLButtonElement>('footer button')];

      expect(chips[0].textContent?.trim()).toBe('Idioma: Español');
      expect(chips[1].textContent?.trim()).toMatch(/^Tema: \S/);
      expect(montado.pantalla().querySelector('form fin-select')).toBeNull();
      montado.component.elegirIdioma('en-US');
      montado.component.elegirTema('sand');
      montado.fixture.detectChanges();
      expect(montado.store.preferences().locale).toBe('en-US');
      expect(montado.store.preferences().theme).toBe('sand');
    });

    it('las credenciales inválidas muestran el aviso', async () => {
      const transport = new TransportFalso()
        .responder(METODOS, METODOS_OK)
        .responder(LOGIN, { error: { status: 401, code: 'authorization.invalid' } });
      const montado = await montar(transport, { movil: true });
      escribe(montado, 'lectora', 'mal');

      await montado.component.loginWithPassword();

      expect(montado.aviso()).toBe('Usuario o contraseña incorrectos.');
    });
  });

  describe('tableta', () => {
    const METODOS_DE_PRUEBA = { body: { google: true, password: true } };

    it('vertical: tarjeta centrada ancha con la marca arriba, idioma y tema como selectores', async () => {
      const montado = await montar(new TransportFalso().responder(METODOS, METODOS_DE_PRUEBA), { tableta: true });
      await montado.espera();
      const pantalla = montado.pantalla();

      expect(pantalla.querySelector('[data-slot="login-tableta"]')).not.toBeNull();
      expect(pantalla.querySelector('[data-slot="login-movil"]')).toBeNull();
      expect(pantalla.querySelector('[data-slot="marca-de-login"]')).toBeNull();
      expect(pantalla.querySelector('[data-slot="formulario-de-login"]')?.className).toContain('max-w-[34rem]');
      expect(pantalla.querySelector('button[type="submit"]')?.textContent).toContain('Entrar');
      expect(pantalla.querySelector('a.api-login svg')).not.toBeNull();
      expect(pantalla.querySelectorAll('[data-slot="idioma-y-tema"] fin-select').length).toBe(2);
    });

    it('horizontal: dos paneles con la marca a la izquierda y el formulario a la derecha', async () => {
      const montado = await montar(new TransportFalso().responder(METODOS, METODOS_DE_PRUEBA), {
        tabletaHorizontal: true,
      });
      await montado.espera();
      const pantalla = montado.pantalla();

      expect(pantalla.querySelector('[data-slot="marca-de-login"]')).not.toBeNull();
      expect(pantalla.querySelector('[data-slot="formulario-de-login"] button[type="submit"]')).not.toBeNull();
      expect(pantalla.querySelector('[data-slot="login-movil"]')).toBeNull();
    });
  });
});
