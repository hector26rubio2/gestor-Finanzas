import { Injectable, OnDestroy, computed, effect, inject, signal, untracked } from '@angular/core';
import { ApiWritesBus, FinanceApiClient } from '@core/api';
import type { Movement } from '@core/state';
import { traerMovimientosDeTarjetas } from '@shared/tarjetas';
import { filtrarCuentas } from './dominio/filtrar-cuentas';
import { agruparCuentasPorTipo, idVigenteDeCuenta } from './dominio/cuentas-tableta-logica';
import { ponerAccionDeCabecera, type AccionDeCabecera } from '@shared/header-actions.service';
import { elementosDelCarrusel } from './dominio/seleccion-del-carrusel';
import { aplicarSiVigente, crearUltimaPeticion } from './dominio/ultima-peticion';
import { construirVisual, crearEntorno } from '@shared/graficas';
import { deudaPendienteComoMovimientos } from './dominio/deuda-por-categoria';
import { NivelDeUso, usoDeCredito } from './dominio/uso-de-credito';

import { NivelDeAvance } from '@ui/barra-de-avance';
import { IconName } from '@ui/icon/icon';
import { AppStore, CAPABILITIES, Account, clasificar } from '@core/state';
import { agruparPorDia } from '@ui/fila-movimiento';
import { I18nService } from '@core/i18n';
import { MovementsBookService, presentarFilaDeMovimiento, signoVisibleDeMovimiento } from '@shared/movements';
import { crearLecturaDeMovimientos } from '@shared/movements/lectura-de-movimientos';
import { compactMoney, marcasDeValores } from '@shared/utils';
import { ChartThemeService, barrasAgrupadas, barrasHorizontales } from '@ui/chart';
import { Pantalla } from '@ui/pantalla';
import {
  HEALTHY_UTILIZATION_PERCENT,
  creditCards,
  mostOverextendedCard,
  mostUsedCard,
  nextCardDue,
} from './dominio/card-insights';
import {
  PERIODOS_DE_HISTORIA,
  crearHistoriaDeSaldos,
  rangosMensuales,
  variacion,
  crearMovimientosDelPeriodo,
} from '@shared/historia';
import { P } from '@core/modelo';
import { addDaysToIso } from '@core/utils';

const CUENTAS_EN_COLUMNAS = 6;
const LARGO_MAXIMO_POR_LINEA = 14;
const MARCAS_EN_MOVIL = 4;
const TAMANO_DE_MARCA_EN_MOVIL = 11;
const ANCHO_DE_NOMBRE_EN_MOVIL = 100;
const SALTO = '\n';

function recortar(texto: string): string {
  return texto.length > LARGO_MAXIMO_POR_LINEA ? `${texto.slice(0, LARGO_MAXIMO_POR_LINEA - 1).trimEnd()}…` : texto;
}

export function partirEtiqueta(nombre: string): string {
  if (nombre.length <= LARGO_MAXIMO_POR_LINEA) return nombre;
  const palabras = nombre.split(' ');
  let primera = '';
  let usadas = 0;
  while (usadas < palabras.length) {
    const candidata = primera ? `${primera} ${palabras[usadas]}` : palabras[usadas];
    if (candidata.length > LARGO_MAXIMO_POR_LINEA) break;
    primera = candidata;
    usadas++;
  }
  if (!primera)
    return [nombre.slice(0, LARGO_MAXIMO_POR_LINEA), recortar(nombre.slice(LARGO_MAXIMO_POR_LINEA))].join(SALTO);
  return [primera, recortar(palabras.slice(usadas).join(' '))].join(SALTO);
}
const MOVIMIENTOS_RECIENTES = 10;

const NIVEL_DE_AVANCE: Readonly<Record<NivelDeUso, NivelDeAvance>> = {
  ok: 'acento',
  alerta: 'alerta',
  excedido: 'excedido',
};

const ICONO_POR_TIPO: Readonly<Record<Account['type'], IconName>> = {
  savings: 'bank',
  checking: 'bank',
  cash: 'cash',
  wallet: 'wallet',
  other: 'accounts',
  credit: 'accounts',
};

@Injectable()
export class AccountsFachada implements OnDestroy {
  readonly Math = Math;
  private readonly store = inject(AppStore);
  readonly book = inject(MovementsBookService);
  private readonly intentoDeCarga = signal(false);
  private readonly marcarIntento = effect(() => {
    if (this.book.movementsLoading()) untracked(() => this.intentoDeCarga.set(true));
  });
  readonly cargandoMovimientos = computed(
    () =>
      this.book.movementsLoading() ||
      (this.capabilities.allows(P.movimientos.ver) && !this.store.movimientosListos() && !this.intentoDeCarga()),
  );
  readonly i18n = inject(I18nService);
  private readonly capabilities = inject(CAPABILITIES);

  private readonly referenceDate = computed(() => this.store.hoy());
  private readonly cards = computed(() => creditCards(this.store.data().accounts));
  private readonly debtOf = (card: Account) => this.store.deudaDe(card);
  readonly nextDue = computed(() => nextCardDue(this.cards(), this.debtOf, this.referenceDate()));
  private readonly ultimos30 = crearMovimientosDelPeriodo(
    computed(() => ({ start: addDaysToIso(this.store.hoy(), -30), end: this.store.hoy() })),
  );
  readonly mostUsed = computed(() => mostUsedCard(this.cards(), this.ultimos30.movimientos(), this.referenceDate()));
  readonly mostOverextended = computed(() => mostOverextendedCard(this.cards(), this.debtOf));
  readonly healthyPercent = HEALTHY_UTILIZATION_PERCENT;
  private readonly historia = crearHistoriaDeSaldos(
    computed(() => rangosMensuales(PERIODOS_DE_HISTORIA, this.store.hoy())),
  );
  readonly historiaEtiqueta = computed(() => this.i18n.t('kpi.history.month', { count: PERIODOS_DE_HISTORIA }));
  readonly variacion = variacion;
  readonly availableSeries = computed(() => this.historia().map((punto) => punto.available));
  readonly debtSeries = computed(() => this.historia().map((punto) => punto.debt));
  private readonly temaGrafica = inject(ChartThemeService);
  private readonly pantalla = inject(Pantalla);
  private readonly compacto = (valor: number) => compactMoney(valor, this.store.preferences().locale);
  private readonly cuentasDeSaldo = computed(() =>
    this.store
      .data()
      .accounts.filter((account) => account.type !== 'credit' && account.currency === this.store.baseCurrency()),
  );
  readonly balancesOption = computed(() => {
    const palette = this.temaGrafica.palette();
    const cuentas = [...this.cuentasDeSaldo()]
      .map((account) => ({ nombre: account.name, saldo: this.store.balance(account) }))
      .sort((a, b) => b.saldo - a.saldo)
      .slice(0, 8);
    const enMovil = this.pantalla.dispositivo() === 'movil';
    const barras = cuentas.length <= CUENTAS_EN_COLUMNAS && !enMovil ? barrasAgrupadas : barrasHorizontales;
    const opcion = barras(
      palette,
      cuentas.map((cuenta) => (enMovil ? cuenta.nombre : partirEtiqueta(cuenta.nombre))),
      [
        {
          nombre: this.i18n.t('accounts.chart.balance'),
          valores: cuentas.map((cuenta) => cuenta.saldo),
          color: palette.accent,
        },
      ],
      (valor: number) => this.dinero(valor),
      this.compacto,
    );
    return enMovil
      ? this.ajustarParaMovil(
          opcion,
          cuentas.map((cuenta) => cuenta.saldo),
        )
      : opcion;
  });
  private ajustarParaMovil(opcion: ReturnType<typeof barrasHorizontales>, saldos: readonly number[]) {
    const marcas = marcasDeValores(Math.min(0, ...saldos), Math.max(0, ...saldos), MARCAS_EN_MOVIL);
    const eje = opcion.xAxis as { axisLabel: object };
    const categorias = opcion.yAxis as { axisLabel: object };
    return {
      ...opcion,
      grid: { ...(opcion.grid as object), right: 4 },
      xAxis: {
        ...eje,
        axisLabel: { ...eje.axisLabel, fontSize: TAMANO_DE_MARCA_EN_MOVIL, hideOverlap: true },
        splitNumber: MARCAS_EN_MOVIL,
        ...marcas,
      },
      yAxis: { ...categorias, axisLabel: { ...categorias.axisLabel, width: ANCHO_DE_NOMBRE_EN_MOVIL } },
    };
  }
  readonly cuentasConDatos = computed(() => this.cuentasDeSaldo().length > 0);
  private readonly api = inject(FinanceApiClient);
  private readonly escrituras = inject(ApiWritesBus);
  private readonly movimientosDeTarjetas = signal<readonly Movement[]>([]);
  private readonly ultimaPeticionDeTarjetas = crearUltimaPeticion();
  private readonly traerMovimientosDeTarjetas = effect(() => {
    const ids = this.cards().map((card) => card.id);
    this.escrituras.version();
    const catalogo = this.store.kindCatalog();
    untracked(() => {
      void aplicarSiVigente(
        traerMovimientosDeTarjetas(this.api, this.i18n, catalogo, ids),
        this.ultimaPeticionDeTarjetas.iniciar(),
        (movimientos) => this.movimientosDeTarjetas.set(movimientos),
        () => {
          this.movimientosDeTarjetas.set([]);
          this.store.toast.set(this.i18n.t('accounts.cards.loadError'));
        },
      );
    });
  });
  private readonly deudaPendiente = computed(() =>
    deudaPendienteComoMovimientos(this.cards(), this.movimientosDeTarjetas()),
  );
  readonly vistaDeFlujo = signal<'spend' | 'debt'>('spend');
  readonly opcionesDeFlujo = computed(() => [
    { value: 'spend', label: this.i18n.t('accounts.chart.flow.spend') },
    { value: 'debt', label: this.i18n.t('accounts.chart.flow.debt') },
  ]);
  elegirVistaDeFlujo(valor: string): void {
    this.vistaDeFlujo.set(valor === 'debt' ? 'debt' : 'spend');
  }
  private readonly movimientosDelFlujo = computed(() =>
    this.vistaDeFlujo() === 'debt' ? this.deudaPendiente() : this.ultimos30.movimientos(),
  );
  readonly flujoConDatos = computed(() =>
    this.movimientosDelFlujo().some(
      (movimiento) => movimiento.kind === 'expense' && clasificar(movimiento).flujo === 'sale',
    ),
  );
  readonly flujoTitulo = computed(() =>
    this.i18n.t(this.vistaDeFlujo() === 'debt' ? 'accounts.chart.cardsTitle' : 'accounts.chart.spendTitle'),
  );
  readonly flujoVacio = computed(() =>
    this.i18n.t(this.vistaDeFlujo() === 'debt' ? 'accounts.chart.noDebt' : 'accounts.chart.noSpend'),
  );
  readonly flujoOption = computed(() =>
    construirVisual({
      config: { tipo: 'sankey', dimension: 'account', dimension2: 'category', measure: 'expense' },
      movs: this.movimientosDelFlujo(),
      entorno: crearEntorno(this.store, this.i18n, this.temaGrafica.palette(), 'month', this.flujoTitulo()),
    }),
  );

  readonly cuentasListadas = computed(() => this.filteredAccounts().filter((cuenta) => cuenta.type !== 'credit'));
  readonly tarjetasListadas = computed(() => this.filteredAccounts().filter((cuenta) => cuenta.type === 'credit'));
  iconoDeCuenta(tipo: Account['type']): IconName {
    return ICONO_POR_TIPO[tipo];
  }
  usoDe(tarjeta: Account) {
    return usoDeCredito(this.debtOf(tarjeta), tarjeta.limit);
  }
  nivelDeAvance(nivel: NivelDeUso): NivelDeAvance {
    return NIVEL_DE_AVANCE[nivel];
  }

  readonly accountQuery = signal('');
  readonly accountType = signal<'all' | Account['type']>('all');
  readonly filteredAccounts = computed(() =>
    filtrarCuentas(
      this.store.data().accounts,
      this.accountQuery(),
      this.accountType(),
      this.store.preferences().locale,
    ),
  );
  readonly elementosDelCarrusel = computed(() => elementosDelCarrusel(this.filteredAccounts()));
  readonly selectedAccountFilter = computed(() => this.store.accountFilter());
  readonly cuentaSeleccionada = computed(() => {
    const id = this.store.accountFilter();
    return id === 'all' ? null : (this.store.account(id) ?? null);
  });
  readonly lecturaDeLaCuenta = crearLecturaDeMovimientos(
    computed(() => {
      const cuenta = this.cuentaSeleccionada();
      if (!cuenta) return null;
      return { filter: cuenta.type === 'credit' ? { cards: [cuenta.id] } : { accounts: [cuenta.id] } };
    }),
  );
  readonly puedePagar = computed(() => this.capabilities.allows(P.movimientos.pagos.crear));
  deudaDe(cuenta: Account): number {
    return this.debtOf(cuenta);
  }
  registrarAbono(id: string): void {
    this.store.inspect('card', id);
    this.store.cardPaymentMode.set(true);
  }

  setAccountQuery(value: string): void {
    this.accountQuery.set(value);
  }
  setAccountType(value: 'all' | Account['type']): void {
    this.accountType.set(value);
  }
  filterByAccount(id: string): void {
    this.store.accountFilter.set(id);
    void this.book.loadMovementPage(1);
  }
  selectAccount(id: string, type: string): void {
    this.filterByAccount(id);
    this.store.cardPaymentMode.set(false);
    this.store.inspect(type === 'credit' ? 'card' : 'account', id);
  }

  readonly filasDeMovimientos = computed(() => {
    const categorias = new Map(this.store.categories().map((categoria) => [categoria.name, categoria]));
    return this.store
      .movements()
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, MOVIMIENTOS_RECIENTES)
      .map((movimiento) => {
        const fila = presentarFilaDeMovimiento(movimiento, {
          categoria: categorias.get(movimiento.category),
          formatearImporte: (valor) => this.store.money(valor),
          importeSegun: 'economia',
        });
        return {
          id: fila.id,
          date: fila.date,
          description: fila.descripcion,
          category: fila.categoria,
          icon: fila.icono,
          color: fila.color,
          tipo: fila.tipo,
          importe: fila.tipo === 'neutro' ? signoVisibleDeMovimiento(movimiento) + fila.importe : fila.importe,
        };
      });
  });
  readonly gruposDeMovimientos = computed(() =>
    agruparPorDia(this.filasDeMovimientos(), this.store.hoy(), this.store.preferences().locale, {
      hoy: this.i18n.t('day.today'),
      ayer: this.i18n.t('day.yesterday'),
    }),
  );
  readonly tituloDeMovimientos = computed(() => {
    const cuenta = this.cuentaSeleccionada();
    return cuenta
      ? this.i18n.t('accounts.detail.recentOf', { name: cuenta.name })
      : this.i18n.t('accounts.detail.recent');
  });
  readonly totalDisponible = computed(() => this.store.money(this.store.available()));
  readonly deudaTotal = computed(() => this.store.money(this.store.debt()));

  elegirCuenta(id: string): void {
    if (this.store.accountFilter() === id) return this.filterByAccount('all');
    this.filterByAccount(id);
    this.store.cardPaymentMode.set(false);
  }
  readonly orientacion = this.pantalla.orientacion;
  readonly horizontal = computed(
    () => this.orientacion() === 'horizontal' || ['escritorio', 'ultra'].includes(this.pantalla.dispositivo()),
  );
  readonly puedeCrear = computed(() => this.capabilities.allows(P.cuentas.crear));
  readonly cantidadDeCuentas = computed(() => this.store.data().accounts.length);
  readonly hoy = computed(() => this.store.hoy());
  readonly locale = computed(() => this.store.preferences().locale);
  readonly tamanoDePagina = computed(() => this.store.remoteMovementSize());
  readonly totalDeFilas = computed(() => this.store.remoteMovementTotal());
  readonly paginaRemota = computed(() => this.store.remoteMovementPage());
  readonly panelAbierto = signal(false);
  readonly elegida = computed(() => {
    const id = this.selectedAccountFilter();
    return id === 'all' ? null : id;
  });
  readonly grupos = computed(() => agruparCuentasPorTipo(this.filteredAccounts(), (cuenta) => this.saldoDe(cuenta)));
  private readonly mantenerVigente = effect(() => {
    if (!this.horizontal()) return;
    const id = idVigenteDeCuenta(
      this.filteredAccounts().map((cuenta) => cuenta.id),
      this.elegida(),
    );
    if (id !== null && id !== this.elegida()) untracked(() => this.filterByAccount(id));
  });
  private readonly cabecera = ponerAccionDeCabecera(() => this.accionDeCabecera());

  dinero(valor: number, moneda?: string): string {
    return this.store.money(valor, moneda);
  }
  saldoDe(cuenta: Account): number {
    return this.store.balance(cuenta);
  }
  saldoVisible(cuenta: Account): number {
    return cuenta.type === 'credit' ? 0 - this.deudaDe(cuenta) || 0 : this.saldoDe(cuenta);
  }
  crearCuenta(accountType?: Account['type']): void {
    this.store.form.set({ kind: 'account', accountType });
  }
  elegirEnHorizontal(cuenta: Account): void {
    if (this.elegida() !== cuenta.id) this.seleccionar(cuenta);
  }
  elegirEnVertical(cuenta: Account): void {
    this.seleccionar(cuenta);
    this.panelAbierto.set(true);
  }
  cerrarPanel(): void {
    this.panelAbierto.set(false);
    this.filterByAccount('all');
  }
  private seleccionar(cuenta: Account): void {
    this.filterByAccount(cuenta.id);
    this.store.cardPaymentMode.set(false);
  }
  private accionDeCabecera(): AccionDeCabecera | null {
    if (!this.puedeCrear()) return null;
    const dispositivo = this.pantalla.dispositivo();
    if (dispositivo === 'movil')
      return {
        icono: 'plus',
        etiqueta: this.i18n.t('workspace.actions.newAccount'),
        ejecutar: () => this.crearCuenta(),
      };
    if (dispositivo !== 'tableta') return null;
    return {
      icono: 'more',
      etiqueta: this.i18n.t('workspace.actions.more'),
      ejecutar: () => undefined,
      tour: 'cuentas-nueva',
      opciones: [
        { icono: 'plus', etiqueta: this.i18n.t('workspace.actions.newAccount'), ejecutar: () => this.crearCuenta() },
        {
          icono: 'plus',
          etiqueta: this.i18n.t('form.movement.account.addCard'),
          ejecutar: () => this.crearCuenta('credit'),
        },
      ],
    };
  }
  verDetalle(cuenta: Account): void {
    this.store.cardPaymentMode.set(false);
    this.store.inspect(cuenta.type === 'credit' ? 'card' : 'account', cuenta.id);
  }
  abrirMovimiento(id: string): void {
    this.store.inspect('movement', id);
  }

  ngOnDestroy(): void {
    if (this.store.accountFilter() === 'all' && !this.book.pinned().length) return;
    this.store.accountFilter.set('all');
    this.book.pinned.set([]);
    void this.book.loadMovementPage(1);
  }
}
