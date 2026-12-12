import { Injectable, computed, inject, signal } from '@angular/core';
import { RemoteBootstrap } from '@core/session/remote-bootstrap';
import { P } from '@core/session';
import { AppStore, CAPABILITIES } from '@core/state';
import { formatReturnRate } from '@core/utils';
import { I18nService } from '@core/i18n';
import { compactMoney } from '@shared/utils';
import { ChartThemeService, anillo, barrasHorizontales, etiquetaDeCentro } from '@ui/chart';
import { bloquesDeCostoValor } from './bloques-de-costo-valor';
import { filaDeInversion } from './fila-de-inversion';
import { resumenCartera } from './resumen-cartera';

@Injectable()
export class PortfolioFachada {
  readonly store = inject(AppStore);
  readonly i18n = inject(I18nService);
  private readonly capabilities = inject(CAPABILITIES);
  readonly puedeCrear = computed(() => this.capabilities.allows(P.patrimonio.inversiones.crear));
  private readonly arranque = inject(RemoteBootstrap);
  readonly cargando = computed(() => this.arranque.cargando('investments'));
  readonly hayInversiones = computed(() => this.store.data().investments.length > 0);

  readonly investmentColumns = computed(() => [
    { key: 'name', label: this.i18n.t('portfolio.column.name'), essential: true },
    { key: 'type', label: this.i18n.t('portfolio.column.type'), facet: true, hidden: true },
    { key: 'institution', label: this.i18n.t('portfolio.column.institution'), facet: true, hidden: true },
    { key: 'risk', label: this.i18n.t('portfolio.column.risk'), facet: true, hidden: true },
    { key: 'cost', label: this.i18n.t('portfolio.column.cost'), numerica: true },
    { key: 'value', label: this.i18n.t('portfolio.column.value'), numerica: true },
    { key: 'return', label: this.i18n.t('portfolio.column.return'), numerica: true },
    { key: 'actions', label: this.i18n.t('portfolio.column.actions'), sortable: false },
  ]);
  readonly investmentRows = computed(() =>
    this.store.data().investments.map((i) => filaDeInversion(i, (valor, moneda) => this.store.money(valor, moneda))),
  );
  readonly resumen = computed(() => resumenCartera(this.store.data().investments, this.store.baseCurrency()));
  readonly investmentValue = computed(() => this.resumen().valor);
  readonly investmentGain = computed(() => this.resumen().ganancia);
  readonly gainTone = computed(() => (this.investmentGain() < 0 ? ('danger' as const) : ('success' as const)));
  readonly gainIcon = computed(() => (this.investmentGain() < 0 ? ('trendDown' as const) : ('trendUp' as const)));
  readonly valueHint = computed(() => {
    const base = this.i18n.t('portfolio.kpi.investments.hint');
    const otras = this.resumen().otrasMonedas;
    if (otras.length === 0) return base;
    const fuera = otras.map((o) => this.store.money(o.valor, o.moneda)).join(' · ');
    return `${base} · ${this.i18n.t('portfolio.kpi.investments.otherCurrencies', { value: fuera })}`;
  });
  private readonly temaGrafica = inject(ChartThemeService);
  private readonly dinero = (valor: number) => this.store.money(valor);
  private readonly compacto = (valor: number) => compactMoney(valor, this.store.preferences().locale);
  readonly hasInvestments = computed(() => this.store.data().investments.some((i) => i.value > 0 || i.cost > 0));
  readonly distributionOption = computed(() => {
    const porTipo = new Map<string, number>();
    for (const inversion of this.store.data().investments.filter((i) => i.currency === this.store.baseCurrency()))
      porTipo.set(inversion.type, (porTipo.get(inversion.type) ?? 0) + inversion.value);
    return anillo(
      this.temaGrafica.palette(),
      [...porTipo.entries()].map(([nombre, valor]) => ({ nombre, valor })),
      this.dinero,
      { valor: this.compacto(this.investmentValue()), etiqueta: this.i18n.t('portfolio.chart.total') },
    );
  });
  readonly distributionCardOption = computed(() => {
    const base = this.distributionOption() as Record<string, unknown> & { series: Record<string, unknown>[] };
    return {
      ...base,
      legend: { show: false },
      media: undefined,
      series: base.series.map((serie) => ({ ...serie, center: ['50%', '50%'], radius: ['58%', '82%'] })),
    };
  });
  readonly distributionMovilOption = computed(() => {
    const base = this.distributionOption() as Record<string, unknown> & { series: Record<string, unknown>[] };
    const etiqueta = etiquetaDeCentro(
      this.temaGrafica.palette(),
      this.compacto(this.investmentValue()),
      this.i18n.t('portfolio.chart.total'),
      true,
    );
    return {
      ...base,
      legend: { show: false },
      media: undefined,
      series: base.series.map((serie) => ({
        ...serie,
        center: ['50%', '50%'],
        radius: ['70%', '86%'],
        label: etiqueta,
      })),
    };
  });
  readonly bloquesDeCostoValor = computed(() =>
    bloquesDeCostoValor(this.inversiones(), (valor, moneda) => this.store.money(valor, moneda)),
  );
  readonly otrasMonedasTexto = computed(() => {
    const otras = this.resumen().otrasMonedas;
    if (otras.length === 0) return '';
    const fuera = otras.map((o) => this.store.money(o.valor, o.moneda)).join(' · ');
    return this.i18n.t('portfolio.kpi.investments.otherCurrencies', { value: fuera });
  });
  readonly costValueOption = computed(() => {
    const palette = this.temaGrafica.palette();
    const cartera = this.store
      .data()
      .investments.filter((i) => i.currency === this.store.baseCurrency())
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);
    return barrasHorizontales(
      palette,
      cartera.map((i) => i.name),
      [
        { nombre: this.i18n.t('portfolio.column.cost'), valores: cartera.map((i) => i.cost), color: palette.muted },
        { nombre: this.i18n.t('portfolio.column.value'), valores: cartera.map((i) => i.value), color: palette.accent },
      ],
      this.dinero,
      this.compacto,
    );
  });
  readonly investmentReturn = computed(() => formatReturnRate(this.resumen().valor, this.resumen().costo));
  rendimientoDe(valor: number, costo: number): string {
    return formatReturnRate(valor, costo);
  }
  readonly patrimonioNeto = computed(() => this.store.available() + this.investmentValue() - this.store.debt());
  readonly inversiones = computed(() => this.store.data().investments);
  readonly inversionElegidaId = signal<string | null>(null);
  readonly inversionElegida = computed(
    () => this.inversiones().find((i) => i.id === this.inversionElegidaId()) ?? null,
  );
  readonly distribucionPorTipo = computed(() => {
    const porTipo = new Map<string, number>();
    for (const inversion of this.inversiones().filter((i) => i.currency === this.store.baseCurrency()))
      porTipo.set(inversion.type, (porTipo.get(inversion.type) ?? 0) + inversion.value);
    const total = [...porTipo.values()].reduce((suma, valor) => suma + valor, 0);
    return [...porTipo.entries()]
      .map(([tipo, valor]) => ({ tipo, valor, porcentaje: total > 0 ? (valor / total) * 100 : 0 }))
      .sort((a, b) => b.valor - a.valor);
  });
  readonly leyendaDelAnillo = computed(() => {
    const colores = this.temaGrafica.palette().categorical;
    const porTipo = new Map<string, number>();
    for (const inversion of this.inversiones().filter((i) => i.currency === this.store.baseCurrency()))
      porTipo.set(inversion.type, (porTipo.get(inversion.type) ?? 0) + inversion.value);
    const total = [...porTipo.values()].reduce((suma, valor) => suma + valor, 0);
    return [...porTipo.entries()].map(([tipo, valor], indice) => ({
      tipo,
      valor,
      porcentaje: total > 0 ? (valor / total) * 100 : 0,
      color: colores[indice % colores.length],
    }));
  });
  porcentaje(valor: number): string {
    return `${valor.toFixed(1)} %`;
  }
  elegir(inversionId: string): void {
    this.inversionElegidaId.set(inversionId);
  }
  editar(inversionId: string): void {
    this.store.inspect('investment', inversionId);
  }
}
