import { safeReturnPath } from './return-url';
import { DestroyRef, Injectable, effect, inject, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiWritesBus } from '@core/api/api-writes';
import { ApiBootstrap, ApiRequestError, ApiSession, FinanceApiClient } from '@core/api/api-client';
import { MovementKindCatalog } from '@core/utils/movement-kinds';
import { Router } from '@angular/router';
import {
  Carga,
  PERMISO_DE_CARGA,
  RawData,
  avisosDe,
  emptyRaw,
  esOtraOrganizacion,
  fusionarCatalogos,
  huellaDeCatalogos,
  identidadDe,
  mismaLista,
} from './remote-slices';
import { toViewData } from '../modelo/mappers/view-data.mapper';
import { toViewInvestment } from '../modelo/mappers/investments.mapper';
import { toViewUser } from '../modelo/mappers/session.mapper';
import { AppStore } from '@core/state/store';
import { recuperarColor } from '@core/state/colores-de-cuenta';
import { applyStoredAppearance, clearAppearanceOverrides, parsePalette } from '@core/state/theme';
import { mapaDesdeBootstrap } from '@core/saldos';
import { setCurrencyCatalog } from '@core/utils/money';
import { todayIso } from '@core/utils/dates';
import { I18nService } from '@core/i18n/i18n.service';
import { Movement, createEmptyData } from '@core/modelo/view-model';
import { ColaDeEnvios } from '@core/pwa/cola-de-envios';
import { ConsultaOffline } from '@core/pwa/consulta-offline.service';
import { AccionDeUsuario } from '@core/http/accion';
import { SaldosService } from './saldos.service';
import { IR_AL_INICIO, seccionTrasCambiarOrganizacion } from './ir-al-inicio';
import { OrganizacionDeLaSesion } from '@core/http/organizacion-de-la-sesion';
import { BloqueoDeSesion, IntentoDeAcceso, RETORNO_DE_INGRESO } from './bloqueo-de-sesion';

const INTERVALO_MINIMO_AL_ENFOCAR_MS = 60_000;
const ESPERA_PARA_AGRUPAR_CAMBIOS_MS = 400;
const PARTES_SIN_AVISO = new Set(['currencies', 'notifications', 'balances']);

@Injectable({ providedIn: 'root' })
export class RemoteBootstrap {
  private readonly api = inject(FinanceApiClient);
  private readonly store = inject(AppStore);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18nService);
  private readonly saldos = inject(SaldosService);
  private readonly escrituras = inject(ApiWritesBus);
  private readonly destroyRef = inject(DestroyRef);
  private readonly irAlInicio = inject(IR_AL_INICIO);
  private readonly organizacionDeLasPeticiones = inject(OrganizacionDeLaSesion);
  readonly bloqueo = inject(BloqueoDeSesion);
  private readonly consultaOffline = inject(ConsultaOffline);
  private readonly envios = inject(ColaDeEnvios);
  private readonly accion = inject(AccionDeUsuario);
  private started = false;

  private canal: EventSource | null = null;
  private canalInterrumpido = false;
  private refrescoPendiente?: ReturnType<typeof setTimeout>;

  private cerradaAProposito = false;

  private identidad: string | null = null;
  private instanciaSesion: string | undefined;
  private permisos = new Set<string>();
  private refrescando = false;
  private raw: RawData = emptyRaw();
  private huella = '';
  private ultimaRevision = 0;
  private generacion = 0;
  private readonly cargadas = new Set<Carga>();
  private readonly enCurso = new Map<Carga, Promise<void>>();
  private readonly fallidas = new Set<Carga>();
  private readonly versionDeCargas = signal(0);

  constructor() {
    effect(() => {
      const tipo = this.store.inspector()?.type;
      untracked(() => {
        if (tipo === 'investment') void this.asegurar('investments');
      });
    });
    let versionVista = this.escrituras.version();
    effect(() => {
      const version = this.escrituras.version();
      untracked(() => {
        if (version === versionVista) return;
        versionVista = version;
        void this.recargar('investments');
      });
    });
    effect(() => {
      if (this.envios.confirmados() > 0) untracked(() => this.refrescarPronto());
    });
  }

  async start(): Promise<void> {
    if (this.started) return;
    this.started = true;
    this.consultaOffline.iniciar();
    const alConectar = () => {
      // En un arranque frío offline no se cargó config.js; en este caso el
      // transporte no tiene URL. La recarga recupera la configuración online
      // y el arranque verifica la cookie de nuevo (respeta el cierre local).
      if (!this.store.runtime.apiBaseUrl) {
        window.location.reload();
        return;
      }
      if (this.sincronizarCierre()) {
        // La ruta offline pudo quedar activa tras cerrar en otra pestaña;
        // al recuperar la conexión solo se permite el inicio explícito.
        void this.router.navigateByUrl('/login', { replaceUrl: true }).catch(() => false);
        return;
      }
      if (this.sesionAbierta()) {
        void this.retomarSesion();
        return;
      }
      {
        const enCopia = this.router.url.split(/[?#]/)[0] === '/consulta-offline';
        const destino = safeReturnPath(this.router.parseUrl(this.router.url).queryParams['returnUrl']) ?? '/dashboard';
        void this.initialize()
          .then(() => {
            if (enCopia && !this.sincronizarCierre()) return this.router.navigateByUrl(destino, { replaceUrl: true });
            return false;
          })
          .catch(() => false);
      }
    };
    const alDesconectar = () => {
      if (this.sesionAbierta()) this.cerrarCanal();
      else this.suspenderPorDesconexion();
    };
    const alEnfocar = () => {
      if (!this.sincronizarCierre() && Date.now() - this.ultimaRevision >= INTERVALO_MINIMO_AL_ENFOCAR_MS)
        void this.cargarSesion();
    };
    const alCambiarBloqueo = (evento: StorageEvent) => {
      if (this.bloqueo.perteneceAlBloqueo(evento.key)) this.sincronizarCierre();
    };
    const alVolver = () => this.sincronizarCierre();
    window.addEventListener('storage', alCambiarBloqueo);
    window.addEventListener('pageshow', alVolver);
    window.addEventListener('focus', alEnfocar);
    window.addEventListener('online', alConectar);
    window.addEventListener('offline', alDesconectar);
    this.destroyRef.onDestroy(() => {
      window.removeEventListener('storage', alCambiarBloqueo);
      window.removeEventListener('pageshow', alVolver);
      window.removeEventListener('focus', alEnfocar);
      window.removeEventListener('online', alConectar);
      window.removeEventListener('offline', alDesconectar);
      this.canal?.close();
      this.canal = null;
    });

    if (navigator.onLine === false) {
      if (!this.sincronizarCierre()) this.suspenderPorDesconexion();
      return;
    }

    const retorno = new URL(window.location.href);
    const id = retorno.searchParams.get(RETORNO_DE_INGRESO);
    if (id !== null) {
      const intento = this.bloqueo.tomarRetornoGoogle(id, retorno.searchParams.has('authError'));
      retorno.searchParams.delete(RETORNO_DE_INGRESO);
      retorno.searchParams.delete('authError');
      window.history.replaceState(window.history.state, '', retorno);
      if (!intento || !(await this.confirmarInicioExplicito(intento))) {
        this.sincronizarCierre();
        this.store.remoteError.set(this.i18n.t('login.authError'));
        this.store.remoteState.set('error');
      } else {
        const destino = safeReturnPath(retorno.searchParams.get('returnUrl')) ?? '/dashboard';
        await this.router.navigateByUrl(destino, { replaceUrl: true }).catch(() => false);
      }
      return;
    }
    await this.initialize();
  }

  async initialize(): Promise<void> {
    await this.inicializar();
  }

  async confirmarInicioExplicito(intento: IntentoDeAcceso): Promise<boolean> {
    return this.inicializar(intento);
  }

  private async inicializar(intento?: IntentoDeAcceso): Promise<boolean> {
    if (intento ? !this.bloqueo.sigueVigente(intento) : this.sincronizarCierre()) return false;
    if (navigator.onLine === false) {
      this.suspenderPorDesconexion();
      return false;
    }
    const generacion = ++this.generacion;
    this.organizacionDeLasPeticiones.actual = null;
    // El formulario de un inicio explícito ya muestra su propio progreso. No desmontarlo antes de confirmar.
    if (!intento) this.store.remoteState.set('loading');
    try {
      const boot = await firstValueFrom(this.api.bootstrap(todayIso()));
      if (generacion !== this.generacion || this.destroyRef.destroyed) return false;
      if (intento && !this.bloqueo.sigueVigente(intento)) {
        this.sincronizarCierre();
        if (this.store.remoteState() === 'loading') this.store.remoteState.set('anonymous');
        return false;
      }
      if (!intento && this.sincronizarCierre()) return false;
      const session = boot.session;
      if (intento && session.loginAttempt !== intento.id) {
        this.consultaOffline.invalidar();
        this.store.remoteState.set('anonymous');
        return false;
      }

      if (!session.permissions?.length) {
        this.consultaOffline.invalidar();
        this.store.remoteError.set(this.i18n.t('session.error.noPermissions'));
        this.store.remoteState.set('error');
        this.store.user.set(null);
        return false;
      }
      if (!boot.featureFlags) throw new Error('No fue posible cargar la API.');
      if (intento) {
        if (!this.bloqueo.abrirTrasConfirmacion(intento)) {
          this.store.remoteState.set('anonymous');
          return false;
        }
        this.cerradaAProposito = false;
      }

      this.identidad = identidadDe(session);
      this.permisos = new Set(session.permissions);
      this.cargadas.clear();
      this.enCurso.clear();
      this.fallidas.clear();
      this.versionDeCargas.update((v) => v + 1);
      this.huella = huellaDeCatalogos(boot);
      this.ultimaRevision = Date.now();
      this.raw = fusionarCatalogos(emptyRaw(), boot);
      this.reiniciarMovimientos();
      if (boot.currencies?.length) setCurrencyCatalog(boot.currencies);
      this.aplicarAvisos(boot);
      this.aplicarDatos([]);
      this.aplicarPreferencias();
      this.aplicarSaldos(boot);
      this.aplicarSesion(session, boot.featureFlags);
      if (boot.omitted.some((omision) => omision.reason === 'failed' && !PARTES_SIN_AVISO.has(omision.part)))
        this.store.toast.set(this.i18n.t('shell.partialLoad'));
      this.store.remoteError.set('');
      this.store.remoteState.set('ready');
      await this.consultaOffline.confirmarOnline(boot);
      if (generacion !== this.generacion || this.destroyRef.destroyed) return false;
      this.escucharCambiosDeAcceso();
      void this.envios.enviar();
      return true;
    } catch (error) {
      if (generacion !== this.generacion || this.destroyRef.destroyed) return false;
      if (error instanceof ApiRequestError && (error.status === 401 || error.status === 403))
        this.consultaOffline.invalidar();
      if (intento) {
        this.store.remoteState.set('anonymous');
        return false;
      }
      if (this.sincronizarCierre()) return false;
      if (error instanceof ApiRequestError && error.status === 401) {
        const authError = this.consumeAuthError();
        this.store.remoteError.set(authError ?? '');
        this.store.user.set(null);
        this.store.remoteState.set(authError ? 'error' : 'anonymous');
        return false;
      }
      this.store.remoteError.set(error instanceof Error ? error.message : 'No fue posible cargar la API.');
      this.store.remoteState.set('error');
      this.store.user.set(null);
      return false;
    }
  }

  cargando(clave: Carga): boolean {
    this.versionDeCargas();
    if (this.store.remoteState() !== 'ready') return false;
    const permiso = PERMISO_DE_CARGA[clave];
    if (permiso && !this.permisos.has(permiso)) return false;
    return this.enCurso.has(clave) || !(this.cargadas.has(clave) || this.fallidas.has(clave));
  }

  falloDeCarga(clave: Carga): boolean {
    this.versionDeCargas();
    return this.store.remoteState() === 'ready' && this.fallidas.has(clave);
  }

  cargaConfirmada(clave: Carga): boolean {
    this.versionDeCargas();
    return this.store.remoteState() === 'ready' && this.cargadas.has(clave);
  }

  async asegurar(...claves: Carga[]): Promise<void> {
    await Promise.all(claves.map((clave) => this.cargarBajoDemanda(clave)));
  }

  private async recargar(clave: Carga): Promise<void> {
    if (this.store.remoteState() !== 'ready' || !this.cargadas.has(clave)) return;
    const generacion = this.generacion;
    try {
      const datos = await this.traer(clave);
      if (generacion !== this.generacion) return;
      this.raw = { ...this.raw, ...datos, categories: this.store.categories() };
      this.aplicarInversiones();
    } catch {}
  }

  private cargarBajoDemanda(clave: Carga): Promise<void> {
    if (this.store.remoteState() !== 'ready' || this.cargadas.has(clave)) return Promise.resolve();
    const permiso = PERMISO_DE_CARGA[clave];
    if (permiso && !this.permisos.has(permiso)) return Promise.resolve();
    const pendiente = this.enCurso.get(clave);
    if (pendiente) return pendiente;
    const generacion = this.generacion;
    const carga = this.traer(clave)
      .then((datos) => {
        if (generacion !== this.generacion) return;
        this.raw = { ...this.raw, ...datos, categories: this.store.categories() };
        this.cargadas.add(clave);
        this.fallidas.delete(clave);
        this.aplicarInversiones();
      })
      .catch(() => {
        if (generacion !== this.generacion) return;
        this.fallidas.add(clave);
        this.store.toast.set(this.i18n.t('shell.partialLoad'));
      })
      .finally(() => {
        if (this.enCurso.get(clave) === carga) this.enCurso.delete(clave);
        this.versionDeCargas.update((v) => v + 1);
      });
    this.enCurso.set(clave, carga);
    this.versionDeCargas.update((v) => v + 1);
    return carga;
  }

  private async traer(clave: Carga): Promise<Partial<RawData>> {
    switch (clave) {
      case 'investments':
        return { investments: await firstValueFrom(this.api.investments()) };
    }
  }

  private reiniciarMovimientos(): void {
    this.store.movimientosCargados.set(new Map());
    this.store.movimientosListos.set(false);
    this.store.remoteMovementPage.set(1);
    this.store.remoteMovementTotal.set(0);
    this.store.remoteMovementCursor.set(null);
    this.store.remoteMovementTotals.set(null);
  }

  // Una consulta de inversiones no tiene un nuevo catálogo de cuentas, tarjetas ni personas.
  private aplicarInversiones(): void {
    const investments = this.raw.investments.map(toViewInvestment);
    this.store.data.update((datos) => ({ ...datos, investments }));
  }
  private aplicarDatos(movimientos: Movement[]): void {
    const raw = this.raw;
    this.store.kindCatalog.set(new MovementKindCatalog(raw.movementKinds));
    const vista = toViewData(raw, movimientos);
    this.store.data.set({ ...vista, accounts: vista.accounts.map((cuenta) => recuperarColor(this.identidad, cuenta)) });
    this.store.categories.set(raw.categories);
    this.store.tarjetasCrudas.set(raw.cards);
  }

  private aplicarPreferencias(): void {
    const preferences = this.raw.preferences;
    if (preferences) {
      const custom = parsePalette(preferences.customThemeJson);
      this.store.preferences.update((value) => ({
        ...value,
        locale: preferences.language,
        theme: preferences.theme as typeof value.theme,
        font: preferences.font,
        density: preferences.density as typeof value.density,
        name: custom?.name ?? value.name,
        accent: custom?.accent ?? value.accent,
        primary: custom?.primary ?? custom?.accent ?? value.primary,
        secondary: custom?.secondary ?? value.secondary,
        text: custom?.text ?? value.text,
        surface: custom?.surface ?? value.surface,
        border: custom?.border ?? value.border,
        background: custom?.background ?? value.background,
        custom: custom?.custom === true,
        customSaved: custom?.saved ?? value.customSaved,
        radius: custom?.radius ?? value.radius,
      }));
      applyStoredAppearance(preferences, custom);
      this.store.disenoDelServidor.set({ json: preferences.dashboardLayoutJson ?? null });
    }
  }

  private aplicarAvisos(boot: ApiBootstrap): void {
    const { recientes, sinLeer } = avisosDe(boot);
    this.store.avisosRecientes.set(recientes);
    this.store.sinLeerMarcadas.set(new Set());
    this.store.sinLeerDelArranque.set(sinLeer);
  }

  private aplicarSaldos(boot: ApiBootstrap): void {
    this.store.saldosDelServidor.set(mapaDesdeBootstrap(boot.balances));
    this.store.saldosNoConfirmados.set(!boot.balances);
  }

  private aplicarSesion(session: ApiSession, flags: readonly { key: string; isEnabled: boolean }[] | null): void {
    this.instanciaSesion = session.sessionInstance ?? undefined;
    const user = toViewUser(session);
    const actual = this.store.user();
    const igual =
      !!actual &&
      actual.id === user.id &&
      actual.name === user.name &&
      actual.email === user.email &&
      actual.photoUrl === user.photoUrl &&
      mismaLista(actual.capabilities, user.capabilities);
    if (!igual) this.store.user.set(user);

    const monedaBase = session.organization.baseCurrency?.trim().toUpperCase();
    if (monedaBase?.length === 3 && monedaBase !== this.store.baseCurrency()) this.store.baseCurrency.set(monedaBase);

    this.organizacionDeLasPeticiones.actual = session.organization.id;
    const organization = { id: session.organization.id, name: session.organization.name };
    const org = this.store.organization();
    if (!org || org.id !== organization.id || org.name !== organization.name) this.store.organization.set(organization);

    const organizations = (session.organizations ?? []).map((x) => ({ id: x.id, name: x.name }));
    if (JSON.stringify(organizations) !== JSON.stringify(this.store.organizations()))
      this.store.organizations.set(organizations);

    if (!flags) return;
    const banderas = Object.fromEntries(flags.map((flag) => [flag.key, flag.isEnabled]));
    if (JSON.stringify(banderas) !== JSON.stringify(this.store.featureFlags())) this.store.featureFlags.set(banderas);
    this.store.featureFlagsLoaded.set(true);
  }

  private async cargarSesion(forzar = false, pasivo = false): Promise<void> {
    if (this.sincronizarCierre()) return;
    if (navigator.onLine === false || this.store.remoteState() === 'loading' || this.refrescando) return;
    this.refrescando = true;
    const categoriasAlPedir = this.store.categories();
    const generacion = this.generacion;
    this.ultimaRevision = Date.now();
    try {
      const boot = await firstValueFrom(pasivo ? this.api.bootstrap(todayIso(), true) : this.api.bootstrap(todayIso()));
      if (generacion !== this.generacion || this.destroyRef.destroyed || this.sincronizarCierre()) return;
      const session = boot.session;
      if (this.identidad !== null && esOtraOrganizacion(this.identidad, session)) {
        this.consultaOffline.invalidar();
        this.irAlInicio(seccionTrasCambiarOrganizacion(this.router.url));
        return;
      }
      if (this.identidad !== null && identidadDe(session) !== this.identidad) {
        this.consultaOffline.invalidar();
        this.refrescando = false;
        await this.initialize();
        return;
      }

      const ahora = new Set(session.permissions ?? []);
      const retiradas = [...this.cargadas].filter((clave) => {
        const permiso = PERMISO_DE_CARGA[clave];
        return permiso !== null && !ahora.has(permiso);
      });
      const vacio = emptyRaw();
      for (const clave of retiradas) {
        this.cargadas.delete(clave);
        this.raw = { ...this.raw, [clave]: vacio[clave] };
      }
      this.permisos = ahora;

      const huella = huellaDeCatalogos(boot);
      if (forzar || huella !== this.huella || retiradas.length) {
        this.huella = huella;
        const categories = this.store.categories();
        this.raw = fusionarCatalogos({ ...this.raw, categories }, boot);
        // Un alta o edición confirmada después de iniciar esta petición tiene prioridad.
        if (boot.categories && categories !== categoriasAlPedir) {
          this.raw = { ...this.raw, categories };
          this.huella = '';
        }
        this.aplicarAvisos(boot);
        this.aplicarDatos(this.store.data().movements);
        this.aplicarPreferencias();
        this.aplicarSaldos(boot);
      }
      this.aplicarSesion(session, boot.featureFlags);
      await this.consultaOffline.confirmarOnline(boot);
    } catch (error) {
      if (generacion !== this.generacion || this.cerradaAProposito || this.destroyRef.destroyed) return;
      if (error instanceof ApiRequestError && (error.status === 401 || error.status === 403))
        this.consultaOffline.invalidar();
      if (error instanceof ApiRequestError && error.status === 401) {
        this.canal?.close();
        this.canal = null;
        this.store.user.set(null);
        this.store.remoteState.set('anonymous');
        await this.pedirIniciarSesion();
        return;
      }
      if (forzar) this.store.toast.set(this.i18n.t('shell.partialLoad'));
    } finally {
      this.refrescando = false;
    }
  }

  private consumeAuthError(): string | null {
    const params = new URLSearchParams(window.location.search);
    if (!params.has('authError')) return null;
    params.delete('authError');
    const query = params.toString();
    window.history.replaceState(null, '', window.location.pathname + (query ? `?${query}` : ''));
    return this.i18n.t('login.authError');
  }

  private escucharCambiosDeAcceso(): void {
    if (this.store.remoteState() !== 'ready' || this.cerradaAProposito || typeof EventSource === 'undefined') return;
    if (this.canal) return;
    try {
      this.canal = new EventSource(`${this.store.runtime.apiBaseUrl}/api/v1/events`, {
        withCredentials: true,
      });
      this.canal.addEventListener('permisos', () => {
        if (!this.cerradaAProposito) void this.cargarSesion(false, true);
      });
      this.canal.addEventListener('datos', (aviso) => {
        if (aviso.data !== this.accion.ultimaConActividad()) this.refrescarPronto();
      });
      this.canal.addEventListener('error', () => (this.canalInterrumpido = true));
      this.canal.addEventListener('open', () => {
        if (!this.canalInterrumpido) return;
        this.canalInterrumpido = false;
        this.refrescarPronto();
        void this.envios.enviar();
      });
    } catch {
      this.canal = null;
    }
  }

  private cerrarCanal(): void {
    this.canal?.close();
    this.canal = null;
  }

  private sesionAbierta(): boolean {
    return this.store.remoteState() === 'ready' && !!this.store.user();
  }

  private async retomarSesion(): Promise<void> {
    await this.refrescarTodo();
    if (!this.sesionAbierta()) return;
    this.escucharCambiosDeAcceso();
    await this.envios.enviar();
  }

  private refrescarPronto(): void {
    clearTimeout(this.refrescoPendiente);
    this.refrescoPendiente = setTimeout(() => {
      if (this.refrescando) this.refrescarPronto();
      else void this.refrescarTodo();
    }, ESPERA_PARA_AGRUPAR_CAMBIOS_MS);
  }

  private async refrescarTodo(): Promise<void> {
    if (this.cerradaAProposito || !this.sesionAbierta()) return;
    await this.cargarSesion(true, true);
    if (!this.sesionAbierta()) return;
    this.store.invalidarListadoDeMovimientos();
    this.escrituras.notify();
  }

  private sincronizarCierre(): boolean {
    const anterior = this.bloqueo.estado()?.id;
    if (!this.bloqueo.sincronizar()) return this.cerradaAProposito;
    if (!this.cerradaAProposito || anterior !== this.bloqueo.estado()?.id) {
      this.limpiarSesionLocal();
      void this.router.navigateByUrl('/login', { replaceUrl: true }).catch(() => false);
    }
    return true;
  }

  private suspenderPorDesconexion(): void {
    // Una copia offline nunca mantiene una sesión 'ready'. No es un logout:
    // el retorno a la red debe consultar al servidor antes de recrearla.
    this.generacion++;
    this.identidad = null;
    this.permisos = new Set();
    this.raw = emptyRaw();
    this.cargadas.clear();
    this.enCurso.clear();
    this.fallidas.clear();
    this.canal?.close();
    this.canal = null;
    this.store.remoteState.set('anonymous');
    this.store.user.set(null);
    this.store.form.set(null);
    this.store.inspector.set(null);
    this.store.data.set(createEmptyData());
    this.store.categories.set([]);
    this.store.tarjetasCrudas.set([]);
    this.store.organization.set(null);
    this.store.organizations.set([]);
    this.store.saldosDelServidor.set(null);
    this.store.avisosRecientes.set([]);
    this.store.sinLeerDelArranque.set(0);
    this.store.sinLeerMarcadas.set(new Set());
    this.store.featureFlagsLoaded.set(false);
    this.reiniciarMovimientos();
    this.organizacionDeLasPeticiones.actual = null;
  }

  private limpiarSesionLocal(): void {
    this.consultaOffline.invalidar();
    this.instanciaSesion = undefined;
    this.cerradaAProposito = true;
    this.generacion++;
    this.identidad = null;
    this.permisos = new Set();
    this.raw = emptyRaw();
    this.cargadas.clear();
    this.enCurso.clear();
    this.canal?.close();
    this.canal = null;

    // Restaura el estado local antes de esperar la red: la vista anterior no debe iniciar nuevas lecturas.
    this.store.remoteState.set('anonymous');
    clearAppearanceOverrides();
    this.store.user.set(null);
    this.store.form.set(null);
    this.store.inspector.set(null);
    this.reiniciarMovimientos();
    this.organizacionDeLasPeticiones.actual = null;
    this.store.remoteError.set('');
  }

  async cerrarSesion(): Promise<void> {
    if (this.cerradaAProposito) return;
    const instancia = this.instanciaSesion;
    const id = this.bloqueo.cerrar();
    this.limpiarSesionLocal();
    const navegacion = this.router.navigateByUrl('/login', { replaceUrl: true }).catch(() => false);
    if (navigator.onLine !== false) {
      try {
        await firstValueFrom(this.api.logout(instancia));
        this.bloqueo.confirmarCierre(id);
      } catch {}
    }
    await navegacion;
  }

  private async pedirIniciarSesion(): Promise<void> {
    const volver = safeReturnPath(this.router.url);
    await this.router
      .navigate(['/login'], { replaceUrl: true, queryParams: volver ? { returnUrl: volver } : {} })
      .catch(() => false);
  }

  async actualizarDatos(): Promise<void> {
    await this.cargarSesion(true);
    await this.recargar('investments');
  }

  async pollSession(): Promise<void> {
    await this.cargarSesion();
  }
}
