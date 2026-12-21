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
import { Movement } from '@core/modelo/view-model';
import { SaldosService } from './saldos.service';
import { IR_AL_INICIO, seccionTrasCambiarOrganizacion } from './ir-al-inicio';
import { OrganizacionDeLaSesion } from '@core/http/organizacion-de-la-sesion';

const INTERVALO_MINIMO_AL_ENFOCAR_MS = 60_000;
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
  private started = false;

  private canal: EventSource | null = null;

  private cerradaAProposito = false;

  private identidad: string | null = null;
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
  }

  async start(): Promise<void> {
    if (this.started) return;
    this.started = true;
    await this.initialize();
    if (this.destroyRef.destroyed) return;
    const alEnfocar = () => {
      if (Date.now() - this.ultimaRevision >= INTERVALO_MINIMO_AL_ENFOCAR_MS) void this.cargarSesion();
    };
    window.addEventListener('focus', alEnfocar);
    this.destroyRef.onDestroy(() => {
      window.removeEventListener('focus', alEnfocar);
      this.canal?.close();
      this.canal = null;
    });
    this.escucharCambiosDeAcceso();
  }

  async initialize(): Promise<void> {
    this.cerradaAProposito = false;
    const generacion = ++this.generacion;
    this.organizacionDeLasPeticiones.actual = null;
    this.store.remoteState.set('loading');
    try {
      const boot = await firstValueFrom(this.api.bootstrap(todayIso()));
      if (generacion !== this.generacion || this.cerradaAProposito || this.destroyRef.destroyed) return;
      const session = boot.session;

      if (!session.permissions?.length) {
        this.store.remoteError.set(this.i18n.t('session.error.noPermissions'));
        this.store.remoteState.set('error');
        this.store.user.set(null);
        return;
      }
      if (!boot.featureFlags) throw new Error('No fue posible cargar la API.');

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
      this.store.remoteState.set('ready');
      this.escucharCambiosDeAcceso();
    } catch (error) {
      if (generacion !== this.generacion || this.cerradaAProposito || this.destroyRef.destroyed) return;
      if (error instanceof ApiRequestError && error.status === 401) {
        const authError = this.consumeAuthError();
        this.store.remoteError.set(authError ?? '');
        this.store.user.set(null);
        this.store.remoteState.set(authError ? 'error' : 'anonymous');
        return;
      }
      this.store.remoteError.set(error instanceof Error ? error.message : 'No fue posible cargar la API.');
      this.store.remoteState.set('error');
      this.store.user.set(null);
    }
  }

  cargando(clave: Carga): boolean {
    this.versionDeCargas();
    if (this.store.remoteState() !== 'ready') return false;
    const permiso = PERMISO_DE_CARGA[clave];
    if (permiso && !this.permisos.has(permiso)) return false;
    return this.enCurso.has(clave) || !(this.cargadas.has(clave) || this.fallidas.has(clave));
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

  private async cargarSesion(forzar = false): Promise<void> {
    if (this.cerradaAProposito) return;
    if (this.store.remoteState() === 'loading' || this.refrescando) return;
    this.refrescando = true;
    const categoriasAlPedir = this.store.categories();
    const generacion = this.generacion;
    this.ultimaRevision = Date.now();
    try {
      const boot = await firstValueFrom(this.api.bootstrap(todayIso()));
      if (generacion !== this.generacion || this.cerradaAProposito || this.destroyRef.destroyed) return;
      const session = boot.session;
      if (this.identidad !== null && esOtraOrganizacion(this.identidad, session)) {
        this.irAlInicio(seccionTrasCambiarOrganizacion(this.router.url));
        return;
      }
      if (this.identidad !== null && identidadDe(session) !== this.identidad) {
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
    } catch (error) {
      if (generacion !== this.generacion || this.cerradaAProposito || this.destroyRef.destroyed) return;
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
    if (typeof EventSource === 'undefined') return;
    if (this.canal) return;
    try {
      this.canal = new EventSource(`${this.store.runtime.apiBaseUrl}/api/v1/events`, {
        withCredentials: true,
      });
      this.canal.addEventListener('permisos', () => {
        if (!this.cerradaAProposito) void this.cargarSesion();
      });
    } catch {
      this.canal = null;
    }
  }

  async cerrarSesion(): Promise<void> {
    this.cerradaAProposito = true;
    this.generacion++;
    this.identidad = null;
    this.permisos = new Set();
    this.raw = emptyRaw();
    this.cargadas.clear();
    this.enCurso.clear();
    this.canal?.close();
    this.canal = null;

    try {
      await firstValueFrom(this.api.logout());
    } catch {}
    this.organizacionDeLasPeticiones.actual = null;

    this.store.remoteState.set('anonymous');
    clearAppearanceOverrides();
    this.store.user.set(null);
    this.store.form.set(null);
    this.store.inspector.set(null);
    this.reiniciarMovimientos();
    await this.router.navigateByUrl('/login', { replaceUrl: true });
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
