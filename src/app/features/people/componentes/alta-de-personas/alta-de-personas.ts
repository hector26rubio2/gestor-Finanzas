import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { IconComponent } from '@ui/icon';
import { PeopleFachada } from '../../people.fachada';

@Component({
  selector: 'fin-alta-de-personas',
  imports: [HlmButton, IconComponent],
  host: { class: 'flex flex-wrap gap-2 empty:hidden' },
  template: `
    @if (f.puedeCrear()) {
      <button
        hlmBtn
        variant="secondary"
        type="button"
        class="min-h-11 rounded-xl px-3.5 font-semibold"
        (click)="f.crearPersona('institution')"
      >
        <fin-icon name="bank" />{{ f.i18n.t('workspace.actions.newInstitution') }}
      </button>
      <button
        hlmBtn
        type="button"
        class="min-h-11 rounded-xl px-3.5 font-semibold"
        data-tour="personas-nueva"
        (click)="f.crearPersona()"
      >
        <fin-icon name="plus" />{{ f.i18n.t('people.new') }}
      </button>
    }
  `,
})
export class AltaDePersonasComponent {
  protected readonly f = inject(PeopleFachada);
}
