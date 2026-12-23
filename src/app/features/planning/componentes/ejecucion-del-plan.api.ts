import { computed, inject, Injectable, signal, type Signal } from '@angular/core';
import { crearLecturaDeMovimientos } from '@shared/movements/lectura-de-movimientos';
import { API_TRANSPORT, ApiRequestError } from '@core/http/api-http-client';
import { AppStore, CAPABILITIES, type RegistroDesdePlan } from '@core/state';
import { I18nService } from '@core/i18n';
import { toMovement } from '@core/modelo/mappers/movements.mapper';
import { prepararRegistroDelPlan } from '../dominio/registro-de-ejecucion-del-plan';
import { FinanceApiClient } from '@core/api';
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
  private readonly cache = signal<{
    organizacion: string;
    tipos: Partial<Record<ObjetivoDeEjecucion, readonly ApiAccionDelPlan[]>>;
  }>({ organizacion: '', tipos: {} });
  readonly acciones = computed(() => (this.cache().organizacion === this.organizacion() ? this.cache().tipos : {}));
  readonly puedeCrear = computed(() => this.permisos.allows('planificacion.planes.crear'));
  readonly puedeLeerMovimientos = computed(() => this.permisos.allows('movimientos.detalle.ver'));
  readonly objetivosVisibles = computed(() =>
    (Object.keys(OBJETIVOS_DE_EJECUCION) as ObjetivoDeEjecucion[]).filter((tipo) =>
      this.permisos.allows(OBJETIVOS_DE_EJECUCION[tipo].permiso),
    ),
  );

  private organizacion() {
    const organizacion = this.store.organization()?.id;
    const usuario = this.store.user()?.id;
    return organizacion && usuario ? organizacion + ':' + usuario : '';
  }
  private ruta(tipo: ObjetivoDeEjecucion) {
    return '/api/v1/planning/execution/' + OBJETIVOS_DE_EJECUCION[tipo].ruta;
  }

  private guardar(organizacion: string, tipo: ObjetivoDeEjecucion, acciones: readonly ApiAccionDelPlan[]) {
    if (!organizacion || organizacion !== this.organizacion()) return;
    this.cache.update((prev) => ({
      organizacion,
      tipos: { ...(prev.organizacion === organizacion ? prev.tipos : {}), [tipo]: acciones },
    }));
  }

  async actualizar(tipo: ObjetivoDeEjecucion) {
    const org = this.organizacion();
    if (!org || !this.objetivosVisibles().includes(tipo)) return;
    const acciones = await firstValueFrom(
      this.transport.request<readonly ApiAccionDelPlan[]>({ method: 'GET', path: this.ruta(tipo) }),
    );
    this.guardar(org, tipo, acciones);
  }

  async publicar(tipo: ObjetivoDeEjecucion, planId: string, acciones: readonly AccionPrevistaDelPlan[]) {
    const org = this.organizacion();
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
    const otras = (this.acciones()[tipo] ?? []).filter((x) => x.planId !== planId);
    this.guardar(org, tipo, [...otras, ...publicadas]);
  }

  async confirmar(tipo: ObjetivoDeEjecucion, id: string, body: { movementId?: string; reservedAmount?: number }) {
    const org = this.organizacion();
    const accion = await firstValueFrom(
      this.transport.request<ApiAccionDelPlan>({
        method: 'POST',
        path: this.ruta(tipo) + '/' + encodeURIComponent(id) + '/confirm',
        body,
      }),
    );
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
