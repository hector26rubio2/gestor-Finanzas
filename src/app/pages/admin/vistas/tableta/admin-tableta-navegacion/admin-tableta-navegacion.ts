import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { IconComponent } from '@ui/icon';
import { AdminFachada } from '../../../admin.fachada';

@Component({
  selector: 'app-admin-tableta-navegacion',
  imports: [HlmTooltip, IconComponent],
  host: { class: 'block min-w-0', 'data-slot': 'admin-tableta-navegacion' },
  template: `
    <nav [attr.aria-label]="i18n.t('admin.title')" data-slot="riel-de-secciones">
      <ul class="grid gap-1">
        @for (seccion of fachada.secciones(); track seccion.id) {
          <li>
            <button
              type="button"
              class="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 py-1.5 text-start text-base font-semibold transition-colors hover:bg-accent/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring max-[1179.98px]:justify-center max-[1179.98px]:px-0 data-[activa=true]:bg-accent data-[activa=true]:text-primary"
              [attr.data-activa]="fachada.tab() === seccion.id"
              [attr.aria-current]="fachada.tab() === seccion.id ? 'page' : null"
              [attr.data-seccion]="seccion.id"
              [hlmTooltip]="i18n.t(seccion.labelKey)"
              (click)="fachada.tab.set(seccion.id)"
            >
              <fin-icon [name]="seccion.icon" class="flex-none" />
              <span class="min-w-0 flex-1 leading-tight break-words max-[1179.98px]:sr-only">{{
                i18n.t(seccion.labelKey)
              }}</span>
            </button>
          </li>
        }
      </ul>
    </nav>
  `,
})
export class AdminTabletaNavegacionComponent {
  protected readonly fachada = inject(AdminFachada);
  protected readonly i18n = inject(I18nService);
}
