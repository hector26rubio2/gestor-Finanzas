import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { I18nService } from '@core/i18n';
import { DateFieldComponent } from '@ui/date-field';
import { FieldComponent } from '@ui/field';
import { MontoInputDirective } from '@ui/monto-input';
import { NumericInputDirective } from '@ui/numeric-input';
import { UiSelectComponent } from '@ui/select';
import { PlanningFachada } from '../../planning.fachada';
import { DeudasDelPlanComponent } from '../deudas-del-plan/deudas-del-plan';
import { EventosDelPlanComponent } from '../eventos-del-plan/eventos-del-plan';
import { FlujoDelPlanComponent } from '../flujo-del-plan/flujo-del-plan';
import { SeccionDelPlanComponent } from '../seccion-del-plan/seccion-del-plan';

@Component({
  selector: 'fin-parametros-del-simulador',
  imports: [
    DateFieldComponent,
    FieldComponent,
    FormsModule,
    HlmButton,
    HlmInput,
    MontoInputDirective,
    NumericInputDirective,
    UiSelectComponent,
    DeudasDelPlanComponent,
    EventosDelPlanComponent,
    FlujoDelPlanComponent,
    SeccionDelPlanComponent,
  ],
  templateUrl: './parametros-del-simulador.html',
  host: { class: 'flex min-w-0 flex-col gap-4', 'data-slot': 'parametros' },
})
export class ParametrosDelSimuladorComponent {
  protected readonly f = inject(PlanningFachada);
  protected readonly i18n = inject(I18nService);
}
