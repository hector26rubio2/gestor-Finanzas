import { computed, inject, Injectable, linkedSignal, type Signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { crearLecturaDeMovimientos } from '@shared/movements/lectura-de-movimientos';
import { API_TRANSPORT, ApiRequestError } from '@core/http/api-http-client';
import { AppStore, CAPABILITIES, type RegistroDesdePlan } from '@core/state';
import { I18nService } from '@core/i18n';
import { toMovement } from '@core/modelo/mappers/movements.mapper';
import { prepararRegistroDelPlan } from '../dominio/registro-de-ejecucion-del-plan';
import { DashboardsApi, FinanceApiClient } from '@core/api';
import { firstValueFrom } from 'rxjs';
import type { TipoDeAccionDelPlan, AccionPrevistaDelPlan } from '../dominio/ejecucion-del-plan';

export const OBJETIVOS_DE_EJECUCION = {
  'plan.deudas': { ruta: 'debts', permiso: 'planificacion.deudas.ver' },
  'plan.compras': { ruta: 'purchases', permiso: 'planificacion.compras.ver' },
  'plan.vacaciones': { ruta: 'vacations', permiso: 'planificacion.vacaciones.ver' },
  'plan.inversiones': { ruta: 'investments', permiso: 'planificacion.inversiones.ver' },
} as const;

export type ObjetivoDeEjecucion = keyof typeof OBJETIVOS_DE_EJECUCION;
export interface ApiAccionDelPlan {
  readonly id: string;
  readonly planId: string;
  readonly key: string;
  readonly type: TipoDeAccionDelPlan;
  readonly month: string;
  readonly name: string;
  readonly amount: number;
  readonly currency: string;
  readonly targetId?: string | null;
  readonly categoryId?: string | null;
  readonly confirmedAt?: string | null;
  readonly movementId?: string | null;
  readonly actualDate?: string | null;
  readonly actualAmount?: number | null;
}

export const uuidDeAccion = (valor?: string): string | undefined =>
  valor?.match(/(?:^|:)([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})(?:$|:)/i)?.[1];

@Injectable({ providedIn: 'root' })
export class EjecucionDelPlanApi {
  private readonly transport = inject(API_TRANSPORT);
  private readonly api = inject(FinanceApiClient);
  private readonly store = inject(AppStore);
  private readonly i18n = inject(I18nService);
  private readonly permisos = inject(CAPABILITIES);
  readonly puedeCrear = computed(() => this.permisos.allows('planificacion.planes.crear'));
  readonly puedeLeerMovimientos = computed(() => this.permisos.allows('movimientos.detalle.ver'));
  readonly objetivosVisibles = computed(() =>
    (Object.keys(OBJETIVOS_DE_EJECUCION) as ObjetivoDeEjecucion[]).filter((tipo) =>
      this.permisos.allows(OBJETIVOS_DE_EJECUCION[tipo].permiso),
    ),
  );
  private readonly cache = linkedSignal<{
    contexto: { clave: string };
    tipos: Partial<Record<ObjetivoDeEjecucion, readonly ApiAccionDelPlan[]>>;
    estados: Partial<Record<ObjetivoDeEjecucion, 'cargando' | 'lista' | 'error' | 'denegada'>>;
  }>(() => ({ contexto: { clave: this.organizacion() }, tipos: {}, estados: {} }));
  private secuencia = 0;
  private readonly lecturas = new Map<ObjetivoDeEjecucion, number>();
  readonly acciones = computed(() => this.cache().tipos);
  readonly consultando = computed(() => Object.values(this.cache().estados).includes('cargando'));
  readonly fallo = computed(() =>
    Object.values(this.cache().estados).some((estado) => estado === 'error' || estado === 'denegada'),
  );
  denegado(tipo: ObjetivoDeEjecucion): boolean {
    return this.cache().estados[tipo] === 'denegada';
  }

  constructor() {
    inject(DashboardsApi)
      .planEliminado?.pipe(takeUntilDestroyed())
      .subscribe(({ tipo, id, pendingActions }) => {
        if (pendingActions !== 'delete' || !this.objetivosVisibles().includes(tipo as ObjetivoDeEjecucion)) return;
        const objetivo = tipo as ObjetivoDeEjecucion;
        const org = this.cache().contexto;
        const acciones = this.acciones()[objetivo];
        if (acciones)
          this.guardar(
            org,
            objetivo,
            acciones.filter((a) => a.planId !== id || !!a.confirmedAt || !!a.movementId),
          );
        // Descarta una GET anterior al borrado y vuelve a consultar el estado confirmado por el servidor.
        void this.actualizar(objetivo).catch(() => undefined);
      });
  }
  private organizacion() {
    const organizacion = this.store.organization()?.id;
    const usuario = this.store.user()?.id;
    return organizacion && usuario ? organizacion + ':' + usuario + ':' + this.objetivosVisibles().join(',') : '';
  }
  private ruta(tipo: ObjetivoDeEjecucion) {
    return '/api/v1/planning/execution/' + OBJETIVOS_DE_EJECUCION[tipo].ruta;
  }

  private vigente(contexto: { clave: string }, tipo: ObjetivoDeEjecucion): boolean {
    return !!contexto.clave && contexto === this.cache().contexto && this.objetivosVisibles().includes(tipo);
  }

  private guardar(contexto: { clave: string }, tipo: ObjetivoDeEjecucion, acciones: readonly ApiAccionDelPlan[]) {
    if (!this.vigente(contexto, tipo)) return;
    this.cache.update((prev) => ({
      ...prev,
      tipos: { ...prev.tipos, [tipo]: acciones },
      estados: { ...prev.estados, [tipo]: 'lista' },
    }));
  }

  async actualizar(tipo: ObjetivoDeEjecucion) {
    const org = this.cache().contexto;
    if (!this.vigente(org, tipo)) return;
    const lectura = ++this.secuencia;
    this.lecturas.set(tipo, lectura);
    this.cache.update((prev) => ({ ...prev, estados: { ...prev.estados, [tipo]: 'cargando' } }));
    const vigente = () => this.vigente(org, tipo) && this.lecturas.get(tipo) === lectura;
    try {
      const acciones = await firstValueFrom(
        this.transport.request<readonly ApiAccionDelPlan[]>({ method: 'GET', path: this.ruta(tipo) }),
      );
      if (vigente()) this.guardar(org, tipo, acciones);
    } catch (error) {
      if (vigente()) {
        const denegada = error instanceof ApiRequestError && (error.status === 401 || error.status === 403);
        this.cache.update((prev) => {
          const tipos = { ...prev.tipos };
          if (denegada) delete tipos[tipo];
          return { ...prev, tipos, estados: { ...prev.estados, [tipo]: denegada ? 'denegada' : 'error' } };
        });
        throw error;
      }
    }
  }

  actualizarVisibles(): Promise<unknown> {
    return Promise.allSettled(this.objetivosVisibles().map((tipo) => this.actualizar(tipo)));
  }
  async publicar(tipo: ObjetivoDeEjecucion, planId: string, acciones: readonly AccionPrevistaDelPlan[]) {
    const org = this.cache().contexto;
    const publicadas = await firstValueFrom(
      this.transport.request<readonly ApiAccionDelPlan[]>({
        method: 'POST',
        path: this.ruta(tipo),
        body: {
          planId,
          actions: acciones.map((a) => ({
            key: a.clave,
            type: a.tipo,
            month: a.mes + '-01',
            name: a.nombre,
            amount: a.monto,
            currency: a.moneda,
            targetId: uuidDeAccion(a.destinoId),
          })),
        },
      }),
    );
    if (!this.vigente(org, tipo)) return;
    this.lecturas.set(tipo, ++this.secuencia);
    const otras = (this.acciones()[tipo] ?? []).filter((x) => x.planId !== planId);
    this.guardar(org, tipo, [...otras, ...publicadas]);
  }

  async confirmar(tipo: ObjetivoDeEjecucion, id: string, body: { movementId?: string; reservedAmount?: number }) {
    const org = this.cache().contexto;
    const accion = await firstValueFrom(
      this.transport.request<ApiAccionDelPlan>({
        method: 'POST',
        path: this.ruta(tipo) + '/' + encodeURIComponent(id) + '/confirm',
        body,
      }),
    );
    if (!this.vigente(org, tipo)) return;
    this.lecturas.set(tipo, ++this.secuencia);
    this.guardar(
      org,
      tipo,
      (this.acciones()[tipo] ?? []).map((x) => (x.id === accion.id ? accion : x)),
    );
  }

  consultarMovimiento(id: string) {
    return firstValueFrom(this.api.movement(id));
  }

  inversionesEn(moneda: string | undefined) {
    return this.store.data().investments.filter((inversion) => inversion.currency === moneda);
  }

  crearLecturaDeRecientes(activa: Signal<boolean>) {
    return crearLecturaDeMovimientos(
      computed(() => (activa() && this.puedeLeerMovimientos() ? {} : null)),
      { maximoDePaginas: 1 },
    );
  }

  async abrirMovimiento(id: string): Promise<void> {
    if (!this.puedeLeerMovimientos()) return;
    if (!this.store.movimiento(id)) {
      const remoto = await this.consultarMovimiento(id);
      this.store.recordarMovimientos([toMovement(this.i18n, this.store.kindCatalog(), remoto)]);
    }
    this.store.inspect('movement', id);
  }

  rutaDeRegistro(accion: ApiAccionDelPlan) {
    return prepararRegistroDelPlan(accion.type, this.store.categories()).ruta;
  }

  abrirFormulario(
    accion: ApiAccionDelPlan,
    inversionDeDestino: string,
    alGuardar: NonNullable<RegistroDesdePlan['alGuardar']>,
  ): void {
    const org = this.store.organization()?.id;
    const usuario = this.store.user()?.id;
    const plan: RegistroDesdePlan = {
      clave: 'ejecucion-' + accion.id,
      nombre: accion.name,
      montoSugerido: accion.amount,
      tipo: accion.type,
      moneda: accion.currency,
      categoria: this.store.categories().find((c) => c.id === accion.categoryId && c.isActive && c.type === 2)?.name,
      alGuardar: async (movementId) => {
        if (org === this.store.organization()?.id && usuario === this.store.user()?.id) await alGuardar(movementId);
      },
    };
    if (
      accion.type === 'abono' &&
      accion.targetId &&
      this.store.tarjetasCrudas().some((c) => c.id === accion.targetId)
    ) {
      this.store.abonoDesdePlan.set({ ...plan, tarjetaId: accion.targetId });
      this.store.inspect('card', accion.targetId);
      this.store.cardPaymentMode.set(true);
      return;
    }
    const targetId = (accion.targetId ?? inversionDeDestino) || undefined;
    const kind =
      accion.type === 'compra'
        ? 'expense'
        : accion.type === 'abono'
          ? 'debt-payment'
          : accion.type === 'inversion'
            ? 'investment-operation'
            : '';
    if (!kind || (accion.type !== 'compra' && !targetId)) return;
    this.store.form.set({ kind, targetId, importeSugerido: accion.amount, ejecucionPlan: plan });
  }

  mensaje(error: unknown): string {
    if (error instanceof ApiRequestError && error.status === 404)
      return 'No se encontró el plan, la acción o el movimiento.';
    return error instanceof ApiRequestError ? error.message : 'No se pudo completar la acción. Intenta de nuevo.';
  }
}
