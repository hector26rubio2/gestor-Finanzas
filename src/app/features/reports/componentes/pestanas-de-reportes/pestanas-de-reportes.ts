import { Component, inject, input } from '@angular/core';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';
import { I18nService } from '@core/i18n';
import { IconComponent } from '@ui/icon';
import { ReportsFachada } from '../../reports.fachada';

@Component({
  selector: 'fin-pestanas-de-reportes',
  imports: [HlmTabsImports, IconComponent],
  template: `
    <hlm-tabs [tab]="f.seccion()" (tabActivated)="f.elegirSeccion($event)">
      <hlm-tabs-list
        data-tour="reportes-pestanas"
        class="no-scrollbar h-auto w-full justify-start overflow-x-auto"
        [class.min-h-12]="!compacto()"
        [class.min-h-9]="compacto()"
        [attr.aria-label]="i18n.t('reports.sections.ariaLabel')"
      >
        <button
          hlmTabsTrigger="summary"
          [attr.aria-label]="i18n.t('reports.sections.summary')"
          class="flex-none transition-colors max-[599.98px]:min-w-11 max-[599.98px]:flex-1 max-[599.98px]:px-1.5 max-[599.98px]:text-xs max-[599.98px]:whitespace-normal"
          [class.px-2.5]="compacto()"
          [class.gap-1.5]="compacto()"
          [class.px-3.5]="!compacto()"
          [class.gap-2]="!compacto()"
          [class.min-h-11]="!compacto()"
          [class.min-h-8]="compacto()"
        >
          <fin-icon class="max-[599.98px]:hidden" name="reports" /> {{ i18n.t('reports.sections.summary') }}
        </button>
        <button
          data-tour="reportes-explorador"
          hlmTabsTrigger="explorer"
          [attr.aria-label]="i18n.t('reports.sections.explorer')"
          class="flex-none transition-colors max-[599.98px]:min-w-11 max-[599.98px]:flex-1 max-[599.98px]:px-1.5 max-[599.98px]:text-xs max-[599.98px]:whitespace-normal"
          [class.px-2.5]="compacto()"
          [class.gap-1.5]="compacto()"
          [class.px-3.5]="!compacto()"
          [class.gap-2]="!compacto()"
          [class.min-h-11]="!compacto()"
          [class.min-h-8]="compacto()"
        >
          <fin-icon class="max-[599.98px]:hidden" name="portfolio" /> {{ i18n.t('reports.sections.explorer') }}
        </button>

        @if (f.puedeCrearInforme()) {
          <button
            data-tour="reportes-crear-informe"
            hlmTabsTrigger="builder"
            [attr.aria-label]="i18n.t('reports.sections.builder')"
            class="flex-none transition-colors max-[599.98px]:min-w-11 max-[599.98px]:flex-1 max-[599.98px]:px-1.5 max-[599.98px]:text-xs max-[599.98px]:whitespace-normal"
            [class.px-2.5]="compacto()"
            [class.gap-1.5]="compacto()"
            [class.px-3.5]="!compacto()"
            [class.gap-2]="!compacto()"
            [class.min-h-11]="!compacto()"
            [class.min-h-8]="compacto()"
          >
            <fin-icon class="max-[599.98px]:hidden" name="plus" /> {{ i18n.t('reports.sections.builder') }}
          </button>
        }
      </hlm-tabs-list>
      <div hlmTabsContent="summary" class="hidden"></div>
      <div hlmTabsContent="explorer" class="hidden"></div>
      @if (f.puedeCrearInforme()) {
        <div hlmTabsContent="builder" class="hidden"></div>
      }
    </hlm-tabs>
  `,
  host: { class: 'block min-w-0', 'data-slot': 'pestanas' },
})
export class PestanasDeReportesComponent {
  readonly compacto = input(false);
  protected readonly f = inject(ReportsFachada);
  protected readonly i18n = inject(I18nService);
}
