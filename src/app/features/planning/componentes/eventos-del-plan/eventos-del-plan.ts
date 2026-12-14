import { Component, inject } from '@angular/core';
import { computed } from '@angular/core';
import type { UiOption } from '@ui/select';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { FieldComponent } from '@ui/field';
import { UiSelectComponent } from '@ui/select';
import { PlanningFachada } from '../../planning.fachada';
import { MontoInputDirective } from '@ui/monto-input';
import { NumericInputDirective } from '@ui/numeric-input';

@Component({
  selector: 'fin-eventos-del-plan',
  imports: [
    NumericInputDirective,
    MontoInputDirective,
    FormsModule,
    HlmButton,
    HlmInput,
    FieldComponent,
    UiSelectComponent,
  ],
  templateUrl: './eventos-del-plan.html',
  host: { style: 'display: contents' },
})
export class EventosDelPlanComponent {
  protected readonly f = inject(PlanningFachada);
  protected readonly i18n = this.f.i18n;
  readonly opcionesDeDeuda = computed<UiOption[]>(() =>
    this.f.deudasDelEscenario().map((d) => ({ value: d.id, label: d.nombre })),
  );
}
