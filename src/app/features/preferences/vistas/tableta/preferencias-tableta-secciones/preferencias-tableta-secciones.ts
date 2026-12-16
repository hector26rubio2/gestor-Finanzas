import { Component, inject } from '@angular/core';
import { IconComponent } from '@ui/icon';
import { PreferencesFachada } from '../../../preferences.fachada';

@Component({
  selector: 'app-preferencias-tableta-secciones',
  imports: [IconComponent],
  host: { class: 'block min-w-0', 'data-slot': 'preferencias-tableta-secciones' },
  template: `
    <nav [attr.aria-label]="fachada.i18n.t('preferences.sections.ariaLabel')" data-tour="preferencias-secciones">
      <ul class="grid grid-cols-1 gap-1">
        @for (item of fachada.secciones(); track item.id) {
          <li>
            <button
              type="button"
              data-slot="seccion-de-preferencias"
              class="flex min-h-12 max-[767.98px]:justify-center w-full items-center gap-3 rounded-xl px-3 py-1.5 text-start text-base font-semibold transition-colors hover:bg-accent/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring data-[activa=true]:bg-accent data-[activa=true]:text-primary"
              [attr.data-activa]="fachada.seccion() === item.id"
              [attr.aria-current]="fachada.seccion() === item.id ? 'page' : null"
              (click)="fachada.seccion.set($any(item.id))"
            >
              <span
                class="grid size-9 flex-none place-items-center rounded-xl bg-accent text-primary"
                aria-hidden="true"
              >
                <fin-icon [name]="item.icon" />
              </span>
              <span class="min-w-0 flex-1 leading-tight [overflow-wrap:anywhere] max-[767.98px]:sr-only">{{
                fachada.i18n.t(item.label)
              }}</span>
            </button>
          </li>
        }
      </ul>
    </nav>
  `,
})
export class PreferenciasTabletaSeccionesComponent {
  protected readonly fachada = inject(PreferencesFachada);
}
