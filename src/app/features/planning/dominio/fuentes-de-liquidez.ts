import { DestroyRef, computed, inject, linkedSignal } from '@angular/core';
import {
  FinanceApiClient,
  OBLIGATION_DIRECTION,
  PRIORIDAD_EN_PESOS,
  PRIORIDAD_EN_DOLARES,
  completarPrioridad,
} from '@core/api';
import { CompromisosService, fechasDeTarjeta } from '@core/compromisos';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { AppStore, crearRecursoRemoto, esGasto, esIngreso } from '@core/state';
import { addMonthsToIso, isForeignCurrency } from '@core/utils';
import { MovementKind } from '@core/utils/movement-kinds';
import { lineasPorCategoria, planDeAbonos, proyectar } from '@shared/proyecciones';
import type { Deuda, Flujo } from '@shared/proyecciones';
import { comprasPendientes, ordenDeAbono } from '@shared/tarjetas';
import type { TarjetaDelReparto } from './simular-extractos-de-tarjeta';
import { cuotasDeComprasVigentes } from './cuotas-de-tarjeta-del-plan';
import { PlanningFachada } from '../planning.fachada';
import { abonoParaFechaDelPlan, proyectarPagosDelPlan } from './proyeccion-de-pagos';
import { distribuirBolsaMensual } from './bolsa-mensual';
import { proyectarCdt, proyectarMetaDeAhorro } from './proyeccion-de-metas';
import { mesDeCumplimiento, montoRestanteDelMes, proyectarLiquidez, type PartidaDeLiquidez } from './liquidez-del-plan';

import { prepararAccionesDelPlan } from './acciones-previstas-del-plan';

export class FuentesDeLiquidez {
  private readonly f = inject(PlanningFachada);
  private readonly store = inject(AppStore);
  private readonly i18n = inject(I18nService);
  private readonly compromisos = inject(CompromisosService);
  private readonly api = inject(FinanceApiClient);
  private readonly destruccion = inject(DestroyRef);
  readonly cantidad = 13;
  readonly disponible = computed(() => {
    const moneda = this.store.baseCurrency();
    return this.store
      .data()
      .accounts.filter((c) => c.type !== 'credit' && c.currency === moneda)
      .reduce((total, c) => total + this.store.balance(c), 0);
  });
  readonly moneda = this.store.baseCurrency;
  private readonly meses = computed(() =>
    Array.from({ length: this.cantidad }, (_, i) => addMonthsToIso(this.f.hoy(), i).slice(0, 7)),
  );
  private readonly calendario = crearRecursoRemoto({
    permiso: P.calendario.ver,
    cargar: () => this.api.projectedCalendar(this.f.hoy(), addMonthsToIso(this.meses()[0] + '-01', this.cantidad)),
  });

  constructor() {
    this.compromisos.solicitar(this.destruccion);
    this.calendario.solicitar(this.destruccion);
  }

  readonly cargando = computed(
    () => this.f.cargandoMovimientos() || this.compromisos.consultando() || this.calendario.estado() === 'cargando',
  );
  readonly fuentesIncompletas = computed(
    () =>
      this.compromisos.fallo() ||
      this.compromisos.obligaciones.estado() !== 'listo' ||
      this.calendario.estado() !== 'listo' ||
      (this.store.data().accounts.some((c) => c.type === 'credit' && c.currency === this.moneda()) &&
        this.f.movimientosDeTarjetas() === null),
  );

  readonly hayOtrasMonedas = computed(
    () =>
      this.store.data().accounts.some((c) => c.dualCurrency || c.currency !== this.moneda()) ||
      this.f.obligaciones().some((o) => o.currency !== this.moneda()),
  );
  readonly cobrosAplazados = linkedSignal({
    source: () => this.store.organization()?.id,
    computation: (): ReadonlySet<string> => new Set(),
  });
  alternarCobro(id: string): void {
    this.cobrosAplazados.update((actual) => {
      const siguiente = new Set(actual);
      if (!siguiente.delete(id)) siguiente.add(id);
      return siguiente;
    });
  }

  readonly patrimonio = this.f.valorInvertido;
  readonly cobrosSinFecha = computed(() =>
    this.f
      .obligaciones()
      .filter(
        (o) =>
          o.currency === this.moneda() &&
          o.status === 1 &&
          o.direction === OBLIGATION_DIRECTION.receivable &&
          !o.dueOn &&
          !o.terms?.termMonths &&
          !o.terms?.capitalSchedule,
      ),
  );

  private readonly partidasDelCalendario = computed(() => {
    const hoy = this.f.hoy();
    const moneda = this.moneda();
    const partidas = new Map<string, (PartidaDeLiquidez & { categoria?: string })[]>();
    const agregar = (mes: string, partida: PartidaDeLiquidez & { categoria?: string }) => {
      if (!this.meses().includes(mes) || !Number.isFinite(partida.monto) || partida.monto === 0) return;
      partidas.set(mes, [...(partidas.get(mes) ?? []), partida]);
    };
    const obligaciones = new Map((this.compromisos.obligaciones.valor() ?? []).map((o) => [o.id, o]));
    const pendientes = new Map(
      [...obligaciones].map(([id, o]) => [
        id,
        Math.max(0, Number(o.totalOutstanding.amount) + Number(o.interestOutstanding?.amount ?? 0)),
      ]),
    );
    for (const c of this.compromisos.todos()) {
      if (c.tipo !== 'cuota-obligacion' || c.estado === 'pagado' || c.moneda !== moneda || c.monto == null) continue;
      const o = obligaciones.get(c.origenId);
      if (!o || o.status !== 1) continue;
      const cobro = o.direction === OBLIGATION_DIRECTION.receivable;
      if (cobro && c.fecha < hoy) continue;
      const saldo = pendientes.get(o.id) ?? 0;
      const monto = Math.max(0, Math.min(c.monto, saldo));
      pendientes.set(o.id, saldo - monto);
      agregar(mesDeCumplimiento(c.fecha, hoy), {
        id: c.id,
        nombre: c.titulo,
        monto: cobro ? monto : -monto,
        origen: cobro ? 'cobro' : 'credito',
        fecha: c.fecha < hoy ? hoy : c.fecha,
        fechaOrigen: c.fecha,
      });
    }
    const recurrentes = new Map(this.f.recurrentesApi().map((r) => [r.id, r]));
    const cuentas = new Map(this.store.data().accounts.map((c) => [c.id, c]));
    const categorias = new Map(this.store.categories().map((c) => [c.id, c.name]));
    const ids = new Set<string>();
    for (const p of this.calendario.valor() ?? []) {
      const r = recurrentes.get(p.recurrence.id);
      if (
        !r ||
        r.isActive === false ||
        p.amount.currency !== moneda ||
        p.occurrence < hoy ||
        r.kind !== 1 ||
        r.materializedOccurrences.includes(p.occurrence)
      )
        continue;
      const id = r.id + ':' + p.occurrence;
      if (ids.has(id)) continue;
      const entrada = r.movementTemplate === MovementKind.income;
      if (!entrada && r.movementTemplate !== MovementKind.expense) continue;
      const cuenta = cuentas.get(
        (entrada ? (r.destinationAccount ?? r.sourceAccount) : (r.sourceAccount ?? r.destinationAccount)) ??
          r.target['account'] ??
          '',
      );
      if (!cuenta || cuenta.type === 'credit' || cuenta.currency !== moneda) continue;
      ids.add(id);
      const categoria = categorias.get(r.target['category'] ?? '') ?? r.target['categoryName'] ?? undefined;
      agregar(p.occurrence.slice(0, 7), {
        id,
        monto: Number(p.amount.amount) * (entrada ? 1 : -1),
        nombre: r.name,
        origen: 'recurrente',
        fecha: p.occurrence,
        categoria,
      });
    }
    return partidas;
  });

  private readonly cuentasBase = computed(() => this.store.data().accounts.filter((c) => c.currency === this.moneda()));
  private readonly efectivoHistorico = computed(() => {
    const cuentas = new Set(
      this.cuentasBase()
        .filter((c) => c.type !== 'credit')
        .map((c) => c.id),
    );
    return this.f
      .movimientosMedidos()
      .filter(
        (m) =>
          cuentas.has(m.accountId) &&
          m.status === 'confirmed' &&
          !m.anulado &&
          !m.inversionId &&
          !m.loanRole &&
          !m.obligationId &&
          !m.recurrenceId &&
          !m.recurring,
      );
  });

  readonly extractosNativos = computed(() => {
    const movimientos = this.f.movimientosNativosDeTarjetas();
    if (!movimientos) return [];
    const hoy = this.f.hoy();
    const tarjetas = this.store.data().accounts.filter((cuenta) => cuenta.type === 'credit');
    const calendario = fechasDeTarjeta(tarjetas, { desde: hoy, hasta: addMonthsToIso(hoy, 2) });
    return tarjetas.flatMap((tarjeta) => {
      const movimientosTarjeta = movimientos.filter(
        (m) => m.accountId === tarjeta.id && m.date <= hoy && !m.loanRole && !m.obligationId,
      );
      const monedas = new Set([
        tarjeta.currency,
        ...movimientosTarjeta.flatMap((m) => (m.originalCurrency ? [m.originalCurrency] : [])),
      ]);
      const vencimiento = [...calendario].find(([, items]) =>
        items.some((p) => p.tipo === 'pago' && p.tarjetaId === tarjeta.id),
      )?.[0];
      if (!vencimiento) return [];
      const primerMes = vencimiento.slice(0, 7);
      return [...monedas].flatMap((moneda) => {
        const prioridad = completarPrioridad(
          isForeignCurrency(moneda) ? tarjeta.foreignPaymentPriority : tarjeta.paymentPriority,
          isForeignCurrency(moneda) ? PRIORIDAD_EN_DOLARES : PRIORIDAD_EN_PESOS,
        );
        const compras = comprasPendientes(
          movimientosTarjeta.filter((m) => m.originalCurrency === moneda),
          ordenDeAbono(prioridad, tarjeta.applyPaymentPriority !== false),
          'confirmado',
        );
        const manejo = moneda === tarjeta.currency ? Math.max(0, tarjeta.monthlyFee ?? 0) : 0;
        const fila = cuotasDeComprasVigentes(compras, tarjeta.annualRate, this.cantidad);
        return fila.some(Boolean) || manejo > 0
          ? [
              {
                id: tarjeta.id + ':' + moneda,
                cuenta: tarjeta,
                tarjeta: tarjeta.name,
                moneda,
                primerMes,
                cuota: fila.map((c) => c + manejo),
                compras,
                manejo,
                prioridad: ordenDeAbono(prioridad, tarjeta.applyPaymentPriority !== false),
              },
            ]
          : [];
      });
    });
  });

  readonly extractosParaComparar = computed<TarjetaDelReparto[]>(() =>
    this.extractosNativos().flatMap((e) => {
      if (
        e.moneda !== this.moneda() ||
        e.cuenta.dualCurrency ||
        !e.compras.length ||
        Math.abs(e.compras.reduce((n, c) => n + c.pendiente, 0) - this.store.deudaDe(e.cuenta)) > 1
      )
        return [];
      return [
        {
          id: e.cuenta.id,
          nombre: e.tarjeta,
          moneda: e.moneda,
          primerMes: e.primerMes,
          compras: e.compras,
          prioridad: e.prioridad,
          tasa: e.cuenta.annualRate,
          manejo: e.manejo,
        },
      ];
    }),
  );

  readonly extractosBimoneda = computed<TarjetaDelReparto[]>(() =>
    this.extractosNativos()
      .filter((e) => e.cuenta.dualCurrency && e.compras.length > 0)
      .map((e) => ({
        id: e.id,
        nombre: e.tarjeta,
        moneda: e.moneda,
        primerMes: e.primerMes,
        compras: e.compras,
        prioridad: e.prioridad,
        tasa: e.cuenta.annualRate,
        manejo: e.manejo,
      })),
  );
  readonly deudasParaComparar = computed(() =>
    this.f
      .deudasReales()
      .filter((d) =>
        d.tipo === 'tarjeta'
          ? this.cuentasBase().some(
              (c) =>
                c.type === 'credit' &&
                !c.dualCurrency &&
                (d.id === 'tarjeta:' + c.id || d.id.startsWith('tarjeta:' + c.id + ':')),
            )
          : d.id.startsWith('obligacion:') &&
            this.f.obligaciones().some((o) => d.id === 'obligacion:' + o.id && o.currency === this.moneda()),
      ),
  );

  private readonly modeloDePagos = computed(() => {
    const reales = this.deudasParaComparar();
    const conserva = (d: Deuda) =>
      reales.some((r) => r.id === d.id) || (d.tipo === 'hipotetica' && d.id !== 'compra:simulada');
    return {
      meses: Array.from({ length: Math.max(this.cantidad, this.f.meses()) }, (_, i) =>
        addMonthsToIso(this.hoyParaMetas(), i).slice(0, 7),
      ),
      deudasBase: reales,
      deudasPropuesta: this.f
        .deudasDelEscenario()
        .filter(conserva)
        .map((d) =>
          d.tipo === 'hipotetica' ? { ...d, desdeMes: Math.max(this.f.desfaseDePropuesta(), d.desdeMes ?? 0) } : d,
        ),
      orden: this.f.orden(),
      inicioPropuesta: this.f.mesInicialDePropuesta(),
      eventos: this.f.eventosVigentes(),
      tarjetas: this.extractosParaComparar(),
    };
  });

  readonly abonoObjetivoDelPlan = computed(() =>
    this.f.modoDeDeudas() === 'fecha' && this.f.plazoDelObjetivo()
      ? abonoParaFechaDelPlan(this.modeloDePagos(), this.f.fechaSinDeudas())
      : null,
  );
  readonly pagosDelObjetivo = computed(() =>
    proyectarPagosDelPlan({
      ...this.modeloDePagos(),
      abonoExtra: this.f.modoDeDeudas() === 'fecha' ? (this.abonoObjetivoDelPlan() ?? 0) : this.f.abonoMensual(),
    }),
  );

  private readonly mesesAntesDeObjetivo = computed(() => {
    const hoy = this.f.hoy();
    const cuentasBase = this.cuentasBase();
    const efectivo = this.efectivoHistorico();
    const categorias = lineasPorCategoria(efectivo, hoy);
    const presupuestos = this.f.presupuestos.filas().filter((fila) => fila.limite !== null);
    const limite = new Set(presupuestos.map((fila) => fila.categoria.name));
    const pertenece = (d: Deuda) => {
      if (d.tipo === 'hipotetica') return true;
      if (d.tipo === 'tarjeta')
        return cuentasBase.some(
          (c) =>
            c.type === 'credit' &&
            !c.dualCurrency &&
            (d.id === 'tarjeta:' + c.id || d.id.startsWith('tarjeta:' + c.id + ':')),
        );
      if (d.id.startsWith('obligacion:'))
        return this.f.obligaciones().some((o) => d.id === 'obligacion:' + o.id && o.currency === this.moneda());
      return true;
    };
    const reales = this.f.deudasReales().filter(pertenece);
    const escenario = this.f.deudasDelEscenario().filter(pertenece);
    const vacio: Flujo = { ingresoMensual: 0, gastoMensual: 0, recorteDeGasto: 0, metaDeAhorro: 0 };
    const eventos = this.f.eventosVigentes().filter((e) => escenario.some((d) => d.id === e.deudaId));
    const extras = planDeAbonos(escenario, vacio, this.cantidad, this.f.abonoAplicado(), this.f.orden(), eventos);
    const base = proyectar(reales, [], vacio, this.cantidad);
    const propuesta = proyectar(escenario, [...eventos, ...extras], vacio, this.cantidad);
    const cuentaCredito = cuentasBase.filter((c) => c.type === 'credit');
    const fechas = fechasDeTarjeta(cuentaCredito, { desde: hoy, hasta: addMonthsToIso(hoy, this.cantidad) });
    const desfase = new Map(
      cuentaCredito.map((c) => {
        const pago = [...fechas].find(([, items]) => items.some((p) => p.tipo === 'pago' && p.tarjetaId === c.id));
        return [c.id, pago && pago[0].slice(0, 7) !== hoy.slice(0, 7) ? 1 : 0];
      }),
    );
    const movimientos = this.f.movimientosDeTarjetas();
    const extractosDuales = this.extractosNativos().filter((fila) => fila.moneda === this.moneda());
    const extractos = new Map(
      cuentaCredito.flatMap((c) => {
        // En una tarjeta bimoneda el asiento en moneda base no basta para reconstruir ambos extractos.
        if (!movimientos || c.dualCurrency) return [];
        const esDivisa = isForeignCurrency(c.currency);
        const prioridad = completarPrioridad(
          esDivisa ? c.foreignPaymentPriority : c.paymentPriority,
          esDivisa ? PRIORIDAD_EN_DOLARES : PRIORIDAD_EN_PESOS,
        );
        const deTarjeta = movimientos.filter(
          (m) => m.accountId === c.id && m.date <= hoy && !m.loanRole && !m.obligationId && !m.anulado,
        );
        if (deTarjeta.some((m) => m.originalCurrency && m.originalCurrency !== c.currency)) return [];
        const compras = comprasPendientes(
          deTarjeta,
          ordenDeAbono(prioridad, c.applyPaymentPriority !== false),
          'confirmado',
        );
        const pendiente = compras.reduce((t, compra) => t + compra.pendiente, 0);
        if (Math.abs(pendiente - Math.max(0, -this.store.balance(c))) > 1) return [];
        return [[c.id, cuotasDeComprasVigentes(compras, c.annualRate, this.cantidad)] as const];
      }),
    );
    const obligacionesConFecha = new Set(
      (this.compromisos.obligaciones.valor() ?? [])
        .filter((o) => o.dueOn || o.terms?.termMonths || o.terms?.capitalSchedule)
        .map((o) => 'obligacion:' + o.id),
    );
    const flujoBase = this.f.flujoDeReferencia();
    const flujoEditado = this.f.flujoMensual();
    const serieMonto = (s: (typeof base.deudas)[number], i: number) =>
      (s.capital[i] ?? 0) + (s.interes[i] ?? 0) + (s.abonos[i] ?? 0);
    return proyectarLiquidez(
      this.disponible(),
      this.meses().map((id, i) => {
        const partidas = [...(this.partidasDelCalendario().get(id) ?? [])];
        const cambios: PartidaDeLiquidez[] = [];
        const agregar = (
          idPartida: string,
          nombre: string,
          monto: number,
          origen: PartidaDeLiquidez['origen'],
          destino = partidas,
          fecha?: string,
        ) => {
          if (Number.isFinite(monto) && Math.abs(monto) >= 0.005)
            destino.push({
              id: idPartida,
              nombre,
              monto,
              origen,
              fecha,
              ...(origen === 'presupuesto' || origen === 'historial' ? { categoria: nombre } : {}),
            });
        };
        for (const fila of presupuestos) {
          const programado = partidas
            .filter((p) => p.categoria === fila.categoria.name && p.origen === 'recurrente' && p.monto < 0)
            .reduce((t, p) => t - p.monto, 0);
          agregar(
            'presupuesto:' + fila.categoria.id,
            fila.categoria.name,
            -montoRestanteDelMes(fila.limite ?? 0, i === 0 ? fila.gastado : 0, programado),
            'presupuesto',
          );
        }
        for (const c of categorias) {
          if (c.tipo === 'gasto' && limite.has(c.nombre)) continue;
          if (
            c.tipo === 'ingreso' &&
            this.f
              .recurrentesApi()
              .some(
                (r) => r.isActive && r.movementTemplate === MovementKind.income && r.amount.currency === this.moneda(),
              )
          )
            continue;
          const delMes =
            i === 0
              ? efectivo
                  .filter(
                    (m) =>
                      m.date.startsWith(id) &&
                      (m.category || '-') === c.nombre &&
                      (c.tipo === 'gasto' ? esGasto(m) : esIngreso(m)),
                  )
                  .reduce((t, m) => t + Math.abs(m.amount), 0)
              : 0;
          const programado = partidas
            .filter(
              (p) =>
                p.origen === 'recurrente' &&
                p.categoria === c.nombre &&
                (c.tipo === 'gasto' ? p.monto < 0 : p.monto > 0),
            )
            .reduce((total, p) => total + Math.abs(p.monto), 0);
          agregar(
            c.id,
            c.nombre,
            montoRestanteDelMes(c.monto, delMes, programado) * (c.tipo === 'gasto' ? -1 : 1),
            'historial',
          );
        }
        const indice = (serie: (typeof base.deudas)[number]) => {
          const tarjeta = cuentaCredito.find(
            (c) => serie.id === 'tarjeta:' + c.id || serie.id.startsWith('tarjeta:' + c.id + ':'),
          );
          return i - (tarjeta ? (desfase.get(tarjeta.id) ?? 0) : 0);
        };
        for (const s of base.deudas) {
          const tarjeta = cuentaCredito.find(
            (c) => s.id === 'tarjeta:' + c.id || s.id.startsWith('tarjeta:' + c.id + ':'),
          );
          if (!obligacionesConFecha.has(s.id) && !(tarjeta && extractos.has(tarjeta.id)))
            agregar(s.id, s.nombre, -serieMonto(s, indice(s)), s.tipo === 'tarjeta' ? 'tarjeta' : 'credito');
        }
        for (const tarjeta of cuentaCredito) {
          const fecha = [...fechas].find(
            ([dia, items]) => dia.startsWith(id) && items.some((p) => p.tipo === 'pago' && p.tarjetaId === tarjeta.id),
          )?.[0];
          if (tarjeta.dualCurrency) {
            const extracto = extractosDuales.find((fila) => fila.id === tarjeta.id + ':' + this.moneda());
            if (extracto) {
              const inicio = this.meses().indexOf(extracto.primerMes);
              if (inicio >= 0)
                agregar(
                  'extracto:' + tarjeta.id,
                  tarjeta.name,
                  -(extracto.cuota[i - inicio] ?? 0),
                  'tarjeta',
                  partidas,
                  fecha,
                );
            }
            continue;
          }
          const cuota = extractos.get(tarjeta.id)?.[i - (desfase.get(tarjeta.id) ?? 0)];
          if (cuota !== undefined) agregar('extracto:' + tarjeta.id, tarjeta.name, -cuota, 'tarjeta', partidas, fecha);
          if (i >= (desfase.get(tarjeta.id) ?? 0))
            agregar(
              'manejo:' + tarjeta.id,
              this.i18n.t('planning.sim.flow.cardFee', { name: tarjeta.name }),
              -(tarjeta.monthlyFee ?? 0),
              'tarjeta',
              partidas,
              fecha,
            );
        }
        const propuestaActiva = id >= this.f.mesInicialDePropuesta();
        const simular = (clave: string, monto: number) => {
          if (propuestaActiva) agregar(clave, this.i18n.t('planning.hub.' + clave), monto, 'propuesta', cambios);
        };
        const montoSerie = (series: typeof base.deudas) => series.reduce((t, s) => t + serieMonto(s, indice(s)), 0);
        const pago = this.pagosDelObjetivo().meses[i];
        simular(
          'ajusteDeuda',
          pago
            ? pago.base.total - pago.propuesta.total
            : montoSerie(base.deudas) - montoSerie(propuesta.deudas.filter((s) => s.id !== 'compra:simulada')),
        );
        const compra = propuesta.deudas.find((s) => s.id === 'compra:simulada');
        if (compra && this.f.planningTab() === 'Compra' && this.f.compraCuotas() > 1)
          simular('ajusteCompra', -serieMonto(compra, i));
        simular(
          'ajusteFlujo',
          (flujoEditado.ingreso[i] ?? 0) -
            (flujoBase.ingreso[i] ?? 0) +
            (flujoBase.gasto[i] ?? 0) -
            (flujoEditado.gasto[i] ?? 0) * (1 - this.f.recorte() / 100),
        );

        const aplazados = this.cobrosAplazados();
        const anterior = this.meses()[i - 1];
        for (const p of partidas)
          if (propuestaActiva && p.origen === 'cobro' && aplazados.has(p.id))
            agregar(
              'salida:' + p.id,
              this.i18n.t('planning.hub.delayed', { name: p.nombre }),
              -p.monto,
              'propuesta',
              cambios,
            );
        for (const p of this.partidasDelCalendario().get(anterior) ?? [])
          if (anterior >= this.f.mesInicialDePropuesta() && p.origen === 'cobro' && aplazados.has(p.id))
            agregar(
              'entrada:' + p.id,
              this.i18n.t('planning.hub.delayed', { name: p.nombre }),
              p.monto,
              'propuesta',
              cambios,
            );
        return { id, partidas, cambios };
      }),
    );
  });
  readonly objetivoDeAhorro = computed(() => {
    const objetivo = this.f.planningTab();
    if ((objetivo !== 'Compra' && objetivo !== 'Vacaciones') || (objetivo === 'Compra' && this.f.compraCuotas() > 1))
      return null;
    const compra = objetivo === 'Compra';
    const monto = compra ? this.f.compraMonto() : this.f.metaMonto();
    if (monto <= 0) return null;
    const destino = compra ? 'compra' : 'vacaciones';
    const meta = this.f.metasReparto().find((m) => m.destino === destino && m.objetivo === monto);
    const base = this.mesesAntesDeObjetivo().map((m) => ({ id: m.id, flujo: m.flujoPropuesto }));
    const mesObjetivo = compra
      ? addMonthsToIso(this.hoyParaMetas(), Math.max(this.f.desfaseDePropuesta(), this.f.compraMes())).slice(0, 7)
      : this.f.metaFecha().slice(0, 7);
    const opciones = {
      colchon: this.f.borradorReparto().colchon,
      objetivo: monto,
      mesObjetivo,
      desdeMes: this.f.mesInicialDePropuesta(),
      ahorradoInicial: compra ? 0 : this.f.metaAhorroInicial(),
      aporteMensual: meta?.aporte ?? (compra ? monto : this.f.aporteNecesarioMeta()),
      metas: this.f.metasReparto().filter((m) => m.id !== meta?.id),
    };
    const ahorro = proyectarMetaDeAhorro(this.disponible(), base, opciones);
    if (mesObjetivo && mesObjetivo < this.f.mesInicialDePropuesta()) {
      return { ...ahorro, faltanteEnFecha: Math.max(0, monto - ahorro.ahorroInicial) };
    }
    const mesDeUso = ahorro.mesAlcanzado && ahorro.mesAlcanzado > mesObjetivo ? ahorro.mesAlcanzado : mesObjetivo;
    return proyectarMetaDeAhorro(this.disponible(), base, { ...opciones, mesDeUso });
  });

  readonly objetivoDeCdt = computed(() => {
    if (this.f.sufijo(this.f.planningTab()) !== 'investment' || this.f.inversionInicial() <= 0) return null;
    const capital = this.f.inversionInicial();
    const comoCdt = {
      capital,
      tasaAnual: this.f.inversionTasa(),
      plazoMeses: Math.max(1, this.f.mesesDeInversion()),
      desdeMes: this.f.mesInicialDePropuesta(),
      colchon: this.f.borradorReparto().colchon,
      metas: this.f.metasReparto().filter((m) => m.destino !== 'inversion'),
    };
    const caja = this.mesesAntesDeObjetivo().map((m) => ({ id: m.id, flujo: m.flujoPropuesto }));
    return proyectarCdt(this.disponible(), caja, comoCdt);
  });

  accionesPublicables(planId: string) {
    const tipo = this.f.tipoDePlan();
    const ahorro = tipo === 'plan.compras' || tipo === 'plan.vacaciones' ? this.objetivoDeAhorro() : null;
    const cdt = tipo === 'plan.inversiones' ? this.objetivoDeCdt() : null;
    return prepararAccionesDelPlan({
      planId,
      moneda: this.moneda(),
      hoy: this.f.hoy(),
      pagos: tipo === 'plan.deudas' ? this.pagosDelObjetivo().meses : undefined,
      meta: ahorro
        ? {
            nombre: tipo === 'plan.compras' ? this.f.compraNombre() || 'Compra planificada' : 'Vacaciones',
            puntos: ahorro.puntos,
          }
        : undefined,
      cdt: cdt
        ? { nombre: 'Constituir CDT', puntos: cdt.puntos.map((p) => ({ id: p.id, constitucion: p.aporte })) }
        : undefined,
    });
  }

  private hoyParaMetas(): string {
    return this.meses()[0] + '-01';
  }

  readonly reservasDelPlanDeDeuda = computed(() => {
    if (this.f.planningTab() !== 'Deudas') return [];
    const metas = this.f.metasReparto().filter((m) => m.objetivo > 0 && m.aporte > 0);
    if (!metas.length) return [];
    return distribuirBolsaMensual(
      this.disponible(),
      this.mesesAntesDeObjetivo().map((m) => ({ id: m.id, flujo: m.flujoPropuesto })),
      {
        colchon: this.f.borradorReparto().colchon,
        desdeMes: this.f.mesInicialDePropuesta(),
        topeAbono: 0,
        deudaPrimero: false,
        metas,
      },
    );
  });

  readonly mesesProyectados = computed(() => {
    const meses = this.mesesAntesDeObjetivo();
    const ahorro = this.objetivoDeAhorro();
    const cdt = this.objetivoDeCdt();
    const reservas = this.reservasDelPlanDeDeuda();
    if (!ahorro && !cdt && !reservas.length) return meses;
    let cajaAnterior = this.disponible();
    return meses.map((m, i) => {
      const caja = ahorro?.puntos[i]?.caja ?? cdt?.puntos[i]?.caja ?? reservas[i]?.caja ?? m.saldoPropuesto;
      const flujoPropuesto = Math.round((caja - cajaAnterior) * 100) / 100;
      cajaAnterior = caja;
      const porObjetivo = flujoPropuesto - m.flujoPropuesto;
      const cambios =
        Math.abs(porObjetivo) < 0.005
          ? m.cambios
          : [
              ...m.cambios,
              {
                id: 'objetivo:' + m.id,
                nombre: this.i18n.t('planning.goal.cashMovement'),
                monto: Math.round(porObjetivo * 100) / 100,
                origen: 'propuesta' as const,
              },
            ];
      return { ...m, cambios, flujoPropuesto, saldoPropuesto: caja };
    });
  });
}
