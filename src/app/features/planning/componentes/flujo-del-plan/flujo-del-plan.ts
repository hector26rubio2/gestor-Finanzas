import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { Component, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCheckbox } from '@spartan-ng/helm/checkbox';
import { HlmInput } from '@spartan-ng/helm/input';
import { FieldComponent } from '@ui/field';
import { IconComponent } from '@ui/icon';
import { PlanningFachada } from '../../planning.fachada';
import { MontoInputDirective } from '@ui/monto-input';
import { NumericInputDirective } from '@ui/numeric-input';

@Component({
  selector: 'fin-flujo-del-plan',
  imports: [
    HlmTooltip,
    NumericInputDirective,
    MontoInputDirective,
    FormsModule,
    HlmButton,
    HlmCheckbox,
    HlmInput,
    FieldComponent,
    IconComponent,
  ],
  templateUrl: './flujo-del-plan.html',
  host: { style: 'display: contents' },
})
export class FlujoDelPlanComponent {
  readonly ultra = input(false);
  protected readonly f = inject(PlanningFachada);
  protected readonly i18n = this.f.i18n;
  readonly tiposDeLinea = ['ingreso', 'gasto'] as const;

  lineasDe(tipo: 'ingreso' | 'gasto') {
    return this.f.categorias().filter((l) => l.tipo === tipo);
  }
}
