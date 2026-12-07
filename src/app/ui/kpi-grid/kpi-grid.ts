import { Component, Injectable, effect, inject, input, signal } from '@angular/core';
import { I18nService } from '@core/i18n';

@Injectable()
export class KpiGridContext {
  readonly compact = signal(false);
}

@Component({
  selector: 'fin-kpi-grid',
  providers: [KpiGridContext],
  host: {
    role: 'group',
    class:
      'flex flex-wrap gap-3 *:min-w-0 *:flex-[1_1_220px] compacto:!grid compacto:grid-cols-2 compacto:gap-2 compacto:*:!min-w-0 compacto:*:!flex-none compacto:*:last:odd:col-span-full',
    '[attr.aria-label]': 'i18n.t("kpi.grid.label")',
  },
  template: `<ng-content />`,
})
export class KpiGridComponent {
  readonly compact = input(true);
  protected readonly i18n = inject(I18nService);
  private readonly context = inject(KpiGridContext);

  constructor() {
    effect(() => this.context.compact.set(this.compact()));
  }
}
