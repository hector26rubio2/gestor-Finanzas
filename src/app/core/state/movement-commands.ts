import { inject, Injectable, Injector } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Movement } from '../modelo/view-model';
import { FinanceApiClient } from '@core/api/api-client';
import { ApiRequestError } from '@core/http/api-http-client';
import { P } from '@core/modelo/permissions';
import { toMovement } from '@core/modelo/mappers/movements.mapper';
import { I18nService } from '@core/i18n';
import { AppStore, CAPABILITIES, type RegistroDesdePlan } from './store';
import type { IntencionDeMovimiento } from './operacion/intencion';
import {
  CLAVE_DE_ERROR,
  type CodigoDeError,
  type EntornoDeOperacion,
  type OpcionesDeMapeo,
  type SolicitudDeOperacion,
  operacionCompartida,
  operar,
  repartoCompleto,
} from './operacion/operar';
import { puedeReversar, solicitudDeReverso } from './operacion/reverso';
import { LOAN_PRODUCT, ObligationsApi, type LoanProductKey } from '@core/api/obligations.api';
import type { ApiMovement, CreateMovementBody } from '@core/api/ledger.api';
import type { ApiSharedPurchase } from '@core/api/purchases.api';
import type { CreateRecurrenceBody } from '@core/api/recurrences.api';
import { MovementKind } from '@core/utils/movement-kinds';

const CODIGO_FECHA_FUTURA = 'movement.date_in_future';

function sinRespuestaConfirmada(error: unknown): boolean {
  return error instanceof ApiRequestError && (error.status === 0 || error.status >= 500);
}

export interface CondicionesDeCredito {
  readonly producto: LoanProductKey;
  readonly tasaMensual: number | null;
  readonly tasaMoraMensual?: number | null;
  readonly plazoMeses: number | null;
}

@Injectable({ providedIn: 'root' })
export class MovementCommands {
  private readonly store = inject(AppStore);
  private readonly injector = inject(Injector);
  private readonly i18n = inject(I18nService);
  private readonly capabilities = inject(CAPABILITIES);
  private claveRecordada: { readonly huella: string; readonly clave: string } | null = null;
  private recurrenciaSinConfirmar: { readonly clave: string; readonly id: string } | null = null;

  validar(intencion: IntencionDeMovimiento, identificarError?: (codigo: CodigoDeError) => void): string | null {
    const resultado = operar(intencion, this.entorno());
    if (resultado.ok) return null;
    identificarError?.(resultado.error.codigo);
    return this.i18n.t(CLAVE_DE_ERROR[resultado.error.codigo]);
  }

  async asentar(intencion: IntencionDeMovimiento, plan?: RegistroDesdePlan): Promise<void> {
    const resultado = operar(intencion, this.entorno());
    if (!resultado.ok) throw new Error(this.i18n.t(CLAVE_DE_ERROR[resultado.error.codigo]));
    const solicitud = this.conClaveEstable(resultado.solicitud);
    if (plan) {
      if (solicitud.via === 'movimiento' && plan.tipo === 'compra') {
        if (
          ![2, 20].some((kind) => kind === solicitud.cuerpo.kind) ||
          solicitud.cuerpo.effect !== 2 ||
          solicitud.cuerpo.amount.currency !== plan.moneda
        )
          throw new Error('Para esta acción elige un gasto o compra en la moneda del plan.');
      } else if (
        solicitud.via !== 'pagoDeTarjeta' ||
        plan.tipo !== 'abono' ||
        solicitud.cuerpo.amount.currency !== plan.moneda
      ) {
        throw new Error('Usa el formulario y la moneda que corresponden a esta acción del plan.');
      }
      solicitud.cuerpo.idempotencyKey = plan.clave;
    }
    const id = await this.ejecutar(solicitud).catch((error: unknown) => {
      throw this.traducido(error);
    });
    this.claveRecordada = null;
    this.recurrenciaSinConfirmar = null;
    this.store.invalidarListadoDeMovimientos();
    this.store.form.set(null);
    if (plan && id) await plan.alGuardar(id);
  }

  private traducido(error: unknown): unknown {
    return error instanceof ApiRequestError && error.problem.code === CODIGO_FECHA_FUTURA
      ? new Error(this.i18n.t(CLAVE_DE_ERROR.fecha_futura))
      : error;
  }

  async actualizarCondiciones(obligacionId: string, condiciones: CondicionesDeCredito): Promise<void> {
    if (!this.capabilities.allows(P.movimientos.crear)) throw new Error(this.i18n.t(CLAVE_DE_ERROR.sin_permiso));
    await firstValueFrom(
      this.injector.get(ObligationsApi).actualizarCondiciones(obligacionId, {
        product: LOAN_PRODUCT[condiciones.producto],
        monthlyRate: condiciones.tasaMensual === null ? undefined : condiciones.tasaMensual / 100,
        ...(condiciones.tasaMoraMensual === null
          ? { useOrdinaryLateRate: true }
          : condiciones.tasaMoraMensual !== undefined
            ? { lateMonthlyRate: condiciones.tasaMoraMensual / 100 }
            : {}),
        termMonths: condiciones.plazoMeses ?? undefined,
      }),
    );
  }

  async reversar(movimiento: Movement): Promise<void> {
    const actual = this.store.movimiento(movimiento.id) ?? movimiento;
    const tipoDeCuenta = this.store.account(actual.accountId)?.type;
    if (!puedeReversar(actual, tipoDeCuenta, (permiso) => this.capabilities.allows(permiso)))
      throw new Error(this.i18n.t(CLAVE_DE_ERROR.sin_permiso));
    await firstValueFrom(this.client().reverseMovement(movimiento.id, solicitudDeReverso(movimiento)));
    const esOperacion =
      actual.tipoApi !== undefined
        ? [
            MovementKind.transferIn,
            MovementKind.transferOut,
            MovementKind.cardPayment,
            MovementKind.cardCashAdvance,
            MovementKind.cardBalanceTransfer,
          ].some((tipo) => actual.tipoApi === tipo) ||
          (actual.tipoApi === MovementKind.loanRepayment && actual.sinFlujo === true && !!actual.operacionId)
        : actual.movementSubtype === 'transfer' ||
          actual.movementSubtype === 'advance' ||
          actual.movementSubtype === 'balanceTransfer' ||
          actual.kind === 'payment';
    const esReversado = (m: Movement) =>
      m.id === actual.id || (!!actual.operacionId && esOperacion && m.operacionId === actual.operacionId);
    const marcar = (m: Movement) => (esReversado(m) ? { ...m, anulado: true } : m);
    this.store.recordarMovimientos(this.store.movimientosConocidos().filter(esReversado).map(marcar));
    this.store.data.update((data) => ({ ...data, movements: data.movements.map(marcar) }));
    this.store.invalidarListadoDeMovimientos();
  }

  private terceroDeCompra(movimiento: Movement): string | undefined {
    if (movimiento.personaId) return movimiento.personaId;
    const coincidencias = this.store.data().people.filter((persona) => persona.name === movimiento.person);
    return coincidencias.length === 1 ? coincidencias[0].id : undefined;
  }

  puedeCompartir(movimiento: Movement): boolean {
    const esCompra =
      movimiento.tipoApi === MovementKind.cardPurchase ||
      (movimiento.tipoApi === undefined &&
        movimiento.kind === 'expense' &&
        !movimiento.movementSubtype &&
        !movimiento.obligationId &&
        this.store.account(movimiento.accountId)?.type === 'credit');
    return (
      this.capabilities.allows(P.personas.compras.crear) &&
      esCompra &&
      movimiento.status === 'confirmed' &&
      !movimiento.anulado &&
      movimiento.amount < 0 &&
      !!this.terceroDeCompra(movimiento)
    );
  }

  async compartir(movimiento: Movement): Promise<'registrada' | 'yaRegistrada'> {
    if (!this.capabilities.allows(P.personas.compras.crear)) throw new Error(this.i18n.t(CLAVE_DE_ERROR.sin_permiso));
    const terceroId = this.terceroDeCompra(movimiento);
    if (!this.puedeCompartir(movimiento) || !terceroId)
      throw new Error(this.i18n.t('workspace.messages.sharedPurchaseInvalid'));
    if (this.capabilities.allows(P.personas.compras.listar)) {
      const compras = await firstValueFrom(this.client().sharedPurchases());
      if (compras.some((compra) => compra.purchaseMovement === movimiento.id)) return 'yaRegistrada';
    }
    await firstValueFrom(
      this.client().createSharedPurchase(
        repartoCompleto(movimiento.id, { terceroId, descripcion: movimiento.description }),
      ),
    );
    return 'registrada';
  }

  private client(): FinanceApiClient {
    return this.injector.get(FinanceApiClient);
  }

  private entorno(): EntornoDeOperacion {
    return {
      cuenta: (id) => this.store.account(id),
      persona: (id) => this.store.data().people.find((persona) => persona.id === id),
      categoria: (nombre) => this.store.categories().find((categoria) => categoria.name === nombre),
      movimiento: (id) => this.store.movimiento(id),
      permite: (permiso) => this.capabilities.allows(permiso),
      monedaBase: this.store.baseCurrency(),
      hoy: this.store.hoy(),
      nuevaClave: () => crypto.randomUUID(),
    };
  }

  private conClaveEstable(solicitud: SolicitudDeOperacion): SolicitudDeOperacion {
    if (solicitud.via === 'reclasificacion') return solicitud;
    const clave = solicitud.cuerpo.idempotencyKey;
    solicitud.cuerpo.idempotencyKey = '';
    const huella = JSON.stringify(solicitud);
    if (this.claveRecordada?.huella !== huella) this.claveRecordada = { huella, clave };
    solicitud.cuerpo.idempotencyKey = this.claveRecordada.clave;
    return solicitud;
  }

  private movimientoDeCompraCompartida(
    cuerpo: CreateMovementBody,
    compartida: ApiSharedPurchase,
    terceroId: string,
    opciones: OpcionesDeMapeo,
  ): Movement {
    const tasa = cuerpo.rate ?? '1';
    const base = String(Number(cuerpo.amount.amount) * Number(tasa));
    const tercero = this.store.data().people.find((persona) => persona.id === terceroId);
    return this.aMovimiento(
      {
        id: compartida.purchaseMovement,
        date: compartida.date,
        kind: cuerpo.kind,
        effect: cuerpo.effect,
        flow: cuerpo.flow,
        amount: {
          original: cuerpo.amount,
          base: { amount: base, currency: this.store.baseCurrency() },
          rate: tasa,
          rateAsOf: cuerpo.rateAsOf ?? cuerpo.date,
        },
        links: { ...cuerpo.links },
        linkNames: {
          card: compartida.card,
          ...(tercero ? { counterparty: { id: tercero.id, name: tercero.name } } : {}),
        },
        origin: 0,
        description: cuerpo.description ?? null,
        createdAt: compartida.createdAt,
        reversalOf: null,
        reversedBy: null,
        purchaseApr: cuerpo.purchaseApr ?? null,
        installments: cuerpo.installments ?? null,
        cardBucket: cuerpo.cardBucket ?? null,
        othersShare: {
          amount: String(
            (Number(compartida.total.amount) - Number(compartida.allocation.holderPortion.amount)) * Number(tasa),
          ),
          currency: this.store.baseCurrency(),
        },
      },
      opciones,
    );
  }

  private aMovimiento(origen: ApiMovement, opciones: OpcionesDeMapeo): Movement {
    return toMovement(this.i18n, this.store.kindCatalog(), origen, opciones);
  }

  private agregar(movimientos: readonly Movement[], quitar?: string): void {
    this.store.data.update((data) => ({
      ...data,
      movements: [
        ...movimientos,
        ...data.movements.filter((item) => item.id !== quitar && !movimientos.some((m) => m.id === item.id)),
      ],
    }));
  }

  private async crearConRecurrencia(
    cuerpo: CreateMovementBody,
    recurrencia: CreateRecurrenceBody,
  ): Promise<ApiMovement> {
    const client = this.client();
    const clave = cuerpo.idempotencyKey;
    const id =
      this.recurrenciaSinConfirmar?.clave === clave
        ? this.recurrenciaSinConfirmar.id
        : (await firstValueFrom(client.createRecurrence(recurrencia))).id;
    this.recurrenciaSinConfirmar = { clave, id };
    try {
      return await firstValueFrom(client.createMovement({ ...cuerpo, links: { ...cuerpo.links, recurrence: id } }));
    } catch (error) {
      if (sinRespuestaConfirmada(error)) throw error;
      this.recurrenciaSinConfirmar = null;
      const compensada = await firstValueFrom(client.deleteRecurrence(id)).then(
        () => true,
        () => false,
      );
      if (!compensada) throw new Error(this.i18n.t('workspace.messages.recurrenceLeftOver'), { cause: error });
      throw error;
    }
  }

  private async ejecutar(solicitud: SolicitudDeOperacion): Promise<string | void> {
    const client = this.client();
    switch (solicitud.via) {
      case 'movimiento': {
        const creado = solicitud.recurrencia
          ? await this.crearConRecurrencia(solicitud.cuerpo, solicitud.recurrencia)
          : await firstValueFrom(client.createMovement(solicitud.cuerpo));
        this.agregar([this.aMovimiento(creado, solicitud.presentacion)]);
        return creado.id;
      }
      case 'compraCompartida': {
        const compartida = await firstValueFrom(
          client.asentarCompraCompartida(operacionCompartida(solicitud.cuerpo, solicitud.reparto)),
        );
        this.agregar([
          this.movimientoDeCompraCompartida(
            solicitud.cuerpo,
            compartida,
            solicitud.reparto.partes ? '' : solicitud.reparto.terceroId,
            solicitud.presentacion,
          ),
        ]);
        return;
      }
      case 'correccion': {
        const creado = await firstValueFrom(
          client.correctMovement(solicitud.originalId, { replacement: solicitud.cuerpo }),
        );
        this.agregar([this.aMovimiento(creado, solicitud.presentacion)], solicitud.originalId);
        const abierto = this.store.inspector();
        if (abierto?.id === solicitud.originalId) this.store.inspector.set({ ...abierto, id: creado.id });
        return;
      }
      case 'reclasificacion': {
        const actualizado = await firstValueFrom(client.reclassifyMovement(solicitud.movimientoId, solicitud.cuerpo));
        this.store.data.update((data) => ({
          ...data,
          movements: data.movements.map((item) =>
            item.id === solicitud.movimientoId
              ? {
                  ...item,
                  description: actualizado.description ?? solicitud.presentacion.descripcion ?? item.description,
                  category: solicitud.presentacion.categoria ?? item.category,
                }
              : item,
          ),
        }));
        return;
      }
      case 'transferencia':
      case 'avance':
      case 'pagoDeTarjeta': {
        const operacion = await firstValueFrom(
          solicitud.via === 'transferencia'
            ? client.createTransfer(solicitud.cuerpo)
            : solicitud.via === 'avance'
              ? client.createCashAdvance(solicitud.cuerpo)
              : client.createCardPayment(solicitud.cuerpo),
        );
        const opciones = { descripcion: solicitud.cuerpo.description };
        this.agregar(operacion.legs.map((pata) => this.aMovimiento(pata, opciones)));
        return solicitud.via === 'pagoDeTarjeta'
          ? operacion.legs.find((pata) => pata.links['card'] === solicitud.cuerpo.card)?.id
          : undefined;
      }
      case 'prestamo': {
        const prestamo = await firstValueFrom(client.createLoan(solicitud.cuerpo));
        this.agregar(prestamo.movements.map((pata) => this.aMovimiento(pata, solicitud.presentacion)));
        return;
      }
      case 'tarjetaPrestada': {
        const prestamo = await firstValueFrom(client.createLoan(solicitud.cuerpo));
        this.agregar(prestamo.movements.map((pata) => this.aMovimiento(pata, {})));
        return;
      }
    }
  }
}
