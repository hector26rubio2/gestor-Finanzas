import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { IconComponent } from '@ui/icon';
import { AdminStore } from '@pages/admin/admin.store';
import { AdminFachada } from '@pages/admin/admin-fachada';

@Component({
  selector: 'app-selector-de-organizacion',
  imports: [IconComponent],
  host: { class: 'block min-w-0', 'data-slot': 'selector-organizacion' },
  template: `
    <label class="grid gap-1.5 text-sm font-semibold">
      <span class="text-muted-foreground">{{ i18n.t('admin.tabs.organizations') }}</span>
      <span
        class="grid min-h-12 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border bg-card px-3"
      >
        <fin-icon name="organization" />
        <select
          class="min-h-11 w-full appearance-none bg-transparent font-semibold outline-none"
          [value]="fachada.organizacionActual()?.id ?? ''"
          (change)="fachada.organizacionId.set($any($event.target).value)"
        >
          @for (organizacion of store.organizations(); track organizacion.id) {
            <option [value]="organizacion.id">{{ organizacion.name }}</option>
          }
        </select>
        <fin-icon name="chevronDown" />
      </span>
    </label>
  `,
})
export class SelectorDeOrganizacionComponent {
  protected readonly store = inject(AdminStore);
  protected readonly fachada = inject(AdminFachada);
  protected readonly i18n = inject(I18nService);
}
