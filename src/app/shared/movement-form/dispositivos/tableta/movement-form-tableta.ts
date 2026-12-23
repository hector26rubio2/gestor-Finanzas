import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmInput } from '@spartan-ng/helm/input';
import { FieldComponent } from '@ui/field';
import { OverlayComponent } from '@ui/overlay';
import { Pantalla } from '@ui/pantalla';
import { SegmentedComponent } from '@ui/segmented';
import { UiSelectComponent } from '@ui/select/select';
import { MovementAttributionFieldComponent } from '../../attribution-field/attribution-field';
import { MovementCounterpartyFieldComponent } from '../../counterparty-field/counterparty-field';
import { MovementCurrencyFieldsComponent } from '../../currency-fields/currency-fields';
import { MovementFinancingFieldsComponent } from '../../financing-fields/financing-fields';
import { MovementInstallmentFieldsComponent } from '../../installment-fields/installment-fields';
import { MovementRecurrenceFieldsComponent } from '../../recurrence-fields/recurrence-fields';
import { MovementCategoryFieldTabletaComponent } from './category-field-tableta';
import { MovementCoreFieldsTabletaComponent } from './core-fields-tableta';
import { MovementFormTabletaAccionesComponent } from './movement-form-tableta-acciones';
import { FORMULARIO_DE_MOVIMIENTO } from './formulario-de-movimiento.token';

@Component({
  selector: 'fin-movement-form-tableta',
  imports: [
    MovementFormTabletaAccionesComponent,
    FieldComponent,
    FormsModule,
    HlmInput,
    MovementAttributionFieldComponent,
    MovementCategoryFieldTabletaComponent,
    MovementCoreFieldsTabletaComponent,
    MovementCounterpartyFieldComponent,
    MovementCurrencyFieldsComponent,
    MovementFinancingFieldsComponent,
    MovementInstallmentFieldsComponent,
    MovementRecurrenceFieldsComponent,
    NgTemplateOutlet,
    OverlayComponent,
    SegmentedComponent,
    UiSelectComponent,
  ],
  host: { style: 'display: contents' },
  templateUrl: './movement-form-tableta.html',
})
export class MovementFormTabletaComponent {
  protected readonly f = inject(FORMULARIO_DE_MOVIMIENTO);
  private readonly pantalla = inject(Pantalla);
  protected readonly orientacion = this.pantalla.orientacion;
  protected readonly horizontal = computed(() => this.orientacion() === 'horizontal');

  protected get contraparteEnCamposPrincipales(): boolean {
    return this.f.model['kind'] === 'income' && ['received', 'credit'].includes(this.f.model['operationType']);
  }

  protected get operacionCompacta(): boolean {
    return (
      this.contraparteEnCamposPrincipales ||
      (this.f.model['kind'] === 'expense' &&
        ['transfer', 'advance', 'borrowedCard'].includes(this.f.model['operationType']))
    );
  }
}
