import { Component, signal, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCheckbox } from '@spartan-ng/helm/checkbox';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmSwitch } from '@spartan-ng/helm/switch';
import { IconComponent } from '@ui/icon';
import { FieldComponent } from '@ui/field';
import { PlanningFachada } from '../../planning.fachada';
import { MontoInputDirective } from '@ui/monto-input';
import { NumericInputDirective } from '@ui/numeric-input';

@Component({
  selector: 'fin-deudas-del-plan',
  imports: [
    HlmSwitch,
    IconComponent,
    NumericInputDirective,
    MontoInputDirective,
    FormsModule,
    HlmButton,
    HlmCheckbox,
    HlmInput,
    FieldComponent,
  ],
  templateUrl: './deudas-del-plan.html',
  host: { style: 'display: contents' },
})
export class DeudasDelPlanComponent {
  protected readonly f = inject(PlanningFachada);
  protected readonly i18n = this.f.i18n;
  protected readonly abiertas = signal<ReadonlySet<string>>(new Set());

  protected alternarAbierta(id: string): void {
    this.abiertas.update((actual) => {
      const siguiente = new Set(actual);
      if (!siguiente.delete(id)) siguiente.add(id);
      return siguiente;
    });
  }
}
