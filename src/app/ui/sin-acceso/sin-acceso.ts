import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { EmptyStateComponent } from '@ui/empty-state/empty-state';

@Component({
  selector: 'fin-sin-acceso',
  imports: [EmptyStateComponent],
  host: {
    class:
      'block rounded-lg border border-border bg-card max-[599.98px]:rounded-2xl max-[599.98px]:border-0 max-[599.98px]:shadow-card tableta:mx-auto tableta:mt-12 tableta:max-w-[34rem] tableta:rounded-card tableta:border-0 tableta:p-6 tableta:shadow-card',
    role: 'status',
  },
  template: `<fin-empty icon="shield" [title]="i18n.t('sinAcceso.title')" [detail]="i18n.t('sinAcceso.detail')" />`,
})
export class SinAccesoComponent {
  readonly i18n = inject(I18nService);
}
