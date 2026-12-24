import { NgTemplateOutlet } from '@angular/common';
import { Component, Injector, computed, inject } from '@angular/core';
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
import { ImpactoEnCuentasComponent } from './impacto-en-cuentas/impacto-en-cuentas';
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
    MovementCurrencyFieldsComponent,
    MovementInstallmentFieldsComponent,
    MovementRecurrenceFieldsComponent,
    MovementAttributionFieldComponent,
    MovementCounterpartyFieldComponent,
    MovementFinancingFieldsComponent,
    UiSelectComponent,
    FieldComponent,
    ImpactoEnCuentasComponent,
    NgTemplateOutlet,
  ],
  templateUrl: './movement-form.html',
  providers: [ErroresDeFormulario, MovementFormFachada],
})
export class MovementFormComponent {
  private readonly injector = inject(Injector);
  private readonly pantalla = inject(Pantalla);
  protected readonly movil = computed(() => this.pantalla.dispositivo() === 'movil');
  get f(): MovementFormFachada {
    return this.injector.get(MovementFormFachada);
  }

  protected get contraparteEnCamposPrincipales(): boolean {
    return this.f.model.kind === 'income' && ['received', 'credit'].includes(this.f.model['operationType']);
  }

  protected get operacionCompacta(): boolean {
    return (
      this.contraparteEnCamposPrincipales ||
      (this.f.model.kind === 'expense' &&
        ['transfer', 'advance', 'borrowedCard'].includes(this.f.model['operationType']))
    );
  }
}
