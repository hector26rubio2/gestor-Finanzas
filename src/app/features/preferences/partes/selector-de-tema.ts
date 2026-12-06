import { Component, inject } from '@angular/core';
import { IconComponent } from '@ui/icon';
import { PreferencesFachada } from '../preferences-fachada';

@Component({
  selector: 'app-selector-de-tema',
  imports: [IconComponent],
  host: { class: 'block min-w-0', 'data-slot': 'selector-de-tema' },
  template: `
    <div class="grid grid-cols-3 gap-2" role="group" [attr.aria-label]="fachada.i18n.t('preferences.quick.theme')">
      @for (opcion of opciones; track opcion.id) {
        <button
          type="button"
          class="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border px-2 text-xs font-semibold hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50 aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-primary"
          [attr.aria-pressed]="fachada.store.preferences().theme === opcion.id"
          [disabled]="!fachada.can(fachada.P.preferencias.editar)"
          (click)="fachada.setTheme(opcion.id)"
        >
          <fin-icon [name]="opcion.icono" />{{ fachada.i18n.t(opcion.clave) }}
        </button>
      }
    </div>
  `,
})
export class SelectorDeTemaComponent {
  protected readonly fachada = inject(PreferencesFachada);
  protected readonly opciones = [
    { id: 'light', icono: 'palette', clave: 'preferences.quick.light' },
    { id: 'dark', icono: 'eye', clave: 'preferences.quick.dark' },
    { id: 'system', icono: 'dashboard', clave: 'preferences.quick.system' },
  ] as const;
}
