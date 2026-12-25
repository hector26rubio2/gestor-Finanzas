import { DestroyRef, Injectable, computed, effect, inject, signal } from '@angular/core';
import { RemoteBootstrap } from '@core/session/remote-bootstrap';
import { P } from '@core/modelo';
import { AppStore, CAPABILITIES } from '@core/state';
import { returnRate } from '@core/utils';
import { I18nService } from '@core/i18n';
import { CompromisosService } from '@core/compromisos';
import { patrimonioNeto } from '@core/saldos';
import { SIN_DATO, compactMoney, etiquetaDeInstrumento } from '@shared/utils';
import { Pantalla } from '@ui/pantalla';
import { ChartThemeService, anillo } from '@ui/chart';
import { bloquesDeCostoValor } from './dominio/bloques-de-costo-valor';
import { filaDeInversion } from './dominio/fila-de-inversion';
import { resumenCartera } from './dominio/resumen-cartera';

@Injectable()
export class PortfolioFachada {
  private readonly store = inject(AppStore);
  private readonly pantalla = inject(Pantalla);
  readonly i18n = inject(I18nService);
  private readonly capabilities = inject(CAPABILITIES);
  readonly puedeEditar = computed(() => this.capabilities.allows(P.patrimonio.inversiones.editar));
  readonly puedeCrear = computed(() => this.capabilities.allows(P.patrimonio.inversiones.crear));
  private readonly arranque = inject(RemoteBootstrap);
  readonly cargando = computed(() => this.arranque.cargando('investments'));
  readonly errorDeInversiones = computed(
    () => this.capabilities.allows(P.patrimonio.ver) && this.arranque.falloDeCarga('investments'),
  );

  reintentarInversiones(): void {
    void this.arranque.asegurar('investments');
  }

  readonly hayInversiones = computed(() => this.store.data().investments.length > 0);
  readonly puedeCrearPrimeraInversion = computed(
    () =>
      this.capabilities.allows(P.patrimonio.ver) &&
      this.puedeCrear() &&
      this.arranque.cargaConfirmada('investments') &&
      !this.hayInversiones(),
  );

  readonly investmentColumns = computed(() => [
    { key: 'name', label: this.i18n.t('portfolio.column.name'), essential: true },
    { key: 'type', label: this.i18n.t('portfolio.column.type'), facet: true, hidden: true },
    { key: 'institution', label: this.i18n.t('portfolio.column.institution'), facet: true, hidden: true },
    { key: 'risk', label: this.i18n.t('portfolio.column.risk'), facet: true, hidden: true },
    { key: 'cost', label: this.i18n.t('portfolio.column.cost'), numerica: true },
    { key: 'value', label: this.i18n.t('portfolio.column.value'), numerica: true },
    { key: 'return', label: this.i18n.t('portfolio.column.return'), numerica: true },
  ]);
  readonly investmentRows = computed(() =>
    this.store.data().investments.map((i) => ({
      ...filaDeInversion(
        i,
        (valor, moneda) => this.store.money(valor, moneda),
        (valor, costo) => this.rendimientoDe(valor, costo),
      ),
      type: this.instrumento(i.type),
      subtitulo: [
        this.instrumento(i.type),
        i.institution,
        i.isActive === false && this.i18n.t('portfolio.archive.archived'),
      ]
        .filter(Boolean)
        .join(' · '),
    })),
  );
  readonly resumen = computed(() => resumenCartera(this.store.data().investments, this.store.baseCurrency()));
  readonly investmentValue = computed(() => this.resumen().valor);
  readonly investmentGain = computed(() => this.resumen().ganancia);
  readonly gainIcon = computed(() => (this.investmentGain() < 0 ? ('trendDown' as const) : ('trendUp' as const)));
  readonly valueHint = computed(() => {
    const base = this.i18n.t('portfolio.kpi.investments.hint');
    const otras = this.resumen().otrasMonedas;
    if (otras.length === 0) return base;
    const fuera = otras.map((o) => this.store.money(o.valor, o.moneda)).join(' · ');
    return `${base} · ${this.i18n.t('portfolio.kpi.investments.otherCurrencies', { value: fuera })}`;
  });
  private readonly temaGrafica = inject(ChartThemeService);
  private readonly dineroDeGrafica = (valor: number) => this.store.money(valor);
  dinero(valor: number, moneda?: string): string {
    return this.store.money(valor, moneda);
  }
  private readonly compacto = (valor: number) => compactMoney(valor, this.store.preferences().locale);
  instrumento(tipo: string, agrupado = false): string {
    return etiquetaDeInstrumento(tipo, (clave) => this.i18n.t(clave), agrupado);
  }
  readonly hasInvestments = computed(() => this.store.data().investments.some((i) => i.value > 0 || i.cost > 0));
  readonly distributionOption = computed(() => {
    const porTipo = new Map<string, number>();
    for (const inversion of this.store.data().investments.filter((i) => i.currency === this.store.baseCurrency()))
      porTipo.set(
        this.instrumento(inversion.type, true),
        (porTipo.get(this.instrumento(inversion.type, true)) ?? 0) + inversion.value,
      );
    const base = anillo(
      this.temaGrafica.palette(),
      [...porTipo.entries()].map(([nombre, valor]) => ({ nombre, valor })),
      this.dineroDeGrafica,
      { valor: this.compacto(this.investmentValue()), etiqueta: this.i18n.t('portfolio.chart.total') },
    ) as Record<string, unknown> & { series: Record<string, unknown>[] };
    return {
      ...base,
      legend: { show: false },
      media: undefined,
      series: base.series.map((serie) => ({ ...serie, center: ['50%', '50%'], radius: ['62%', '88%'] })),
    };
  });
  readonly bloquesDeCostoValor = computed(() =>
    bloquesDeCostoValor(
      this.inversiones(),
      (valor, moneda) => this.store.money(valor, moneda),
      (valor, costo) => this.rendimientoDe(valor, costo),
    ),
  );
  readonly otrasMonedasTexto = computed(() => {
    const otras = this.resumen().otrasMonedas;
    if (otras.length === 0) return '';
    const fuera = otras.map((o) => this.store.money(o.valor, o.moneda)).join(' · ');
    return this.i18n.t('portfolio.kpi.investments.otherCurrencies', { value: fuera });
  });
  readonly investmentReturn = computed(() => this.porcentajeDeRendimiento(this.resumen().rendimiento));
  readonly avisoSinCosto = computed(() => {
    const count = this.resumen().sinCosto;
    return count ? this.i18n.t('portfolio.kpi.gain.withoutCost', { count }) : '';
  });
  readonly pistaDeGanancia = computed(() =>
    [this.i18n.t('portfolio.kpi.gain.hint', { rate: this.investmentReturn() }), this.avisoSinCosto()]
      .filter(Boolean)
      .join(' · '),
  );
  private porcentajeDeRendimiento(tasa: number | null): string {
    return tasa === null ? SIN_DATO : `${this.store.number(tasa, 1)} %`;
  }
  rendimientoDe(valor: number, costo: number): string {
    return costo === 0 && valor > 0
      ? this.i18n.t('portfolio.value.noCost')
      : this.porcentajeDeRendimiento(returnRate(valor, costo));
  }
  private readonly compromisos = inject(CompromisosService);
  readonly prestamos = this.compromisos.prestamos;
  readonly patrimonioNeto = computed(() =>
    patrimonioNeto(this.store.available(), this.investmentValue(), this.store.debt(), this.prestamos()),
  );
  readonly inversiones = computed(() => this.store.data().investments);
  readonly inversionElegidaId = signal<string | null>(null);
  readonly inversionElegida = computed(
    () => this.inversiones().find((i) => i.id === this.inversionElegidaId()) ?? null,
  );
  readonly leyendaDelAnillo = computed(() => {
    const colores = this.temaGrafica.palette().categorical;
    const porTipo = new Map<string, number>();
    for (const inversion of this.inversiones().filter((i) => i.currency === this.store.baseCurrency()))
      porTipo.set(
        this.instrumento(inversion.type, true),
        (porTipo.get(this.instrumento(inversion.type, true)) ?? 0) + inversion.value,
      );
    const total = [...porTipo.values()].reduce((suma, valor) => suma + valor, 0);
    return [...porTipo.entries()].map(([tipo, valor], indice) => ({
      tipo,
      valor,
      porcentaje: total > 0 ? (valor / total) * 100 : 0,
      color: colores[indice % colores.length],
    }));
  });
  porcentaje(valor: number): string {
    return `${this.store.number(valor, 1)} %`;
  }
  readonly patrimonioLiquido = computed(() => {
    const prestamos = this.prestamos();
    return prestamos && this.store.available() - this.store.debt() - prestamos.porPagar;
  });
  cifraDePatrimonio(valor: number | null): string {
    return valor === null ? SIN_DATO : this.dinero(valor);
  }
  readonly orientacion = this.pantalla.orientacion;
  readonly horizontal = computed(() => this.orientacion() === 'horizontal');
  private readonly conDetalleAlLado = computed(() => {
    const dispositivo = this.pantalla.dispositivo();
    return dispositivo === 'tableta' ? this.horizontal() : dispositivo !== 'movil';
  });
  elegir(inversionId: string): void {
    this.inversionElegidaId.set(inversionId);
  }
  constructor() {
    this.compromisos.obligaciones.solicitar(inject(DestroyRef));
  }
  private readonly mantenerVigente = effect(() => {
    const primera = this.inversiones()[0];
    if (this.conDetalleAlLado() && !this.inversionElegida() && primera) this.elegir(primera.id);
  });
  elegirFila(inversionId: string): void {
    this.elegir(inversionId);
    if (!this.conDetalleAlLado()) this.abrirFicha(inversionId);
  }
  registrar(kind: 'investment-operation' | 'investment-valuation', targetId: string): void {
    this.store.form.set({ kind, targetId });
  }
  readonly disponible = computed(() => this.store.available());
  readonly deuda = computed(() => this.store.debt());
  comoDeuda(valor: number, moneda?: string): string {
    return valor > 0 ? `−${this.dinero(valor, moneda)}` : this.dinero(valor, moneda);
  }
  conSigno(valor: number, moneda?: string): string {
    const signo = valor > 0 ? '+' : valor < 0 ? '−' : '';
    return signo + this.dinero(Math.abs(valor), moneda);
  }
  readonly ganancia = computed(() => this.conSigno(this.investmentGain()));
  readonly claseDeGanancia = computed(() =>
    this.investmentGain() > 0 ? 'text-success' : this.investmentGain() < 0 ? 'text-destructive' : '',
  );
  readonly saldosDeCuentas = computed(() =>
    this.store
      .data()
      .accounts.filter((cuenta) => cuenta.type !== 'credit')
      .map((cuenta) => ({ nombre: cuenta.name, valor: this.dinero(this.store.balance(cuenta), cuenta.currency) })),
  );
  readonly deudasDeTarjetas = computed(() =>
    this.store
      .data()
      .accounts.filter((cuenta) => cuenta.type === 'credit')
      .map((cuenta) => ({
        nombre: cuenta.name,
        valor: this.comoDeuda(this.store.deudaDe(cuenta), cuenta.currency),
      })),
  );
  crearInversion(): void {
    this.store.form.set({ kind: 'investment' });
  }
  abrirFicha(inversionId: string): void {
    this.store.inspect('investment', inversionId);
  }
}
