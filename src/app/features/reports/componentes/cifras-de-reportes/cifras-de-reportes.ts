import { Component, computed, inject } from '@angular/core';
import { fechaCorta } from '@shared/utils';
import { IconComponent, type IconName } from '@ui/icon';
import { ReportsFachada } from '../../reports.fachada';

interface Cifra {
  readonly etiqueta: string;
  readonly icono: IconName;
  readonly valor: string;
  readonly pista: string;
  readonly tono: string;
  readonly fondo: string;
}

@Component({
  selector: 'fin-cifras-de-reportes',
  imports: [IconComponent],
  host: { class: 'block min-w-0', 'data-slot': 'indicadores' },
  template: `
    <dl
      class="grid grid-cols-2 gap-3.5 min-[1000px]:grid-cols-4"
      data-tour="reportes-kpis"
      data-slot="reportes-kpis-compactos"
    >
      @for (cifra of cifras(); track cifra.etiqueta) {
        <div class="@container min-w-0 rounded-card px-4 py-3.5 shadow-card" [class]="cifra.fondo">
          <dt class="flex items-center gap-2 text-sm font-medium" [class]="cifra.tono || 'text-muted-foreground'">
            <fin-icon [name]="cifra.icono" class="[--icon-size:18px]" />{{ cifra.etiqueta }}
          </dt>
          <dd
            class="text-[clamp(1rem,11cqi,1.5rem)] leading-snug font-bold tabular-nums wrap-anywhere"
            [class]="cifra.tono"
          >
            {{ cifra.valor }}
          </dd>
          <dd class="text-xs text-muted-foreground wrap-anywhere">{{ cifra.pista }}</dd>
        </div>
      }
    </dl>
  `,
})
export class CifrasDeReportesComponent {
  private readonly f = inject(ReportsFachada);
  protected readonly cifras = computed<readonly Cifra[]>(() => {
    const t = (clave: string) => this.f.i18n.t(clave);
    const neto = this.f.reportNet();
    const rango = this.f.rangoDelReporte();
    return [
      {
        etiqueta: t('reports.kpi.net.label'),
        icono: 'movements',
        valor: this.f.conSigno(neto),
        pista: `${t('reports.kpi.savingsRate.label')}: ${this.f.reportSavingsRate()}`,
        tono: neto < 0 ? 'text-destructive' : 'text-success',
        fondo: neto < 0 ? 'bg-danger-soft' : 'bg-success-soft',
      },
      {
        etiqueta: t('reports.legend.income'),
        icono: 'trendUp',
        valor: this.f.conSigno(this.f.reportIncome()),
        pista: `${fechaCorta(rango.start, this.f.locale())} – ${fechaCorta(rango.end, this.f.locale())}`,
        tono: 'text-success',
        fondo: 'bg-card',
      },
      {
        etiqueta: t('reports.legend.expense'),
        icono: 'trendDown',
        valor: this.f.conSigno(-this.f.reportExpenses()),
        pista: `${t('reports.kpi.averageExpense.label')}: ${this.f.gastoPromedioVisible()}`,
        tono: 'text-destructive',
        fondo: 'bg-card',
      },
      {
        etiqueta: t('reports.kpi.topCategory.label'),
        icono: 'tag',
        valor: this.f.topCategory().name,
        pista: this.f.dinero(this.f.topCategory().value),
        tono: '',
        fondo: 'bg-card',
      },
    ];
  });
}
