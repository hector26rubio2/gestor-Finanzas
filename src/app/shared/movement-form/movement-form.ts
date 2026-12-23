import { Component, Injector, forwardRef, inject } from '@angular/core';
import { IconComponent } from '@ui/icon/icon';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { FormsModule } from '@angular/forms';
import { FinAcciones, OverlayComponent } from '@ui/overlay';
import { Pantalla } from '@ui/pantalla';
import { MovementCategoryFieldComponent } from './category-field/category-field';
import { MovementCoreFieldsComponent } from './core-fields/core-fields';
import { MovementCurrencyFieldsComponent } from './currency-fields/currency-fields';
import { MovementInstallmentFieldsComponent } from './installment-fields/installment-fields';
import { SegmentedComponent } from '@ui/segmented';
import { MovementRecurrenceFieldsComponent } from './recurrence-fields/recurrence-fields';
import { MovementAttributionFieldComponent } from './attribution-field/attribution-field';
import { MovementCounterpartyFieldComponent } from './counterparty-field/counterparty-field';
import { MovementFinancingFieldsComponent } from './financing-fields/financing-fields';
import { UiSelectComponent } from '@ui/select/select';
import { ErroresDeFormulario, FieldComponent } from '@ui/field';
import { FORMULARIO_DE_MOVIMIENTO } from './dispositivos/tableta/formulario-de-movimiento.token';
import { MovementFormTabletaComponent } from './dispositivos/tableta/movement-form-tableta';
import { MovementCategoryFieldTabletaComponent } from './dispositivos/tableta/category-field-tableta';
import { MovementFormFachada } from './movement-form.fachada';

export type {
  MovementEffectiveKind,
  MovementFormModel,
  MovementKind,
  MovementOperationType,
} from './movement-form.fachada';

@Component({
  selector: 'fin-movement-form',
  imports: [
    IconComponent,
    HlmButton,
    HlmInput,
    FormsModule,
    OverlayComponent,
    FinAcciones,
    SegmentedComponent,
    MovementCoreFieldsComponent,
    MovementCategoryFieldComponent,
    MovementCategoryFieldTabletaComponent,
    MovementCurrencyFieldsComponent,
    MovementInstallmentFieldsComponent,
    MovementRecurrenceFieldsComponent,
    MovementAttributionFieldComponent,
    MovementCounterpartyFieldComponent,
    MovementFinancingFieldsComponent,
    UiSelectComponent,
    FieldComponent,
    MovementFormTabletaComponent,
  ],
  templateUrl: './movement-form.html',
  providers: [
    ErroresDeFormulario,
    MovementFormFachada,
    { provide: FORMULARIO_DE_MOVIMIENTO, useExisting: forwardRef(() => MovementFormFachada) },
  ],
})
export class MovementFormComponent {
  private readonly injector = inject(Injector);
  protected readonly dispositivo = inject(Pantalla).dispositivo;
  get f(): MovementFormFachada {
    return this.injector.get(MovementFormFachada);
  }
}
