import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { EmptyStateComponent } from '@ui/empty-state/empty-state';

@Component({
  selector: 'fin-sin-acceso',
  imports: [EmptyStateComponent],
  host: {
    class:
      'block rounded-lg border border-border bg-card max-[599.98px]:rounded-2xl max-[599.98px]:border-0 max-[599.98px]:shadow-card min-[600px]:max-[1279.98px]:mx-auto min-[600px]:max-[1279.98px]:mt-12 min-[600px]:max-[1279.98px]:max-w-[34rem] min-[600px]:max-[1279.98px]:rounded-card min-[600px]:max-[1279.98px]:border-0 min-[600px]:max-[1279.98px]:p-6 min-[600px]:max-[1279.98px]:shadow-card',
    role: 'status',
  },
  template: `<fin-empty icon="shield" [title]="i18n.t('sinAcceso.title')" [detail]="i18n.t('sinAcceso.detail')" />`,
})
export class SinAccesoComponent {
  readonly i18n = inject(I18nService);
}
