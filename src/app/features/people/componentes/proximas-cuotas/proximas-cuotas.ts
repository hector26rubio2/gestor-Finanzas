import { Component, inject } from '@angular/core';
import { PeopleFachada } from '../../people.fachada';

@Component({
  selector: 'fin-proximas-cuotas',
  host: { class: 'block min-w-0 rounded-card bg-card p-4 shadow-card', 'data-slot': 'proximas-cuotas' },
  template: `
    <h2 class="text-base font-bold">{{ fachada.i18n.t('people.upcoming.title') }}</h2>
    <ul class="mt-1 divide-y divide-border">
      @for (cuota of fachada.proximasCuotas(); track cuota.id) {
        <li>
          <button
            type="button"
            class="grid min-h-12 w-full grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-3 rounded-lg text-start text-sm hover:bg-accent/60 focus-visible:outline-2 focus-visible:outline-ring"
            (click)="fachada.elegir(cuota.personaId)"
          >
            <span class="text-muted-foreground tabular-nums">{{ cuota.fecha }}</span>
            <span class="min-w-0 wrap-anywhere">{{ cuota.nombre }}</span>
            <strong class="tabular-nums" [class]="cuota.meDebe ? 'text-success' : 'text-destructive'">{{
              cuota.importe
            }}</strong>
          </button>
        </li>
      } @empty {
        <li class="py-4 text-center text-sm text-muted-foreground">{{ fachada.i18n.t('people.upcoming.empty') }}</li>
      }
    </ul>
  `,
})
export class ProximasCuotasComponent {
  protected readonly fachada = inject(PeopleFachada);
}
