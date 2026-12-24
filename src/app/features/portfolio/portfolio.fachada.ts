import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { RemoteBootstrap } from '@core/session/remote-bootstrap';
import { P } from '@core/modelo';
import { AppStore, CAPABILITIES } from '@core/state';
import { returnRate } from '@core/utils';
import { I18nService } from '@core/i18n';
import { SIN_DATO, compactMoney, etiquetaDeInstrumento } from '@shared/utils';
import { ponerAccionDeCabecera, type AccionDeCabecera } from '@shared/header-actions.service';
import { Pantalla } from '@ui/pantalla';
import { ChartThemeService, anillo, barrasHorizontales, etiquetaDeCentro } from '@ui/chart';
import { bloquesDeCostoValor } from './dominio/bloques-de-costo-valor';
import { filaDeInversion } from './dominio/fila-de-inversion';
import { resumenCartera } from './dominio/resumen-cartera';

@Injectable()
export class PortfolioFachada {
  private readonly store = inject(AppStore);
  private readonly pantalla = inject(Pantalla);
  readonly i18n = inject(I18nService);
  private readonly capabilities = inject(CAPABILITIES);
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
    { key: 'actions', label: this.i18n.t('portfolio.column.actions'), sortable: false },
  ]);
  readonly investmentRows = computed(() =>
    this.store.data().investments.map((i) => ({
      ...filaDeInversion(
        i,
        (valor, moneda) => this.store.money(valor, moneda),
        (valor, costo) => this.rendimientoDe(valor, costo),
      ),
      type: this.instrumento(i.type),
    })),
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
    return anillo(
      this.temaGrafica.palette(),
      [...porTipo.entries()].map(([nombre, valor]) => ({ nombre, valor })),
      this.dineroDeGrafica,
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
      this.dineroDeGrafica,
      this.compacto,
    );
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
  readonly patrimonioNeto = computed(() => this.store.available() + this.investmentValue() - this.store.debt());
  readonly inversiones = computed(() => this.store.data().investments);
  readonly inversionElegidaId = signal<string | null>(null);
  readonly inversionElegida = computed(
    () => this.inversiones().find((i) => i.id === this.inversionElegidaId()) ?? null,
  );
  readonly distribucionPorTipo = computed(() => {
    const porTipo = new Map<string, number>();
    for (const inversion of this.inversiones().filter((i) => i.currency === this.store.baseCurrency()))
      porTipo.set(
        this.instrumento(inversion.type, true),
        (porTipo.get(this.instrumento(inversion.type, true)) ?? 0) + inversion.value,
      );
    const total = [...porTipo.values()].reduce((suma, valor) => suma + valor, 0);
    return [...porTipo.entries()]
      .map(([tipo, valor]) => ({ tipo, valor, porcentaje: total > 0 ? (valor / total) * 100 : 0 }))
      .sort((a, b) => b.valor - a.valor);
  });
  readonly topPosiciones = computed(() => {
    const total = this.inversiones().reduce(
      (suma, i) => suma + (i.currency === this.store.baseCurrency() ? i.value : 0),
      0,
    );
    return [...this.inversiones()]
      .sort((a, b) => b.value - a.value)
      .slice(0, 5)
      .map((i) => ({
        id: i.id,
        nombre: i.name,
        tipo: this.instrumento(i.type),
        valor: this.dinero(i.value, i.currency),
        rendimiento: this.rendimientoDe(i.value, i.cost),
        sube: i.value >= i.cost,
        peso: i.currency === this.store.baseCurrency() && total > 0 ? (i.value / total) * 100 : 0,
      }));
  });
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
  readonly patrimonioLiquido = computed(() => this.store.available() - this.store.debt());
  readonly orientacion = this.pantalla.orientacion;
  readonly horizontal = computed(() => this.orientacion() === 'horizontal');
  readonly panelAbierto = signal(false);
  private readonly mantenerVigente = effect(() => {
    const primera = this.inversiones()[0];
    if (this.pantalla.dispositivo() === 'tableta' && this.horizontal() && !this.inversionElegidaId() && primera)
      this.elegir(primera.id);
  });
  private readonly cabecera = ponerAccionDeCabecera(() => this.accionDeCabecera());
  elegir(inversionId: string): void {
    this.inversionElegidaId.set(inversionId);
  }
  elegirEnVertical(inversionId: string): void {
    this.elegir(inversionId);
    this.panelAbierto.set(true);
  }
  cerrarPanel(): void {
    this.panelAbierto.set(false);
    this.inversionElegidaId.set(null);
  }
  crearInversion(): void {
    this.store.form.set({ kind: 'investment' });
  }
  private accionDeCabecera(): AccionDeCabecera | null {
    if (!this.puedeCrear()) return null;
    const dispositivo = this.pantalla.dispositivo();
    if (dispositivo === 'movil')
      return {
        icono: 'plus',
        etiqueta: this.i18n.t('workspace.actions.newInvestment'),
        ejecutar: () => this.crearInversion(),
      };
    if (dispositivo !== 'tableta') return null;
    return {
      icono: 'more',
      etiqueta: this.i18n.t('workspace.actions.more'),
      ejecutar: () => undefined,
      tour: 'inversiones-nueva',
      opciones: [
        {
          icono: 'plus',
          etiqueta: this.i18n.t('workspace.actions.newInvestment'),
          ejecutar: () => this.crearInversion(),
        },
      ],
    };
  }
  editar(inversionId: string): void {
    this.store.inspect('investment', inversionId);
  }
}
