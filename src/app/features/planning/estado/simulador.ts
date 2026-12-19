import { Injectable, computed, inject, linkedSignal, signal } from '@angular/core';
import { claveDeConcepto } from '@core/api';
import type { EscenarioGuardado, MedidaDeComparacion, VistaDeGrafica } from '@shared/proyecciones';
import { AppStore } from '@core/state';
import { PeopleStore } from '@features/people';
import { crearMovimientosDelPeriodo } from '@shared/historia';
import { I18nService } from '@core/i18n';
import { addDaysToIso, addMonthsToIso, sumBy } from '@core/utils';
import { cuotaFija, enPorcentaje } from '@core/utils/tasas';
import { borradorInicialDelReparto, metasInicialesDelReparto } from '../dominio/bolsa-mensual';
import { abonoParaFecha, plazoDelObjetivo } from '../dominio/objetivo-de-deudas';
import type { FotoDelPlan } from '../dominio/historial-del-plan';
import { FuentesDelSimulador } from './simulador-fuentes';
import {
  AjusteDeDeuda,
  EventoDelEscenario,
  aplicarEstado,
  leerEstado,
  serializarEstado,
} from '../dominio/simulador-estado';
import {
  type Deuda,
  type Palanca,
  type Proyeccion,
  proyectar,
  type DeudaActual,
  type OrdenDeAbono,
  CUOTAS_SUPUESTAS,
  TASA_MENSUAL_SUPUESTA_TARJETA,
  cuotaParaTerminarEn,
  deudasActuales,
  type AjusteDeLinea,
  type CambioDeFlujo,
  flujoPorMes,
  flujoPromedio,
  cuotasDeManejo,
  lineasPorCategoria,
  recurrentesDeFlujo,
  horizonteDelPlan,
  type PestanaDelPlan,
  mesesHasta,
  planDeAbonos,
  proyectarInversion,
  tasaPromedioDeInversiones,
} from '@shared/proyecciones';

export type { AjusteDeDeuda, EventoDelEscenario } from '../dominio/simulador-estado';

const ID_DE_LA_COMPRA = 'compra:simulada';
const RENDIMIENTO_SUPUESTO = 8;

let secuencia = 0;
const nuevoId = (prefijo: string) => `${prefijo}:${Date.now().toString(36)}${(secuencia++).toString(36)}`;

const MAXIMO_DE_ESCENARIOS_GUARDADOS = 5;

@Injectable()
export class SimuladorDePlanificacion {
  protected readonly store = inject(AppStore);
  readonly i18n = inject(I18nService);
  private readonly people = inject(PeopleStore);

  constructor() {
    this.people.solicitar();
  }

  readonly hoy = computed(() => this.store.hoy());
  readonly manana = computed(() => addDaysToIso(this.hoy(), 1));
  readonly limiteDeFechas = computed(() => addMonthsToIso(this.hoy(), 12 * 50));
  private readonly rangoMedido = computed(() => ({
    start: `${addMonthsToIso(this.hoy(), -3).slice(0, 7)}-01`,
    end: this.hoy(),
  }));
  private readonly delPeriodo = crearMovimientosDelPeriodo(this.rangoMedido);
  readonly cargandoMovimientos = this.delPeriodo.cargando;
  readonly movimientosMedidos = this.delPeriodo.movimientos;
  readonly flujoMedido = computed(() => flujoPromedio(this.delPeriodo.movimientos(), this.hoy()));
  private readonly fuentes = new FuentesDelSimulador();
  readonly obligaciones = this.fuentes.obligaciones;
  readonly movimientosDeTarjetas = this.fuentes.movimientosDeTarjetas;
  readonly recurrentesApi = this.fuentes.recurrentesApi;
  readonly movimientosNativosDeTarjetas = this.fuentes.movimientosNativosDeTarjetas;
  readonly recorte = signal(0);
  readonly categorias = computed(() => [
    ...lineasPorCategoria(this.delPeriodo.movimientos(), this.hoy()),
    ...cuotasDeManejo(this.store.data().accounts, (tarjeta) =>
      this.i18n.t('planning.sim.flow.cardFee', { name: tarjeta }),
    ),
  ]);
  readonly ajustesDeLinea = signal<Readonly<Record<string, AjusteDeLinea>>>({});
  readonly recurrentes = computed(() => recurrentesDeFlujo(this.recurrentesApi(), this.hoy()));
  readonly recurrentesQuitados = signal<ReadonlySet<string>>(new Set());
  readonly cambiosDeFlujo = signal<readonly CambioDeFlujo[]>([]);
  readonly vista = signal<VistaDeGrafica>('original');
  readonly medidaDeComparacion = signal<MedidaDeComparacion>('saldoTotal');
  readonly escenariosGuardados = signal<readonly EscenarioGuardado[]>([]);

  private readonly porConcepto = computed(() => {
    const movimientos = this.movimientosDeTarjetas();
    return movimientos
      ? {
          movimientos,
          etiquetaSinConciliar: this.i18n.t('planning.sim.debt.unreconciled'),
          etiqueta: (concepto: number) => this.i18n.t(`card.bucket.${claveDeConcepto(concepto) ?? 'fees'}`),
        }
      : undefined;
  });
  readonly deudasReales = computed(() =>
    deudasActuales(
      this.store.data().accounts,
      this.people.personas(),
      this.movimientosDeTarjetas() ?? [],
      (c) => this.store.balance(c),
      this.obligaciones(),
      this.hoy(),
      this.porConcepto(),
    ),
  );
  readonly ajustes = signal<Readonly<Record<string, AjusteDeDeuda>>>({});
  readonly excluidas = signal<ReadonlySet<string>>(new Set());
  readonly hipoteticas = signal<readonly Deuda[]>([]);
  readonly abonoMensual = signal(0);
  readonly inicioDePropuesta = signal('');
  readonly mesInicialDePropuesta = computed(() => {
    const actual = this.hoy().slice(0, 7);
    const elegido = this.inicioDePropuesta();
    return elegido && elegido > actual ? elegido : actual;
  });
  readonly desfaseDePropuesta = computed(() => {
    const [anio, mes] = this.mesInicialDePropuesta().split('-').map(Number);
    const [actual, numero] = this.hoy().split('-').map(Number);
    return Math.max(0, (anio - actual) * 12 + mes - numero);
  });
  readonly modoDeDeudas = signal<'monto' | 'fecha'>('monto');
  readonly limiteObjetivoDeudas = computed(() => addMonthsToIso(this.hoy(), 359));
  readonly plazoDelObjetivo = computed(() => plazoDelObjetivo(this.hoy(), this.fechaSinDeudas()));
  readonly abonoObjetivo = computed(() => {
    if (this.modoDeDeudas() !== 'fecha') return null;
    const plazo = this.plazoDelObjetivo();
    return plazo === null
      ? null
      : abonoParaFecha(this.deudasDelEscenario(), plazo, this.orden(), this.eventosVigentes());
  });
  readonly abonoAplicado = computed(() =>
    this.modoDeDeudas() === 'fecha' ? (this.abonoObjetivo() ?? 0) : this.abonoMensual(),
  );
  readonly orden = signal<OrdenDeAbono>('tasa');
  readonly eventos = signal<readonly EventoDelEscenario[]>([]);
  readonly eventosVigentes = computed(() => {
    const hoy = this.hoy().slice(0, 7);
    return this.eventos().flatMap((evento) => {
      if (!evento.mesCalendario) return [evento];
      if (
        !/^\d{4}-(0[1-9]|1[0-2])$/.test(evento.mesCalendario) ||
        evento.mesCalendario < hoy ||
        evento.mesCalendario < this.mesInicialDePropuesta()
      )
        return [];
      const [anio, mes] = evento.mesCalendario.split('-').map(Number);
      const [actual, numero] = hoy.split('-').map(Number);
      const distancia = (anio - actual) * 12 + mes - numero;
      return distancia <= 359 ? [{ ...evento, mes: distancia }] : [];
    });
  });
  readonly fechaSinDeudas = linkedSignal(() => addMonthsToIso(this.hoy(), 24));

  readonly compraMonto = signal(0);
  readonly compraNombre = signal('');
  readonly compraCuotas = signal(CUOTAS_SUPUESTAS);
  readonly compraTasa = signal(TASA_MENSUAL_SUPUESTA_TARJETA);
  readonly compraMes = signal(0);

  readonly metaMonto = signal(0);
  readonly metaAhorroInicial = signal(0);
  readonly metaFecha = linkedSignal(() => addMonthsToIso(this.hoy(), 12));

  private readonly inversionesBase = computed(() =>
    this.store.data().investments.filter((i) => i.currency === this.store.baseCurrency()),
  );
  readonly valorInvertido = computed(() => sumBy(this.inversionesBase(), (i) => i.value));
  readonly inversionInicial = signal(0);
  readonly inversionAporte = signal(0);
  readonly inversionTasa = linkedSignal(() => tasaPromedioDeInversiones(this.inversionesBase(), RENDIMIENTO_SUPUESTO));
  readonly inversionFecha = linkedSignal(() => addMonthsToIso(this.hoy(), 60));

  readonly deudasDeHoy = computed<DeudaActual[]>(() =>
    this.deudasReales()
      .filter((d) => !this.excluidas().has(d.id))
      .map((d) => {
        const ajuste = this.ajustes()[d.id];
        const cambiaCondiciones =
          ajuste?.saldo !== undefined || ajuste?.tasaMensual !== undefined || ajuste?.cuotas !== undefined;
        return { ...d, ...ajuste, ...(cambiaCondiciones ? { cuotaPactada: undefined } : {}) };
      }),
  );

  readonly compra = computed<Deuda | null>(() =>
    this.compraMonto() > 0
      ? {
          id: ID_DE_LA_COMPRA,
          nombre: this.compraNombre().trim() || this.i18n.t('planning.sim.purchase.defaultName'),
          tipo: 'hipotetica',
          saldo: this.compraMonto(),
          tasaMensual: this.compraTasa(),
          cuotas: Math.max(1, this.compraCuotas()),
          desdeMes: Math.max(this.desfaseDePropuesta(), this.compraMes()),
        }
      : null,
  );

  readonly deudasDelEscenario = computed<Deuda[]>(() => {
    const compra = this.compra();
    return [...this.deudasDeHoy(), ...this.hipoteticas(), ...(compra ? [compra] : [])];
  });
  readonly hayDeudas = computed(() => this.deudasDelEscenario().length > 0);

  readonly flujoMensual = computed(() =>
    flujoPorMes(
      this.categorias(),
      this.ajustesDeLinea(),
      this.recurrentes().filter((r) => this.recurrentesQuitados().has(r.id)),
      this.cambiosDeFlujo(),
      this.meses(),
    ),
  );
  readonly flujoDeReferencia = computed(() => flujoPorMes(this.categorias(), {}, [], [], this.meses()));

  private readonly flujo = computed(() => ({
    ingresoMensual: this.flujoMensual().ingreso[0] ?? 0,
    gastoMensual: this.flujoMensual().gasto[0] ?? 0,
    ingresoPorMes: this.flujoMensual().ingreso,
    gastoPorMes: this.flujoMensual().gasto,
    recorteDeGasto: this.recorte(),
    metaDeAhorro: this.metaMonto(),
    ahorroInicial: this.metaAhorroInicial(),
  }));

  private readonly flujoSinCambios = computed(() => ({
    ingresoMensual: this.flujoDeReferencia().ingreso[0] ?? 0,
    gastoMensual: this.flujoDeReferencia().gasto[0] ?? 0,
    ingresoPorMes: this.flujoDeReferencia().ingreso,
    gastoPorMes: this.flujoDeReferencia().gasto,
    recorteDeGasto: 0,
    metaDeAhorro: this.metaMonto(),
    ahorroInicial: this.metaAhorroInicial(),
  }));

  readonly mesesAlObjetivo = computed(() => mesesHasta(this.hoy(), this.fechaSinDeudas()));
  readonly mesesAlaMeta = computed(() => mesesHasta(this.hoy(), this.metaFecha()));
  readonly mesesDeInversion = computed(() => Math.min(600, mesesHasta(this.hoy(), this.inversionFecha())));

  readonly pestana = signal<PestanaDelPlan>('Deudas');
  readonly meses = computed(() =>
    Math.max(
      horizonteDelPlan(this.pestana(), this.deudasDelEscenario(), this.mesesAlaMeta()),
      this.modoDeDeudas() === 'fecha' ? (this.plazoDelObjetivo() ?? 0) : 0,
      ...this.eventosVigentes().map((e) => e.mes + 1),
    ),
  );

  readonly etiquetas = computed(() => this.etiquetasDesdeHoy(this.meses()));
  readonly etiquetasDeInversion = computed(() => this.etiquetasDesdeHoy(this.mesesDeInversion() + 1));

  readonly planDeAbono = computed<Palanca[]>(() =>
    planDeAbonos(
      this.deudasDelEscenario(),
      this.flujo(),
      this.meses(),
      this.abonoAplicado(),
      this.orden(),
      this.eventosVigentes(),
    ),
  );

  readonly palancas = computed<Palanca[]>(() => [...this.eventosVigentes(), ...this.planDeAbono()]);

  readonly base = computed<Proyeccion>(() => proyectar(this.deudasDeHoy(), [], this.flujoSinCambios(), this.meses()));
  readonly escenario = computed<Proyeccion>(() =>
    proyectar(this.deudasDelEscenario(), this.palancas(), this.flujo(), this.meses()),
  );

  readonly deudaTotal = computed(() =>
    sumBy(
      this.deudasDelEscenario().filter((d) => d.saldoDesdeInicio || !d.desdeMes),
      (d) => d.saldo,
    ),
  );
  readonly cuotaNecesaria = computed(() => cuotaParaTerminarEn(this.deudasDelEscenario(), this.mesesAlObjetivo()));
  readonly cuotaDelPrimerMes = computed(() => this.escenario().cuotaTotal[0] ?? 0);
  readonly interesAhorrado = computed(() => Math.round(this.base().interesTotal - this.escenario().interesTotal));

  readonly cuotaDeLaCompra = computed(() => {
    const compra = this.compra();
    return compra ? Math.round(cuotaFija(compra.saldo, enPorcentaje(compra.tasaMensual), compra.cuotas)) : 0;
  });
  readonly serieDeLaCompra = computed(() => this.escenario().deudas.find((d) => d.id === ID_DE_LA_COMPRA) ?? null);
  readonly flujoLibreMinimo = computed(() => Math.min(...this.escenario().flujoLibre));
  readonly flujoLibreMinimoBase = computed(() => Math.min(...this.base().flujoLibre));

  readonly faltaParaLaMeta = computed(() => Math.max(0, this.metaMonto() - this.metaAhorroInicial()));
  readonly aporteNecesarioMeta = computed(() => Math.round(this.faltaParaLaMeta() / Math.max(1, this.mesesAlaMeta())));
  readonly flujoLibrePromedio = computed(() => {
    const tramo = this.escenario().flujoLibre.slice(0, this.mesesAlaMeta());
    return tramo.length ? Math.round(sumBy(tramo, (v) => v) / tramo.length) : 0;
  });

  readonly inversion = computed(() =>
    proyectarInversion(this.inversionInicial(), this.inversionAporte(), this.inversionTasa(), this.mesesDeInversion()),
  );

  etiquetaDeMes(mes: number | null): string {
    return mes === null ? this.i18n.t('planning.sim.never') : (this.etiquetas()[mes] ?? '');
  }

  ajustar(id: string, ajuste: AjusteDeDeuda): void {
    if (id.startsWith('hipotetica:')) {
      this.hipoteticas.update((lista) => lista.map((d) => (d.id === id ? { ...d, ...ajuste } : d)));
      return;
    }
    this.ajustes.update((actual) => ({ ...actual, [id]: { ...actual[id], ...ajuste } }));
  }

  alternarDeuda(id: string, incluida: boolean): void {
    this.excluidas.update((actual) => {
      const siguiente = new Set(actual);
      if (incluida) siguiente.delete(id);
      else siguiente.add(id);
      return siguiente;
    });
  }

  agregarDeuda(datos?: Pick<Deuda, 'nombre' | 'saldo' | 'tasaMensual' | 'cuotas'>): void {
    if (
      datos &&
      (!datos.nombre.trim() ||
        !Number.isFinite(datos.saldo) ||
        datos.saldo <= 0 ||
        !Number.isFinite(datos.tasaMensual) ||
        datos.tasaMensual < 0 ||
        !Number.isInteger(datos.cuotas) ||
        datos.cuotas < 1 ||
        datos.cuotas > 360)
    )
      return;
    const numero = this.hipoteticas().length + 1;
    this.hipoteticas.update((lista) => [
      ...lista,
      {
        id: nuevoId('hipotetica'),
        nombre: this.i18n.t('planning.sim.debt.newName', { n: numero }),
        tipo: 'hipotetica',
        saldo: 1_000_000,
        tasaMensual: TASA_MENSUAL_SUPUESTA_TARJETA,
        cuotas: CUOTAS_SUPUESTAS,
        ...(datos ? { ...datos, nombre: datos.nombre.trim().slice(0, 100) } : {}),
      },
    ]);
  }

  renombrarHipotetica(id: string, nombre: string): void {
    this.hipoteticas.update((lista) => lista.map((d) => (d.id === id ? { ...d, nombre } : d)));
  }

  quitarHipotetica(id: string): void {
    this.hipoteticas.update((lista) => lista.filter((d) => d.id !== id));
    this.eventos.update((lista) => lista.filter((e) => e.deudaId !== id));
  }

  agregarEvento(tipo: EventoDelEscenario['tipo'], usarCalendario = false): void {
    const deuda = this.deudasDelEscenario()[0];
    if (!deuda) return;
    const evento: EventoDelEscenario =
      tipo === 'abono'
        ? { tipo, id: nuevoId('evento'), deudaId: deuda.id, mes: 3, monto: 500_000 }
        : { tipo, id: nuevoId('evento'), deudaId: deuda.id, mes: 3, tasaMensual: Math.max(0, deuda.tasaMensual - 0.5) };
    const mes = Math.max(evento.mes, this.desfaseDePropuesta());
    this.eventos.update((lista) => [
      ...lista,
      usarCalendario
        ? { ...evento, mes, mesCalendario: addMonthsToIso(this.hoy().slice(0, 7) + '-01', mes).slice(0, 7) }
        : evento,
    ]);
  }

  editarEvento(
    id: string,
    cambio: Partial<Pick<EventoDelEscenario, 'deudaId' | 'mes' | 'mesCalendario'>> & {
      monto?: number;
      tasaMensual?: number;
    },
  ): void {
    this.eventos.update((lista) =>
      lista.map((e) => {
        if (e.id !== id) return e;
        const comun = {
          deudaId: cambio.deudaId ?? e.deudaId,
          mes: cambio.mes ?? e.mes,
          mesCalendario: cambio.mesCalendario ?? (cambio.mes === undefined ? e.mesCalendario : undefined),
        };
        return e.tipo === 'abono'
          ? { ...e, ...comun, monto: cambio.monto ?? e.monto }
          : { ...e, ...comun, tasaMensual: cambio.tasaMensual ?? e.tasaMensual };
      }),
    );
  }

  quitarEvento(id: string): void {
    this.eventos.update((lista) => lista.filter((e) => e.id !== id));
  }

  restablecer(): void {
    this.ajustes.set({});
    this.excluidas.set(new Set());
    this.hipoteticas.set([]);
    this.eventos.set([]);
    this.abonoMensual.set(0);
    this.inicioDePropuesta.set('');
    this.modoDeDeudas.set('monto');
    this.orden.set('tasa');
    this.recorte.set(0);
    this.ajustesDeLinea.set({});
    this.recurrentesQuitados.set(new Set());
    this.cambiosDeFlujo.set([]);
    this.compraMonto.set(0);
    this.metaMonto.set(0);
    this.metaAhorroInicial.set(0);
    this.inversionAporte.set(0);
    this.inversionInicial.set(0);
  }

  ajustarLinea(id: string, ajuste: Partial<AjusteDeLinea>, montoOriginal: number): void {
    this.ajustesDeLinea.update((actual) => {
      const previo = actual[id] ?? { incluida: true, monto: montoOriginal };
      return { ...actual, [id]: { ...previo, ...ajuste } };
    });
  }

  lineaVigente(id: string, montoOriginal: number): AjusteDeLinea {
    return this.ajustesDeLinea()[id] ?? { incluida: true, monto: montoOriginal };
  }

  alternarRecurrente(id: string, quitado: boolean): void {
    this.recurrentesQuitados.update((actual) => {
      const siguiente = new Set(actual);
      if (quitado) siguiente.add(id);
      else siguiente.delete(id);
      return siguiente;
    });
  }

  agregarCambio(tipo: CambioDeFlujo['tipo']): void {
    const numero = this.cambiosDeFlujo().length + 1;
    const clave = tipo === 'ingreso' ? 'planning.sim.flow.newIncome' : 'planning.sim.flow.newExpense';
    this.cambiosDeFlujo.update((lista) => [
      ...lista,
      { id: nuevoId('cambio'), nombre: this.i18n.t(clave, { n: numero }), tipo, monto: 200_000, desde: 1, hasta: null },
    ]);
  }

  editarCambio(id: string, cambio: Partial<Omit<CambioDeFlujo, 'id'>>): void {
    this.cambiosDeFlujo.update((lista) => lista.map((c) => (c.id === id ? { ...c, ...cambio } : c)));
  }

  quitarCambio(id: string): void {
    this.cambiosDeFlujo.update((lista) => lista.filter((c) => c.id !== id));
  }

  guardarEscenario(nombre: string, instantanea?: Omit<EscenarioGuardado, 'id' | 'nombre'>): void {
    const escenario = this.escenario();
    this.escenariosGuardados.update((lista) => [
      ...lista.slice(1 - MAXIMO_DE_ESCENARIOS_GUARDADOS),
      {
        id: nuevoId('escenario'),
        nombre: nombre.trim() || this.nombrePorDefecto(lista),
        saldoTotal: escenario.saldoTotal,
        ahorroAcumulado: escenario.ahorroAcumulado,
        flujoLibre: escenario.flujoLibre,
        ...instantanea,
      },
    ]);
  }

  private nombrePorDefecto(lista: readonly EscenarioGuardado[]): string {
    const usados = new Set(lista.map((e) => e.nombre));
    let n = lista.length + 1;
    while (usados.has(this.i18n.t('planning.sim.compare.defaultName', { n }))) n++;
    return this.i18n.t('planning.sim.compare.defaultName', { n });
  }

  quitarEscenario(id: string): void {
    this.escenariosGuardados.update((lista) => lista.filter((e) => e.id !== id));
  }

  readonly escenariosOcultos = signal<ReadonlySet<string>>(new Set());

  alternarEscenario(id: string): void {
    this.escenariosOcultos.update((actual) => {
      const siguiente = new Set(actual);
      if (!siguiente.delete(id)) siguiente.add(id);
      return siguiente;
    });
  }

  readonly escenariosDisponibles = computed<EscenarioGuardado[]>(() => [
    {
      id: 'actual',
      nombre: this.i18n.t('planning.sim.series.scenario'),
      saldoTotal: this.escenario().saldoTotal,
      ahorroAcumulado: this.escenario().ahorroAcumulado,
      flujoLibre: this.escenario().flujoLibre,
    },
    {
      id: 'base',
      nombre: this.i18n.t('planning.sim.series.base'),
      saldoTotal: this.base().saldoTotal,
      ahorroAcumulado: this.base().ahorroAcumulado,
      flujoLibre: this.base().flujoLibre,
    },
    ...this.escenariosGuardados(),
  ]);
  readonly escenariosAComparar = computed(() =>
    this.escenariosDisponibles().filter((e) => !this.escenariosOcultos().has(e.id)),
  );

  readonly borradorReparto = linkedSignal({
    source: () => this.store.organization()?.id,
    computation: borradorInicialDelReparto,
  });
  readonly metasReparto = linkedSignal({
    source: () => this.store.organization()?.id,
    computation: metasInicialesDelReparto,
  });
  readonly fotosDelPlan = linkedSignal({
    source: () => this.store.organization()?.id,
    computation: (): FotoDelPlan[] => [],
  });
  readonly estado = computed(() => serializarEstado(this));

  restaurar(json: string | null): void {
    this.restablecer();
    this.escenariosGuardados.set([]);
    this.escenariosOcultos.set(new Set());
    this.borradorReparto.set(borradorInicialDelReparto());
    this.metasReparto.set(metasInicialesDelReparto());
    this.fotosDelPlan.set([]);
    const guardado = leerEstado(json);
    if (guardado) aplicarEstado(this, guardado);
  }

  private etiquetasDesdeHoy(cantidad: number): string[] {
    const formato = new Intl.DateTimeFormat(this.store.preferences().locale, {
      month: 'short',
      year: '2-digit',
      timeZone: 'UTC',
    });
    const [anio, mes] = this.hoy().split('-').map(Number);
    return Array.from({ length: cantidad }, (_, i) => formato.format(new Date(Date.UTC(anio, mes - 1 + i, 1))));
  }
}
