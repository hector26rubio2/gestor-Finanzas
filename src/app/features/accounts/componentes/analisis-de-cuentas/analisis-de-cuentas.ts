import { Component, computed, inject, signal } from '@angular/core';
import { GraficaDeSaldosComponent } from '@shared/graficas/grafica-de-saldos/grafica-de-saldos';
import { SegmentedComponent } from '@ui/segmented';
import { AccountsFachada } from '../../accounts.fachada';
import { GraficaDeFlujoComponent } from '../grafica-de-flujo/grafica-de-flujo';

@Component({
  selector: 'app-analisis-de-cuentas',
  imports: [GraficaDeFlujoComponent, GraficaDeSaldosComponent, SegmentedComponent],
  host: { class: 'grid min-w-0 content-start gap-3', 'data-slot': 'graficas', 'data-responsive-charts': '' },
  template: `
    <fin-segmented
      [compacto]="true"
      [ariaLabel]="i18n.t('accounts.carousel.charts')"
      [value]="grafica()"
      [options]="opciones()"
      (valueChange)="grafica.set($event)"
    />
    @if (grafica() === 'saldo') {
      <fin-grafica-de-saldos
        [titulo]="i18n.t('accounts.chart.balancesTitle')"
        [opcion]="fachada.balancesOption()"
        [conDatos]="fachada.cuentasConDatos()"
        [vacio]="i18n.t('accounts.chart.empty')"
        [alto]="240"
      />
    } @else {
      <fin-cuentas-grafica-flujo [alto]="240" />
    }
    @if (datos().length) {
      <dl
        class="grid gap-3 rounded-card bg-card p-4 shadow-card min-[600px]:grid-cols-2"
        data-slot="indicadores"
        [attr.aria-label]="i18n.t('accounts.indicators.label')"
      >
        @for (dato of datos(); track dato.etiqueta) {
          <div class="min-w-0">
            <dt class="text-xs text-muted-foreground">{{ dato.etiqueta }}</dt>
            <dd class="text-base font-bold wrap-anywhere">{{ dato.valor }}</dd>
            <dd class="text-xs text-muted-foreground">{{ dato.pista }}</dd>
          </div>
        }
      </dl>
    }
  `,
})
export class AnalisisDeCuentasComponent {
  protected readonly fachada = inject(AccountsFachada);
  protected readonly i18n = this.fachada.i18n;
  protected readonly grafica = signal('saldo');
  protected readonly opciones = computed(() => [
    { value: 'saldo', label: this.i18n.t('accounts.chart.balancesTitle') },
    { value: 'flujo', label: this.i18n.t('accounts.chart.flow.title') },
  ]);
  protected readonly datos = computed(() => {
    const usada = this.fachada.mostUsed();
    const cargada = this.fachada.mostOverextended();
    return [
      ...(usada
        ? [
            {
              etiqueta: this.i18n.t('accounts.kpi.mostUsed.label'),
              valor: usada.account.name,
              pista: this.i18n.t('accounts.kpi.mostUsed.hint', { count: usada.movements }),
            },
          ]
        : []),
      ...(cargada
        ? [
            {
              etiqueta: this.i18n.t('accounts.kpi.overextended.label'),
              valor: `${cargada.account.name} · ${cargada.percent} %`,
              pista: this.i18n.t(
                cargada.overHealthyPoints > 0 ? 'accounts.kpi.overextended.above' : 'accounts.kpi.overextended.below',
                { points: Math.abs(cargada.overHealthyPoints), healthy: this.fachada.healthyPercent },
              ),
            },
          ]
        : []),
    ];
  });
}
