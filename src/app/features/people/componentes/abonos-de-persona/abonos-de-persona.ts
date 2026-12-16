import { Component, inject } from '@angular/core';
import { EmptyStateComponent } from '@ui/empty-state';
import { PeopleFachada } from '../../people.fachada';

@Component({
  selector: 'fin-persona-abonos',
  imports: [EmptyStateComponent],
  host: {
    class: 'flex min-w-0 flex-col gap-2 overflow-y-auto rounded-card border border-border bg-card p-3.5 shadow-card',
    'data-slot': 'abonos-de-persona',
  },
  template: `
    <h3 class="text-sm font-bold">{{ fachada.i18n.t('people.debts.history') }}</h3>
    @if (fachada.abonosDeLaElegida().length) {
      <ul class="grid gap-2">
        @for (abono of fachada.abonosDeLaElegida(); track abono.clave) {
          <li class="grid min-w-0 text-xs text-muted-foreground">
            <strong class="[overflow-wrap:anywhere] text-sm text-foreground">{{ abono.concepto }}</strong>
            <span class="tabular-nums">{{ abono.texto }}</span>
          </li>
        }
      </ul>
    } @else {
      <fin-empty class="m-auto" icon="people" [title]="fachada.i18n.t('people.abonos.empty')" [detail]="''" />
    }
  `,
})
export class PersonaAbonosComponent {
  protected readonly fachada = inject(PeopleFachada);
}
