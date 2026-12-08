import { Component, inject, input, output } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { I18nService } from '@core/i18n';
import { IconComponent } from '@ui/icon';

@Component({
  selector: 'app-admin-boton-filtros',
  imports: [HlmButton, IconComponent],
  host: { class: 'inline-flex min-[600px]:hidden' },
  template: `
    <button
      hlmBtn
      variant="outline"
      type="button"
      class="min-h-11 shrink-0 gap-1.5"
      data-slot="abrir-filtros"
      (click)="abrir.emit()"
    >
      <fin-icon name="filter" />{{ i18n.t('admin.filters.open') }}
      @if (activos() > 0) {
        <span
          data-slot="contador-filtros"
          class="grid min-w-5 place-items-center rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground"
          >{{ activos() }}</span
        >
      }
    </button>
  `,
})
export class AdminBotonFiltrosComponent {
  readonly i18n = inject(I18nService);
  readonly activos = input(0);
  readonly abrir = output<void>();
}
