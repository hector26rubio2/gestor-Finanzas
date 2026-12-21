import { Component, ElementRef, afterRenderEffect, computed, inject, signal, viewChild } from '@angular/core';
import { I18nService } from '@core/i18n';
import { SaldoNoConfirmadoComponent } from '@shared/saldo-no-confirmado';
import { GraficaDeSaldosComponent } from '@shared/graficas/grafica-de-saldos/grafica-de-saldos';
import { TarjetaDestacadaComponent } from '@ui/tarjeta-destacada';
import { SegmentedComponent } from '@ui/segmented';
import { AccountsFachada } from '../../../accounts.fachada';
import { CuentasDetalleComponent } from '../../../componentes/cuentas-detalle/cuentas-detalle';
import { SelectorDeCuentasComponent } from '../../../componentes/selector-de-cuentas/selector-de-cuentas';
import { GraficaDeFlujoComponent } from '../../../componentes/grafica-de-flujo/grafica-de-flujo';
import { IndicadoresDeCuentasComponent } from '../../../componentes/indicadores-de-cuentas/indicadores-de-cuentas';

@Component({
  selector: 'app-accounts-escritorio',
  imports: [
    SaldoNoConfirmadoComponent,
    TarjetaDestacadaComponent,
    CuentasDetalleComponent,
    SelectorDeCuentasComponent,
    GraficaDeFlujoComponent,
    GraficaDeSaldosComponent,
    IndicadoresDeCuentasComponent,
    SegmentedComponent,
  ],
  templateUrl: './accounts-escritorio.html',
  host: { class: 'block h-full min-h-0 min-w-0 flex-1', 'data-slot': 'cuentas-escritorio' },
})
export class AccountsEscritorioComponent {
  protected readonly fachada = inject(AccountsFachada);
  protected readonly i18n = inject(I18nService);
  protected readonly graficaActiva = signal('saldo');
  protected readonly opcionesGraficas = computed(() => [
    { value: 'saldo', label: this.i18n.t('accounts.chart.balancesTitle') },
    { value: 'flujo', label: this.i18n.t('accounts.chart.flow.label') },
  ]);
  private readonly zonaGraficas = viewChild<ElementRef<HTMLElement>>('zonaGraficas');
  private readonly altoDisponible = signal(0);
  protected readonly altoGrafica = computed(() =>
    Math.max(72, Math.min(280, this.altoDisponible() - (this.graficaActiva() === 'saldo' ? 68 : 104))),
  );
  protected readonly altoDetalle = computed(() => (this.altoDisponible() > 300 ? 172 : 104));

  constructor() {
    afterRenderEffect((limpiar) => {
      const zona = this.zonaGraficas()?.nativeElement;
      if (!zona) return;
      const medir = () => this.altoDisponible.set(zona.clientHeight);
      medir();
      if (typeof ResizeObserver === 'undefined') return;
      const observador = new ResizeObserver(medir);
      observador.observe(zona);
      limpiar(() => observador.disconnect());
    });
  }
}
