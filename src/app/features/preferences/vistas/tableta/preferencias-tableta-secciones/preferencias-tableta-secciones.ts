import { Component, inject, input } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { IconComponent } from '@ui/icon';
import { RielDeslizableComponent } from '@ui/riel-deslizable/riel-deslizable';
import { PreferencesFachada } from '../../../preferences.fachada';

@Component({
  selector: 'app-preferencias-tableta-secciones',
  imports: [HlmButton, HlmTooltip, IconComponent, RielDeslizableComponent],
  host: { class: 'block min-w-0', 'data-slot': 'preferencias-tableta-secciones' },
  template: `
    <nav [attr.aria-label]="etiqueta()" data-tour="preferencias-secciones">
      <fin-riel-deslizable
        [etiqueta]="etiqueta()"
        class="[&_[data-slot^=riel-continuidad]]:w-0.5! [&_[data-slot^=riel-continuidad]]:bg-border!"
      >
        <ul class="flex gap-1 px-1">
          @for (item of fachada.secciones(); track item.id) {
            <li class="shrink-0 flex-auto">
              <button
                hlmBtn
                type="button"
                data-slot="seccion-de-preferencias"
                [variant]="seleccionada() === item.id ? 'secondary' : 'ghost'"
                [hlmTooltip]="fachada.i18n.t(item.label)"
                class="min-h-11 w-full gap-2 rounded-lg py-1 text-start text-sm font-semibold justify-center px-2 whitespace-nowrap"
                [attr.data-activa]="seleccionada() === item.id"
                [attr.aria-current]="seleccionada() === item.id ? 'page' : null"
                (focus)="revelar($event)"
                (click)="fachada.seccion.set($any(item.id))"
              >
                <span
                  class="grid size-8 flex-none place-items-center rounded-lg bg-accent text-primary"
                  aria-hidden="true"
                >
                  <fin-icon [name]="item.icon" />
                </span>
                <span class="min-w-0 flex-1 leading-tight [overflow-wrap:anywhere]">{{
                  fachada.i18n.t(item.label)
                }}</span>
              </button>
            </li>
          }
        </ul>
      </fin-riel-deslizable>
    </nav>
  `,
})
export class PreferenciasTabletaSeccionesComponent {
  readonly seleccionada = input.required<string>();
  protected readonly fachada = inject(PreferencesFachada);
  protected etiqueta(): string {
    return this.fachada.i18n.t('preferences.sections.ariaLabel');
  }

  protected revelar(evento: FocusEvent): void {
    if (!(evento.target instanceof HTMLElement)) return;
    const boton = evento.target;
    const pista = boton.closest<HTMLElement>('[data-slot=pista-riel-tableta]');
    if (!pista) return;
    const visible = pista.getBoundingClientRect();
    const limite = boton.getBoundingClientRect();
    if (limite.left < visible.left + 4) pista.scrollLeft += limite.left - visible.left - 4;
    if (limite.right > visible.right - 4) pista.scrollLeft += limite.right - visible.right + 4;
  }
}
