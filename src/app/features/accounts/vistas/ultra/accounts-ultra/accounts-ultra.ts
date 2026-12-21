import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { PanelDerechoComponent, PanelSeccionComponent } from '@ui/panel-derecho';
import { AccountsFachada } from '../../../accounts.fachada';
import { IndicadoresDeCuentasComponent } from '../../../componentes/indicadores-de-cuentas/indicadores-de-cuentas';
import { SaldoNoConfirmadoComponent } from '@shared/saldo-no-confirmado';
import { GraficaDeSaldosComponent } from '@shared/graficas/grafica-de-saldos/grafica-de-saldos';
import { TarjetaDestacadaComponent } from '@ui/tarjeta-destacada';
import { CuentasDetalleComponent } from '../../../componentes/cuentas-detalle/cuentas-detalle';
import { SelectorDeCuentasComponent } from '../../../componentes/selector-de-cuentas/selector-de-cuentas';
import { GraficaDeFlujoComponent } from '../../../componentes/grafica-de-flujo/grafica-de-flujo';

@Component({
  selector: 'app-accounts-ultra',
  imports: [
    PanelDerechoComponent,
    PanelSeccionComponent,
    IndicadoresDeCuentasComponent,
    SaldoNoConfirmadoComponent,
    GraficaDeSaldosComponent,
    TarjetaDestacadaComponent,
    CuentasDetalleComponent,
    SelectorDeCuentasComponent,
    GraficaDeFlujoComponent,
  ],
  template: `
    <div class="flex h-full min-h-0 min-w-0 flex-1 flex-col gap-4" data-slot="cuentas-area-principal">
      <fin-saldo-no-confirmado class="shrink-0" />
      <div
        class="grid min-h-0 min-w-0 flex-1 grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4"
        data-slot="cuentas-y-tarjetas"
      >
        <section
          class="grid min-h-0 min-w-0 content-start gap-4 overflow-y-auto"
          data-slot="resumen-de-cuentas"
          data-responsive-charts
        >
          <fin-tarjeta-destacada
            class="flex min-h-0 flex-col justify-center"
            data-slot="saldo-total"
            [etiqueta]="i18n.t('accounts.total.label')"
            [cifra]="fachada.totalDisponible()"
          >
            <p class="mt-2 text-sm text-white/80">
              {{ i18n.t('accounts.total.debt', { amount: fachada.deudaTotal() }) }}
            </p>
          </fin-tarjeta-destacada>
          <div class="grid min-w-0 gap-4" data-slot="graficas">
            <fin-grafica-de-saldos
              [titulo]="i18n.t('accounts.chart.balancesTitle')"
              [opcion]="fachada.balancesOption()"
              [conDatos]="fachada.cuentasConDatos()"
              [vacio]="i18n.t('accounts.chart.empty')"
              [alto]="184"
            />
            <fin-cuentas-grafica-flujo [alto]="184" />
          </div>
        </section>

        <div class="flex min-h-0 min-w-0 flex-col gap-4" data-slot="columna-detalle">
          <fin-selector-de-cuentas />
          @if (fachada.elementosDelCarrusel().length) {
            <div class="relative min-h-0 min-w-0 overflow-y-auto">
              <section
                role="region"
                class="min-w-0 rounded-card bg-card p-6 shadow-card"
                data-slot="zona-detalle"
                [attr.aria-label]="fachada.cuentaSeleccionada()?.name ?? i18n.t('accounts.tablet.detail.label')"
              >
                <app-cuentas-detalle [soloActividad]="true" />
              </section>
            </div>
          }
        </div>
      </div>
    </div>
    <fin-panel-derecho [etiqueta]="i18n.t('accounts.panel.label')">
      <fin-panel-seccion [titulo]="i18n.t('accounts.panel.label')" icono="accounts">
        <div
          data-tour="cuentas-kpis"
          data-slot="indicadores"
          class="grid gap-3 [&_.truncate]:line-clamp-2 [&_.truncate]:break-words [&_.truncate]:whitespace-normal"
        >
          <fin-cuentas-indicadores />
        </div>
      </fin-panel-seccion>
    </fin-panel-derecho>
  `,
  host: { class: 'flex min-h-0 min-w-0 flex-1 items-stretch gap-4', 'data-slot': 'cuentas-ultra' },
})
export class AccountsUltraComponent {
  protected readonly fachada = inject(AccountsFachada);
  protected readonly i18n = inject(I18nService);
}
