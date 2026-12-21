import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { MovementsFachada } from '../movements.fachada';

@Component({
  selector: 'app-agrupar-movimientos',
  imports: [HlmButton],
  host: { class: 'inline-flex shrink-0' },
  template: `
    <button
      hlmBtn
      variant="outline"
      size="sm"
      type="button"
      data-slot="agrupar-movimientos-por-dia"
      class="h-10 shrink-0 px-3 aria-pressed:border-primary aria-pressed:bg-accent pointer-coarse:min-h-11"
      [attr.aria-pressed]="f.agruparPorDia()"
      (click)="f.alternarAgruparPorDia()"
    >
      {{ f.i18n.t('movements.groups.byDay') }}
    </button>
  `,
})
export class AgruparMovimientosComponent {
  protected readonly f = inject(MovementsFachada);
}
