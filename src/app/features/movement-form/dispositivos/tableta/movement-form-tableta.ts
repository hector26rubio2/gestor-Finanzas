import { Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { FieldComponent } from '@ui/field';
import { IconComponent } from '@ui/icon/icon';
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
import { FORMULARIO_DE_MOVIMIENTO } from './formulario-de-movimiento.token';

@Component({
  selector: 'fin-movement-form-tableta',
  imports: [
    FieldComponent,
    FormsModule,
    HlmButton,
    HlmInput,
    IconComponent,
    MovementAttributionFieldComponent,
    MovementCategoryFieldTabletaComponent,
    MovementCoreFieldsTabletaComponent,
    MovementCounterpartyFieldComponent,
    MovementCurrencyFieldsComponent,
    MovementFinancingFieldsComponent,
    MovementInstallmentFieldsComponent,
    MovementRecurrenceFieldsComponent,
    OverlayComponent,
    SegmentedComponent,
    UiSelectComponent,
  ],
  host: { style: 'display: contents' },
  template: `
    <fin-overlay
      mode="formulario"
      [title]="f.title()"
      [variante]="horizontal() ? 'dialogo-ancho' : 'panel-ancho'"
      (closed)="f.store.form.set(null)"
    >
      <form
        class="flex flex-col gap-6 tactil:[&_[data-slot=select-trigger]]:min-h-11 tactil:[&_button]:min-h-11 tactil:[&_input:not([type=checkbox]):not([type=radio])]:min-h-11"
        data-slot="formulario-tableta"
        [attr.data-orientacion]="orientacion()"
        (ngSubmit)="f.submit()"
        (input)="f.alEditar($event)"
        (change)="f.alEditar($event)"
      >
        @let vis = f.visibility();
        <div class="grid items-start gap-4" [class]="horizontal() ? 'grid-cols-2' : 'grid-cols-1'">
          <fin-segmented
            data-tour="form-tipo"
            class="[&_[data-slot=tabs-list]]:grid [&_[data-slot=tabs-list]]:w-full [&_[data-slot=tabs-list]]:auto-cols-fr [&_[data-slot=tabs-list]]:grid-flow-col"
            [value]="f.model['kind']"
            [options]="f.types()"
            [ariaLabel]="f.i18n.t('form.movement.typeGroup')"
            (valueChange)="f.setKind($event)"
          />
          @if (f.model['kind']) {
            <div class="flex flex-col gap-1.5">
              <fin-field data-tour="form-operacion" [label]="f.i18n.t('form.movement.field.operationType')">
                <fin-select
                  name="operationType"
                  [ngModel]="f.model['operationType']"
                  (ngModelChange)="f.setOperationType($event)"
                  [options]="f.operationTypeOptions()"
                  [ariaLabel]="f.i18n.t('form.movement.field.operationType')"
                />
              </fin-field>
              <p class="px-0.5 text-sm text-muted-foreground">{{ f.operationHint() }}</p>
            </div>
          }
        </div>
        @if (!f.model['kind']) {
          <p class="px-1 text-center text-sm text-muted-foreground" data-slot="ayuda-de-tipo">
            {{ f.i18n.t('form.movement.chooseTypeHint') }}
          </p>
        } @else {
          <div
            class="grid items-start gap-x-8 gap-y-6"
            [class]="horizontal() ? 'grid-cols-2' : 'grid-cols-1'"
            data-slot="campos-del-movimiento"
          >
            <section class="grid min-w-0 content-start gap-5" [attr.aria-labelledby]="'seccion-principal-tableta'">
              <h3
                id="seccion-principal-tableta"
                class="text-sm font-semibold tracking-wide text-muted-foreground uppercase"
              >
                {{ f.i18n.t('form.movement.tablet.section.main') }}
              </h3>
              <fin-movement-core-fields-tableta
                [model]="f.model"
                [kind]="f.model['kind']"
                [operation]="f.model['operationType']"
                [showTargetAccount]="vis.showTargetAccount"
                [showAccount]="vis.showAccount"
              />
              @if (vis.showCategory) {
                <fin-movement-category-field-tableta [model]="f.model" [kind]="f.model['kind']" />
              }
            </section>
            <section class="grid min-w-0 content-start gap-4" [attr.aria-labelledby]="'seccion-detalles-tableta'">
              <h3
                id="seccion-detalles-tableta"
                class="text-sm font-semibold tracking-wide text-muted-foreground uppercase"
              >
                {{ f.i18n.t('form.movement.tablet.section.details') }}
              </h3>
              <fin-field
                data-tour="form-descripcion"
                campo="description"
                [label]="f.i18n.t('form.movement.field.description')"
                [full]="true"
              >
                <input
                  hlmInput
                  type="text"
                  name="description"
                  class="min-h-11"
                  [(ngModel)]="f.model['description']"
                  required
                />
              </fin-field>
              @if (vis.counterparty; as alcance) {
                <fin-movement-counterparty-field [model]="f.model" [scope]="alcance" />
              }
              @if (vis.showAttribution) {
                <fin-movement-attribution-field [model]="f.model" />
              }
              @if (vis.showBorrowedCardName) {
                <fin-field data-tour="form-tarjeta-prestada" [label]="f.i18n.t('form.movement.field.borrowedCardName')">
                  <input
                    hlmInput
                    type="text"
                    name="borrowedCardName"
                    class="min-h-11"
                    [(ngModel)]="f.model['borrowedCardName']"
                    [placeholder]="f.i18n.t('form.movement.placeholder.borrowedCardName')"
                  />
                </fin-field>
              }
              @if (vis.showPurchaseCurrency) {
                <fin-field data-tour="form-moneda-compra" [label]="f.i18n.t('form.movement.field.purchaseCurrency')">
                  <fin-select
                    name="purchaseCurrency"
                    [options]="f.monedasDeCompra()"
                    [ngModel]="f.monedaDeCompra()"
                    (ngModelChange)="f.elegirMonedaDeCompra($event)"
                    [ariaLabel]="f.i18n.t('form.movement.field.purchaseCurrency')"
                  />
                </fin-field>
              }
              @if (vis.showCurrency) {
                <fin-movement-currency-fields [model]="f.model" [fecha]="f.model['date']" />
              }
              @if (vis.showLoanTerms) {
                <fin-movement-financing-fields
                  [model]="f.model"
                  [showProduct]="vis.showLoanProduct"
                  [showCardMode]="vis.showCardMode"
                  [soloLectura]="!!f.model['id'] && !!f.obligacionVinculada()"
                  [cuotaActual]="f.deudaVinculada()?.cuotaActual ?? null"
                />
              }
              @if (vis.showRecurrence) {
                <fin-movement-recurrence-fields [model]="f.model" />
              }
              @if (vis.showInstallments) {
                <fin-movement-installment-fields [model]="f.model" [currentEditable]="vis.installmentCurrentEditable" />
              }
            </section>
          </div>
        }
        @if (f.error()) {
          <p class="text-destructive" role="alert">{{ f.error() }}</p>
        }
        <footer
          class="sticky bottom-0 z-10 -mx-6 flex items-center justify-end gap-3 border-t border-border bg-card px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
          [class]="
            horizontal()
              ? '-mb-6'
              : 'bottom-[calc(-6rem-env(safe-area-inset-bottom))] -mb-[calc(6rem+env(safe-area-inset-bottom))]'
          "
          data-slot="acciones-del-formulario"
        >
          <button hlmBtn variant="outline" size="lg" type="button" class="min-h-11" (click)="f.store.form.set(null)">
            <fin-icon name="close" /> {{ f.i18n.t('form.actions.cancel') }}
          </button>
          @if (f.model['kind']) {
            <button
              data-tour="form-guardar"
              hlmBtn
              size="lg"
              type="submit"
              class="min-h-11"
              [disabled]="f.actions.isRunning(f.saveActionKey)"
            >
              {{
                f.actions.isRunning(f.saveActionKey)
                  ? f.i18n.t('form.movement.actions.saving')
                  : f.i18n.t('form.movement.actions.save')
              }}
            </button>
          }
        </footer>
      </form>
    </fin-overlay>
  `,
})
export class MovementFormTabletaComponent {
  protected readonly f = inject(FORMULARIO_DE_MOVIMIENTO);
  private readonly pantalla = inject(Pantalla);
  protected readonly orientacion = this.pantalla.orientacion;
  protected readonly horizontal = computed(() => this.orientacion() === 'horizontal');
}
