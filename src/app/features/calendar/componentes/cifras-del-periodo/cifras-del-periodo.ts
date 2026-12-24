import { Component, computed, inject } from '@angular/core';
import { CalendarFachada } from '../../calendar.fachada';

@Component({
  selector: 'app-cifras-del-periodo',
  host: { class: 'block min-w-0 rounded-card bg-card px-4 py-3 shadow-card', 'data-slot': 'cifras-del-periodo' },
  template: `
    <dl class="grid grid-cols-3 gap-4">
      @for (cifra of cifras(); track cifra.etiqueta) {
        <div class="@container min-w-0">
          <dt class="text-xs text-muted-foreground">{{ cifra.etiqueta }}</dt>
          <dd
            class="text-[clamp(0.75rem,11cqi,1.125rem)] leading-snug font-bold whitespace-nowrap tabular-nums"
            [class]="cifra.clase"
          >
            {{ cifra.valor }}
          </dd>
        </div>
      }
    </dl>
  `,
})
export class CifrasDelPeriodoComponent {
  private readonly fachada = inject(CalendarFachada);
  protected readonly cifras = computed(() => {
    const { ingresos, gastos, neto } = this.fachada.resumenDelPeriodo();
    return [
      { etiqueta: this.fachada.i18n.t('movements.kpi.summary.income'), ...this.fachada.importeConSigno(ingresos) },
      { etiqueta: this.fachada.i18n.t('movements.kpi.summary.expense'), ...this.fachada.importeConSigno(-gastos) },
      { etiqueta: this.fachada.i18n.t('movements.kpi.summary.net'), ...this.fachada.importeConSigno(neto) },
    ];
  });
}
