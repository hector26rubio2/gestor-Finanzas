import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { I18nService } from '@core/i18n';
import { IconComponent } from '@ui/icon';
import { ReportsFachada } from '../../../reports.fachada';

@Component({
  selector: 'app-reportes-tableta-filtros',
  imports: [HlmButton, IconComponent],
  host: { class: 'grid min-w-0 content-start gap-4', 'data-slot': 'reportes-tableta-filtros' },
  template: `
    <section class="grid gap-1" data-tour="reportes-periodo">
      <h3 class="px-3 pb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {{ i18n.t('reports.explorer.period') }}
      </h3>
      <div role="radiogroup" class="grid gap-0.5" [attr.aria-label]="i18n.t('reports.periodSelectAriaLabel')">
        @for (opcion of f.reportPeriodOptions(); track opcion.value) {
          <button
            type="button"
            role="radio"
            data-slot="opcion-de-periodo"
            class="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-start text-base transition-colors hover:bg-accent/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            [class.bg-accent]="f.reportPeriod() === opcion.value"
            [class.font-semibold]="f.reportPeriod() === opcion.value"
            [attr.aria-checked]="f.reportPeriod() === opcion.value"
            (click)="f.reportPeriod.set(opcion.value)"
          >
            <span class="min-w-0 flex-1 truncate">{{ i18n.t('reports.period.' + opcion.value) }}</span>
            @if (f.reportPeriod() === opcion.value) {
              <fin-icon name="check" class="shrink-0 text-primary" />
            }
          </button>
        }
      </div>
    </section>
    <p class="px-3 text-sm text-muted-foreground">{{ i18n.t('reports.traceabilityNote') }}</p>
    @if (f.can(f.P.reportes.exportar)) {
      <button
        hlmBtn
        variant="outline"
        type="button"
        class="min-h-11 justify-start border-primary text-primary"
        data-slot="exportar"
        data-tour="reportes-exportar"
        [disabled]="f.exportacionBloqueada()"
        (click)="f.exportReport()"
      >
        <fin-icon name="download" /> {{ i18n.t('reports.exportButton') }}
      </button>
    }
  `,
})
export class ReportesTabletaFiltrosComponent {
  protected readonly f = inject(ReportsFachada);
  protected readonly i18n = inject(I18nService);
}
