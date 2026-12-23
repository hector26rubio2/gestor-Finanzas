import { Component, input } from '@angular/core';
import { ControlContainer, FormsModule, NgForm } from '@angular/forms';
import { CrearCuentaAlVueloComponent } from '@shared/cuenta-al-vuelo/crear-cuenta-al-vuelo';
import { HlmInput } from '@spartan-ng/helm/input';
import { DateFieldComponent } from '@ui/date-field/date-field';
import { FieldComponent } from '@ui/field/field';
import { MontoInputDirective } from '@ui/monto-input';
import { UiSelectComponent } from '@ui/select/select';
import { MovementCoreFieldsComponent } from '../../core-fields/core-fields';

@Component({
  selector: 'fin-movement-core-fields-tableta',
  imports: [
    CrearCuentaAlVueloComponent,
    DateFieldComponent,
    FieldComponent,
    FormsModule,
    HlmInput,
    MontoInputDirective,
    UiSelectComponent,
  ],
  host: {
    class: 'min-w-0 content-start gap-3',
    '[class.grid]': '!rejillaCompartida()',
    '[class.contents]': 'rejillaCompartida()',
    'data-slot': 'campos-principales-tableta',
  },
  viewProviders: [{ provide: ControlContainer, useExisting: NgForm }],
  template: `
    @if (showAmount()) {
      <fin-field data-tour="form-monto" campo="amount" [label]="etiquetaDelMonto()">
        <span
          class="flex min-w-0 cursor-default items-center gap-2 rounded-xl bg-accent px-3 py-1 focus-within:ring-2 focus-within:ring-ring/50"
          data-slot="monto-destacado"
        >
          <span class="text-sm font-semibold text-muted-foreground" data-slot="moneda-del-monto">{{
            monedaDelMonto()
          }}</span>
          <input
            hlmInput
            finMonto
            name="amount"
            inputmode="decimal"
            autocomplete="off"
            placeholder="0"
            class="h-11 min-w-0 flex-1 cursor-text border-0! bg-transparent! p-0 text-end text-2xl! font-bold! tabular-nums shadow-none! focus-visible:ring-0!"
            [(ngModel)]="model['amount']"
            required
          />
        </span>
      </fin-field>
    }
    <div
      class="grid items-start gap-3"
      [class]="admiteHora() ? 'grid-cols-[minmax(0,1fr)_minmax(6.75rem,0.8fr)]' : 'grid-cols-[minmax(0,1fr)]'"
      data-slot="fecha-y-hora"
    >
      <fin-field data-tour="form-fecha" campo="date" [label]="i18n.t('form.movement.field.date')">
        <fin-date-field name="date" [max]="hoy" [(ngModel)]="model['date']" required />
      </fin-field>
      @if (admiteHora()) {
        <fin-field data-tour="form-hora" [label]="i18n.t('form.movement.field.time')">
          <input hlmInput type="time" name="time" class="min-h-11 w-full" [(ngModel)]="model['time']" />
        </fin-field>
      }
    </div>
    @if (showAccount()) {
      <fin-field data-tour="form-cuenta" campo="accountId" [label]="sourceAccountLabel()">
        <div class="flex items-center gap-2">
          <fin-select
            class="min-w-0 flex-1"
            name="accountId"
            [(ngModel)]="model['accountId']"
            [options]="accountOptions()"
            [ariaLabel]="sourceAccountLabel()"
          />
          <fin-crear-cuenta-al-vuelo
            dataTour="form-cuenta-nueva"
            [flotante]="true"
            [propuesta]="propuestaOrigen()"
            (creada)="elegirCuenta('accountId', $event)"
          />
        </div>
      </fin-field>
    }
    @if (showTargetAccount()) {
      <fin-field data-tour="form-cuenta-destino" campo="targetId" [label]="targetAccountLabel()">
        <div class="flex items-center gap-2">
          <fin-select
            class="min-w-0 flex-1"
            name="targetId"
            [(ngModel)]="model['targetId']"
            [options]="targetAccountOptions()"
            [ariaLabel]="targetAccountLabel()"
          />
          <fin-crear-cuenta-al-vuelo
            dataTour="form-cuenta-destino-nueva"
            [flotante]="true"
            [propuesta]="propuestaDestino()"
            (creada)="elegirCuenta('targetId', $event)"
          />
        </div>
      </fin-field>
    }
    <ng-content select="[finCampoDeRelacion]" />
  `,
})
export class MovementCoreFieldsTabletaComponent extends MovementCoreFieldsComponent {
  readonly rejillaCompartida = input(false);
}
