import { Component, inject, input } from '@angular/core';
import { BarraDeAvanceComponent } from '@ui/barra-de-avance';
import { IconComponent } from '@ui/icon';
import { PlanningFachada } from '../../planning.fachada';

@Component({
  selector: 'fin-metas-del-plan',
  imports: [BarraDeAvanceComponent, IconComponent],
  templateUrl: './metas-del-plan.html',
  host: { class: 'block min-w-0', 'data-slot': 'metas' },
})
export class MetasDelPlanComponent {
  protected readonly f = inject(PlanningFachada);
  protected readonly i18n = this.f.i18n;
  readonly variante = input<'tarjetas' | 'movil'>('tarjetas');
}
