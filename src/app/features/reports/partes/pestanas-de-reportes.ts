import { Component, inject } from '@angular/core';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';
import { I18nService } from '@core/i18n';
import { IconComponent } from '@ui/icon';
import { ReportsFachada } from '../reports-fachada';

@Component({
  selector: 'fin-pestanas-de-reportes',
  imports: [HlmTabsImports, IconComponent],
  template: `
    <hlm-tabs [tab]="f.seccion()" (tabActivated)="f.seccion.set($any($event))">
      <hlm-tabs-list
        data-tour="reportes-pestanas"
        variant="line"
        class="no-scrollbar w-full justify-start overflow-x-auto"
        [attr.aria-label]="i18n.t('reports.sections.ariaLabel')"
      >
        <button hlmTabsTrigger="summary" class="min-h-11 flex-none gap-2 px-3.5">
          <fin-icon name="reports" /> {{ i18n.t('reports.sections.summary') }}
        </button>
        <button data-tour="reportes-explorador" hlmTabsTrigger="explorer" class="min-h-11 flex-none gap-2 px-3.5">
          <fin-icon name="portfolio" /> {{ i18n.t('reports.sections.explorer') }}
        </button>
      </hlm-tabs-list>
      <div hlmTabsContent="summary" class="hidden"></div>
      <div hlmTabsContent="explorer" class="hidden"></div>
    </hlm-tabs>
  `,
  host: { class: 'block min-w-0', 'data-slot': 'pestanas' },
})
export class PestanasDeReportesComponent {
  protected readonly f = inject(ReportsFachada);
  protected readonly i18n = inject(I18nService);
}
