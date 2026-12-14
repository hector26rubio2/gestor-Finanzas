import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { ReportsFachada } from '../../reports.fachada';

@Component({
  selector: 'fin-rango-de-reportes',
  template: `
    <div
      role="group"
      data-tour="reportes-periodo"
      class="no-scrollbar flex min-w-0 gap-1.5 max-[599.98px]:overflow-x-auto"
      [attr.aria-label]="i18n.t('reports.periodSelectAriaLabel')"
    >
      @for (opcion of f.reportPeriodOptions(); track opcion.value) {
        <button
          type="button"
          class="min-h-11 min-w-0 flex-1 rounded-full max-[599.98px]:flex-none max-[599.98px]:px-4 border px-2 text-sm font-semibold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          [class]="
            f.reportPeriod() === opcion.value
              ? 'border-primary bg-primary text-primary-foreground max-[599.98px]:bg-accent max-[599.98px]:text-primary'
              : 'border-border bg-card text-foreground'
          "
          [attr.aria-pressed]="f.reportPeriod() === opcion.value"
          (click)="f.reportPeriod.set(opcion.value)"
        >
          {{ i18n.t('reports.period.' + opcion.value) }}
        </button>
      }
    </div>
  `,
  host: { class: 'block min-w-0', 'data-slot': 'rango' },
})
export class RangoDeReportesComponent {
  protected readonly f = inject(ReportsFachada);
  protected readonly i18n = inject(I18nService);
}
