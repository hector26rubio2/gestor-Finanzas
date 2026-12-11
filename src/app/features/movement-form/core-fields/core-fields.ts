import { DateFieldComponent } from '@ui/date-field/date-field';
import { HlmInput } from '@spartan-ng/helm/input';
import { Component, Input, computed, inject, input } from '@angular/core';
import { ControlContainer, FormsModule, NgForm } from '@angular/forms';
import { I18nService } from '@core/i18n';
import { P } from '@core/session/permissions';
import { CAPABILITIES, AppStore } from '@core/state/store';
import { Account } from '@core/state/view-model';
import { UiOption, UiSelectComponent } from '@ui/select/select';
import { MontoInputDirective } from '@ui/monto-input';
import { FieldComponent } from '@ui/field/field';
import { Pantalla } from '@ui/pantalla';
import { CrearCuentaAlVueloComponent } from '@features/account-form/crear-cuenta-al-vuelo';
import { propuestaDeCuenta, type PropuestaDeCuenta } from '@features/account-form/propuesta-de-cuenta';

@Component({
  selector: 'fin-movement-core-fields',
  imports: [
    DateFieldComponent,
    HlmInput,
    FormsModule,
    UiSelectComponent,
    MontoInputDirective,
    FieldComponent,
    CrearCuentaAlVueloComponent,
  ],
  templateUrl: './core-fields.html',
  host: { style: 'display: contents' },
  viewProviders: [{ provide: ControlContainer, useExisting: NgForm }],
})
export class MovementCoreFieldsComponent {
  @Input({ required: true }) model!: Record<string, any>;
  readonly kind = input.required<string>();
  readonly operation = input('normal');
  readonly showTargetAccount = input(false);
  readonly showAccount = input(true);

  private readonly store = inject(AppStore);
  readonly hoy = this.store.hoy();
  private readonly caps = inject(CAPABILITIES);
  readonly i18n = inject(I18nService);
  private readonly pantalla = inject(Pantalla);
  readonly movil = computed(() => this.pantalla.dispositivo() === 'movil');

  admiteHora(): boolean {
    const operation = this.operation();
    return operation === 'normal' && (this.kind() === 'expense' || this.kind() === 'income');
  }

  private opcion(cuenta: Account): UiOption {
    return { value: cuenta.id, label: `${cuenta.name} · ${this.i18n.t(`form.account.type.${cuenta.type}`)}` };
  }

  private admiteTarjeta(): boolean {
    if (this.kind() !== 'expense') return false;
    const operation = this.operation();
    if (operation === 'advance') return this.caps.allows(P.movimientos.avances.crear);
    if (operation === 'normal' || operation === 'loan') return this.caps.allows(P.movimientos.creditos.crear);
    return false;
  }

  accountOptions(): readonly UiOption[] {
    const cuentas = this.store
      .data()
      .accounts.filter((cuenta) =>
        this.operation() === 'advance' ? cuenta.type === 'credit' : cuenta.type !== 'credit' || this.admiteTarjeta(),
      );
    return [{ value: '', label: this.i18n.t('form.actions.select') }, ...cuentas.map((cuenta) => this.opcion(cuenta))];
  }

  targetAccountOptions(): readonly UiOption[] {
    const origen = this.store.account(String(this.model['accountId'] ?? ''));
    const mismaMoneda = (cuenta: Account) =>
      this.operation() !== 'transfer' || !origen || cuenta.currency === origen.currency;
    return [
      { value: '', label: this.i18n.t('form.actions.select') },
      ...this.store
        .data()
        .accounts.filter((cuenta) => cuenta.type !== 'credit' && cuenta.id !== origen?.id && mismaMoneda(cuenta))
        .map((cuenta) => this.opcion(cuenta)),
    ];
  }

  propuestaOrigen(): PropuestaDeCuenta | null {
    return propuestaDeCuenta({
      destino: 'origen',
      kind: this.kind(),
      operation: this.operation(),
      permite: (permiso) => this.caps.allows(permiso),
      monedaDelMovimiento: this.model['originalCurrency'] === 'USD' ? 'USD' : undefined,
    });
  }

  propuestaDestino(): PropuestaDeCuenta | null {
    return propuestaDeCuenta({
      destino: 'destino',
      kind: this.kind(),
      operation: this.operation(),
      permite: (permiso) => this.caps.allows(permiso),
      monedaDelMovimiento:
        this.operation() === 'transfer'
          ? this.store.account(String(this.model['accountId'] ?? ''))?.currency
          : undefined,
    });
  }

  elegirCuenta(campo: 'accountId' | 'targetId', cuenta: Account): void {
    this.model[campo] = cuenta.id;
  }

  sourceAccountLabel(): string {
    const operation = this.operation();
    if (operation === 'advance') return this.i18n.t('form.movement.field.advanceCard');
    if (operation === 'transfer') return this.i18n.t('form.movement.field.sourceAccount');
    if (this.kind() === 'income') return this.i18n.t('form.movement.field.depositAccount');
    if (operation === 'loan') return this.i18n.t('form.movement.field.loanSource');
    return this.i18n.t('form.movement.field.account');
  }

  targetAccountLabel(): string {
    return this.operation() === 'advance'
      ? this.i18n.t('form.movement.field.advanceTarget')
      : this.i18n.t('form.movement.field.targetAccount');
  }
}
