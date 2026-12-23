import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import type { ApiBootstrap } from '@core/api';
import { BloqueoDeSesion } from '@core/session/bloqueo-de-sesion';
import {
  EPOCA_OFFLINE,
  RepositorioConsultaOffline,
  type ConfirmacionOffline,
  type LecturaOffline,
} from './consulta-offline-repositorio';
import { copiaDesdeConfirmacion } from './consulta-offline-snapshot';
import { BorradoresOffline } from './borradores-offline.service';

/** La copia desbloqueada vive exclusivamente aquí, separada de AppStore.
 * Esta clase nunca autentica, rehidrata sesiones ni habilita permisos de API. */
@Injectable({ providedIn: 'root' })
export class ConsultaOffline {
  private readonly bloqueo = inject(BloqueoDeSesion);
  private readonly borradores = inject(BorradoresOffline);
  private readonly destruccion = inject(DestroyRef);
  private readonly repositorio = new RepositorioConsultaOffline();
  private readonly confirmada = signal<ConfirmacionOffline | null>(null);
  private readonly lectura = signal<LecturaOffline | null>(null);
  readonly disponible = signal(false);
  readonly sinConexion = signal(typeof navigator !== 'undefined' && navigator.onLine === false);
  readonly copia = this.lectura.asReadonly();
  readonly puedeGuardar = computed(() => !this.sinConexion() && this.confirmada() !== null);
  private generacion = 0;
  private temporizador?: ReturnType<typeof setTimeout>;
  private comprobacion?: ReturnType<typeof setInterval>;
  private confirmacionEnCurso = 0;
  private iniciado = false;

  iniciar(): void {
    if (this.iniciado || typeof window === 'undefined') return;
    this.iniciado = true;
    this.borradores.iniciar();
    this.sinConexion.set(navigator.onLine === false);
    const alConectar = () => {
      this.sinConexion.set(false);
      this.confirmacionEnCurso++;
      this.confirmada.set(null);
      this.cerrarLectura();
    };
    const alDesconectar = () => {
      this.sinConexion.set(true);
      this.confirmacionEnCurso++;
      this.confirmada.set(null);
      this.cerrarLectura();
      void this.refrescarDisponibilidad();
    };
    const alAlmacen = (evento: StorageEvent) => {
      if (this.bloqueo.perteneceAlBloqueo(evento.key) && this.bloqueo.sincronizar()) {
        this.invalidar();
        return;
      }
      if (evento.key === null || evento.key === EPOCA_OFFLINE) {
        this.confirmacionEnCurso++;
        this.confirmada.set(null);
        this.cerrarLectura();
        void this.refrescarDisponibilidad();
      }
    };
    const alEnfocar = () => {
      if (this.bloqueo.sincronizar()) this.invalidar();
      else void this.verificarLectura();
    };
    window.addEventListener('online', alConectar);
    window.addEventListener('offline', alDesconectar);
    window.addEventListener('storage', alAlmacen);
    window.addEventListener('pageshow', alEnfocar);
    document.addEventListener('visibilitychange', alEnfocar);
    this.destruccion.onDestroy(() => {
      window.removeEventListener('online', alConectar);
      window.removeEventListener('offline', alDesconectar);
      window.removeEventListener('storage', alAlmacen);
      window.removeEventListener('pageshow', alEnfocar);
      document.removeEventListener('visibilitychange', alEnfocar);
      this.cerrarLectura();
    });
    void this.refrescarDisponibilidad();
  }

  private permitidoOffline(): boolean {
    return this.sinConexion() && navigator.onLine === false && !this.bloqueo.sincronizar();
  }

  async refrescarDisponibilidad(): Promise<void> {
    const generacion = this.generacion;
    const disponible = !this.bloqueo.sincronizar() && (await this.repositorio.disponible());
    if (generacion === this.generacion) this.disponible.set(disponible);
  }

  /** Invocar únicamente con respuesta de bootstrap online que sigue vigente. */
  async confirmarOnline(boot: ApiBootstrap): Promise<void> {
    if (this.sinConexion() || navigator.onLine === false || this.bloqueo.sincronizar()) return;
    const solicitud = ++this.confirmacionEnCurso;
    this.confirmada.set(null);
    try {
      const confirmacion = await copiaDesdeConfirmacion(boot);
      if (solicitud !== this.confirmacionEnCurso || this.sinConexion() || this.bloqueo.sincronizar()) return;
      if (!confirmacion) {
        this.invalidar();
        return;
      }
      await this.repositorio.validarAlcance(confirmacion.alcance);
      if (solicitud !== this.confirmacionEnCurso || this.sinConexion() || this.bloqueo.sincronizar()) return;
      this.confirmada.set(confirmacion);
      await this.borradores.confirmarOnline(
        boot,
        () => solicitud === this.confirmacionEnCurso && !this.sinConexion() && !this.bloqueo.sincronizar(),
      );
      await this.refrescarDisponibilidad();
    } catch {
      /* Índice o WebCrypto no disponibles: nunca degradar a texto plano. */
    }
  }

  async guardar(frase: string, confirmadaDesde = 0, prepararBorradores = false): Promise<void> {
    const confirmada = this.confirmada();
    const revision = this.confirmacionEnCurso;
    const permiso = () =>
      !!confirmada &&
      this.confirmada() === confirmada &&
      revision === this.confirmacionEnCurso &&
      !this.sinConexion() &&
      navigator.onLine !== false &&
      !this.bloqueo.sincronizar() &&
      confirmada.confirmadaEn >= confirmadaDesde &&
      Date.now() - confirmada.confirmadaEn <= 60_000;
    if (!confirmada || !permiso()) throw new Error('Se requiere confirmación online reciente.');
    await this.repositorio.guardar(confirmada, frase, permiso);
    if (prepararBorradores && permiso()) await this.borradores.preparar(frase, permiso);
    if (permiso()) await this.refrescarDisponibilidad();
  }

  async desbloquear(frase: string): Promise<void> {
    this.cerrarLectura();
    const generacion = this.generacion;
    const permitido = () => generacion === this.generacion && this.permitidoOffline();
    try {
      const lectura = await this.repositorio.desbloquear(frase, permitido);
      if (!permitido()) return;
      this.lectura.set(lectura);
      await this.borradores.desbloquearOffline(lectura.alcance, frase, permitido);
      if (!permitido()) return;
      this.temporizador = setTimeout(
        () => {
          this.cerrarLectura();
          void this.refrescarDisponibilidad();
        },
        Math.max(0, lectura.expiraEn - Date.now()),
      );
      this.comprobacion = setInterval(() => void this.verificarLectura(), 5_000);
    } catch (error) {
      if (generacion === this.generacion) await this.refrescarDisponibilidad();
      throw error;
    }
  }

  private async verificarLectura(): Promise<void> {
    const lectura = this.lectura();
    if (!lectura) return;
    if (lectura.expiraEn <= Date.now() || !this.permitidoOffline() || !(await this.repositorio.sigueVigente(lectura))) {
      if (this.lectura() === lectura) {
        this.cerrarLectura();
        void this.refrescarDisponibilidad();
      }
    }
  }
  cerrarLectura(): void {
    this.borradores.cerrarOffline();
    this.generacion++;
    clearTimeout(this.temporizador);
    clearInterval(this.comprobacion);
    this.lectura.set(null);
  }
  invalidar(): void {
    this.borradores.invalidar();
    this.confirmacionEnCurso++;
    this.confirmada.set(null);
    this.cerrarLectura();
    this.disponible.set(false);
    // invalidar() rota el marcador antes de esperar el borrado de IndexedDB.
    void this.repositorio.invalidar().catch(() => undefined);
  }
}
