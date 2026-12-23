import { DestroyRef, Injectable, Injector, computed, inject, signal } from '@angular/core';
import type { ApiBootstrap } from '@core/api';
import { P } from '@core/modelo/permissions';
import { AppStore, CAPABILITIES, FEATURES } from '@core/state';
import { BloqueoDeSesion } from '@core/session/bloqueo-de-sesion';
import { todayIso } from '@core/utils/dates';
import { RepositorioBorradoresOffline, EPOCA_BORRADORES } from './borradores-offline-repositorio';
import type { BorradorOffline, IntencionBorradorOffline, CatalogoBorradoresOffline } from './borrador-offline';
import {
  confirmarSincronizacionDesdeBootstrap,
  guardarNuevoBorrador,
  type ConfirmacionSync,
} from './sincronizacion-offline';
import { SincronizacionOffline } from './sincronizacion-offline.service';

type Modo = 'offline' | 'revision' | 'online' | null;

/** El estado visual del borrador nunca entra al AppStore. Las frases son argumentos
 * efímeros; la llave no sale del repositorio. */
@Injectable({ providedIn: 'root' })
export class BorradoresOffline {
  private readonly injector = inject(Injector);
  private readonly store = inject(AppStore);
  private readonly caps = inject(CAPABILITIES);
  private readonly funciones = inject(FEATURES);
  private readonly bloqueo = inject(BloqueoDeSesion);
  private readonly destruir = inject(DestroyRef);
  private readonly repo = new RepositorioBorradoresOffline();
  private readonly confirmada = signal<ConfirmacionSync | null>(null);
  private readonly lista = signal<readonly BorradorOffline[]>([]);
  private readonly catalogoActual = signal<CatalogoBorradoresOffline | null>(null);
  private readonly modoActual = signal<Modo>(null);
  readonly modo = this.modoActual.asReadonly();
  readonly borradores = this.lista.asReadonly();
  readonly catalogo = this.catalogoActual.asReadonly();
  readonly tieneBoveda = signal(false);
  readonly preparando = signal(false);
  readonly ocupado = signal(false);
  readonly resultadoPreparacion = signal<'preparada' | 'existenteOError' | null>(null);
  readonly sincronizando = signal<ReadonlySet<string>>(new Set());
  readonly puedePreparar = computed(() => {
    const c = this.confirmada();
    return !!c && this.permisoOnline(c);
  });
  readonly puedeRecuperar = computed(() => this.puedePreparar() && this.tieneBoveda());
  private token: string | null = null;
  private generacion = 0;
  private temporizador?: ReturnType<typeof setTimeout>;
  private vigilar?: ReturnType<typeof setInterval>;
  private iniciado = false;

  iniciar(): void {
    if (this.iniciado || typeof window === 'undefined') return;
    this.iniciado = true;
    const alOnline = () => this.invalidar();
    const alOffline = () => {
      this.confirmada.set(null);
      this.cerrar();
    };
    const almacenamiento = (e: StorageEvent) => {
      if (
        e.key === null ||
        e.key === EPOCA_BORRADORES ||
        (this.bloqueo.perteneceAlBloqueo(e.key) && this.bloqueo.sincronizar())
      )
        this.cerrar();
    };
    const enfoque = () => void this.verificar();
    window.addEventListener('online', alOnline);
    window.addEventListener('offline', alOffline);
    window.addEventListener('storage', almacenamiento);
    window.addEventListener('pageshow', enfoque);
    document.addEventListener('visibilitychange', enfoque);
    this.destruir.onDestroy(() => {
      window.removeEventListener('online', alOnline);
      window.removeEventListener('offline', alOffline);
      window.removeEventListener('storage', almacenamiento);
      window.removeEventListener('pageshow', enfoque);
      document.removeEventListener('visibilitychange', enfoque);
      this.cerrar();
    });
  }

  private permisoOnline(c: ConfirmacionSync): boolean {
    return (
      typeof navigator !== 'undefined' &&
      navigator.onLine &&
      !this.bloqueo.sincronizar() &&
      this.store.remoteState() === 'ready' &&
      this.store.user()?.id === c.userId &&
      this.store.organization()?.id === c.organizationId &&
      this.caps.allows(P.movimientos.crear) &&
      this.caps.allows(P.cuentas.ver) &&
      this.funciones.enabled('offline.sync') &&
      this.funciones.enabled('movements') &&
      this.funciones.enabled('accounts')
    );
  }
  /** El bootstrap se procesa sin autenticar ni modificar el estado de la app. */
  async confirmarOnline(boot: ApiBootstrap, vigente: () => boolean): Promise<void> {
    let c: ConfirmacionSync | null = null;
    try {
      c = await confirmarSincronizacionDesdeBootstrap(boot);
    } catch {
      /* fail closed */
    }
    if (!vigente()) return;
    const anterior = this.confirmada();
    if (!c || !this.permisoOnline(c) || (anterior && anterior.alcance !== c.alcance)) {
      if (anterior || this.modo()) this.invalidar();
      if (!c || !this.permisoOnline(c)) return;
    }
    this.confirmada.set(c);
    try {
      const existe = await this.repo.existeBoveda(c, () => vigente() && this.permisoOnline(c!));
      if (vigente() && this.confirmada()?.alcance === c.alcance) this.tieneBoveda.set(existe);
    } catch {
      /* nunca crear ni reemplazar si no se puede verificar la bóveda */
    }
  }
  async preparar(frase: string, vigente: () => boolean): Promise<void> {
    const c = this.confirmada();
    if (!c || !this.permisoOnline(c) || !vigente()) return;
    this.preparando.set(true);
    this.resultadoPreparacion.set(null);
    try {
      await this.repo.prepararNueva(
        c,
        frase,
        () => vigente() && this.permisoOnline(c) && this.confirmada()?.alcance === c.alcance,
      );
      this.tieneBoveda.set(true);
      this.resultadoPreparacion.set('preparada');
    } catch {
      // Una bóveda anterior nunca se reemplaza; se recupera tras un desbloqueo explícito.
      this.resultadoPreparacion.set('existenteOError');
    } finally {
      this.preparando.set(false);
    }
  }
  async desbloquearOffline(alcance: string, frase: string, vigente: () => boolean): Promise<void> {
    try {
      await this.repo.desbloquearOffline(alcance, frase, vigente);
      this.modoActual.set('offline');
      await this.refrescar();
      this.programarVigilancia();
    } catch {
      this.cerrar(); /* La consulta de saldos sigue disponible sin cola. */
    }
  }
  private async confirmarFresca(): Promise<ConfirmacionSync | null> {
    const c = await this.injector.get(SincronizacionOffline).confirmarParaBoveda();
    if (!c || !this.permisoOnline(c)) return null;
    this.confirmada.set(c);
    return c;
  }
  async revisar(frase: string): Promise<boolean> {
    if (this.ocupado()) return false;
    this.cerrar();
    const gen = this.generacion;
    this.ocupado.set(true);
    try {
      const c = await this.confirmarFresca();
      if (!c || gen !== this.generacion) return false;
      const permiso = () => this.permisoOnline(c) && this.confirmada()?.alcance === c.alcance;
      const revision = await this.repo.previsualizarRecuperacion(c, frase, permiso);
      if (gen !== this.generacion || !permiso()) return false;
      this.token = revision.token;
      this.lista.set(revision.borradores);
      this.catalogoActual.set(c.catalogo);
      this.modoActual.set('revision');
      this.programarVigilancia(Math.min(c.expiraEn, Date.now() + 60_000));
      return true;
    } catch {
      this.cerrar();
      return false;
    } finally {
      this.ocupado.set(false);
    }
  }
  async autorizarRevision(): Promise<boolean> {
    const token = this.token;
    if (!token || this.modo() !== 'revision' || this.ocupado()) return false;
    const gen = this.generacion;
    this.ocupado.set(true);
    try {
      const c = await this.confirmarFresca();
      if (!c || gen !== this.generacion) {
        this.cerrar();
        return false;
      }
      await this.repo.autorizarRecuperacion(
        c,
        token,
        () => this.permisoOnline(c) && this.confirmada()?.alcance === c.alcance,
      );
      if (gen !== this.generacion) return false;
      this.token = null;
      this.modoActual.set('online');
      await this.refrescar();
      this.programarVigilancia();
      return true;
    } catch {
      this.cerrar();
      return false;
    } finally {
      this.ocupado.set(false);
    }
  }
  async guardar(intencion: IntencionBorradorOffline): Promise<boolean> {
    if (this.modo() !== 'offline' || this.ocupado()) return false;
    this.ocupado.set(true);
    try {
      await guardarNuevoBorrador(this.repo, intencion, todayIso());
      await this.refrescar();
      return true;
    } catch {
      return false;
    } finally {
      this.ocupado.set(false);
    }
  }
  async sincronizar(id: string): Promise<void> {
    if (this.modo() !== 'online' || this.sincronizando().size > 0) return;
    const gen = this.generacion;
    this.sincronizando.set(new Set([id]));
    try {
      await this.injector.get(SincronizacionOffline).reintentar(id, this.repo);
      if (gen === this.generacion) await this.refrescar();
    } finally {
      if (gen === this.generacion) this.sincronizando.set(new Set());
    }
  }
  cerrarOffline(): void {
    if (this.modo() === 'offline') this.cerrar();
  }
  cerrar(): void {
    this.generacion++;
    this.repo.cerrar();
    this.token = null;
    clearTimeout(this.temporizador);
    clearInterval(this.vigilar);
    this.modoActual.set(null);
    this.lista.set([]);
    this.catalogoActual.set(null);
    this.sincronizando.set(new Set());
  }
  invalidar(): void {
    this.confirmada.set(null);
    this.tieneBoveda.set(false);
    this.repo.invalidar();
    this.cerrar();
  }
  private async refrescar(): Promise<void> {
    const gen = this.generacion;
    const contexto = this.repo.contexto();
    if (!contexto) {
      this.cerrar();
      return;
    }
    const lista = await this.repo.listar();
    if (gen !== this.generacion || !(await this.repo.vigente(contexto.alcance))) {
      if (gen === this.generacion) this.cerrar();
      return;
    }
    this.catalogoActual.set(contexto.catalogo);
    this.lista.set(lista);
  }
  private programarVigilancia(expira = this.repo.contexto()?.expiraEn ?? 0): void {
    clearTimeout(this.temporizador);
    clearInterval(this.vigilar);
    this.temporizador = setTimeout(() => this.cerrar(), Math.max(0, expira - Date.now()));
    this.vigilar = setInterval(() => void this.verificar(), 2_000);
  }
  private async verificar(): Promise<void> {
    const modo = this.modo();
    const gen = this.generacion;
    if (!modo) return;
    if (modo === 'revision') {
      const c = this.confirmada();
      if (!c || !this.permisoOnline(c)) this.cerrar();
      return;
    }
    const contexto = this.repo.contexto();
    if ((!contexto || !(await this.repo.vigente(contexto.alcance))) && gen === this.generacion) this.cerrar();
  }
}
