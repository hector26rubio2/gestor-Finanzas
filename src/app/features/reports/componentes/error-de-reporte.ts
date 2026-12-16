import { Component, inject, output } from '@angular/core';
import { I18nService } from '@core/i18n';

@Component({
  selector: 'fin-error-de-reporte',
  template: `
    <section
      role="alert"
      data-slot="error-de-reporte"
      class="grid justify-items-start gap-3 rounded-lg border border-border bg-card p-4"
    >
      <p>{{ i18n.t('reports.loadError') }}</p>
      <button
        type="button"
        class="min-h-11 rounded-lg bg-primary px-4 text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2"
        (click)="reintentar.emit()"
      >
        {{ i18n.t('table.error.retry') }}
      </button>
    </section>
  `,
})
export class ErrorDeReporteComponent {
  protected readonly i18n = inject(I18nService);
  readonly reintentar = output<void>();
}
