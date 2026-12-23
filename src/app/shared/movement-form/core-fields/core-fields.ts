import { DateFieldComponent } from '@ui/date-field/date-field';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { ChipFiltroComponent } from '@ui/chips';
import {
  Component,
  ElementRef,
  Injector,
  Input,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { ControlContainer, FormsModule, NgForm } from '@angular/forms';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo/permissions';
import { CAPABILITIES } from '@core/state/store';
import { DatosDelFormularioFachada } from '../datos-del-formulario.fachada';
import { Account } from '@core/modelo/view-model';
import { UiOption, UiSelectComponent } from '@ui/select/select';
import { MontoInputDirective } from '@ui/monto-input';
import { FieldComponent } from '@ui/field/field';
import { Pantalla } from '@ui/pantalla';
import { ChipsDeCuentaComponent } from './chips-de-cuenta';
import { ChipDeFecha, ChipDeFechaRapida, chipDeFecha, fechaDeChip } from '../chips-de-fecha';
import { CrearCuentaAlVueloComponent } from '@shared/cuenta-al-vuelo/crear-cuenta-al-vuelo';
import { propuestaDeCuenta, type PropuestaDeCuenta } from '@shared/cuenta-al-vuelo/propuesta-de-cuenta';

@Component({
  selector: 'fin-movement-core-fields',
  imports: [
    DateFieldComponent,
    HlmInput,
    HlmButton,
    ChipFiltroComponent,
    ChipsDeCuentaComponent,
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
  readonly showAmount = input(true);

  private readonly datos = inject(DatosDelFormularioFachada);
  readonly hoy = this.datos.hoy();
  private readonly caps = inject(CAPABILITIES);
  readonly i18n = inject(I18nService);
  private readonly pantalla = inject(Pantalla);
  readonly compacto = computed(() => ['movil', 'tableta'].includes(this.pantalla.dispositivo()));

  private readonly injector = inject(Injector);
  private readonly anfitrion = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly otraFechaPedida = signal(false);
  private readonly horaPedida = signal(false);

  etiquetaDelMonto(): string {
    return this.i18n.t(
      ['transfer', 'advance'].includes(this.operation()) ? 'form.movement.fx.source' : 'form.field.amount',
    );
  }
  monedaDelMonto(): string {
    const origen = this.datos.account(String(this.model['accountId'] ?? ''));
    if (
      (this.operation() === 'advance' && origen?.dualCurrency) ||
      (['loan', 'credit'].includes(this.operation()) &&
        (origen?.dualCurrency || origen?.currency === this.datos.baseCurrency())) ||
      this.operation() === 'borrowedCard'
    )
      return String(this.model['originalCurrency'] ?? this.datos.baseCurrency());
    return origen?.currency ?? this.datos.baseCurrency();
  }

  chipActivo(): ChipDeFecha {
    return this.otraFechaPedida() ? 'otra' : chipDeFecha(String(this.model['date'] ?? ''), this.hoy);
  }

  elegirChip(chip: ChipDeFechaRapida): void {
    this.otraFechaPedida.set(false);
    this.model['date'] = fechaDeChip(chip, this.hoy);
  }

  elegirOtraFecha(): void {
    this.otraFechaPedida.set(true);
  }

  horaVisible(): boolean {
    return this.horaPedida() || !!this.model['time'];
  }

  mostrarHora(): void {
    this.horaPedida.set(true);
    afterNextRender(() => this.anfitrion.querySelector<HTMLElement>('input[name="time"]')?.focus(), {
      injector: this.injector,
    });
  }

  cuentasElegibles(): readonly UiOption[] {
    return this.accountOptions().filter((opcion) => opcion.value !== '');
  }

  cuentasDestino(): readonly UiOption[] {
    return this.targetAccountOptions().filter((opcion) => opcion.value !== '');
  }

  admiteHora(): boolean {
    const operation = this.operation();
    return operation === 'normal' && (this.kind() === 'expense' || this.kind() === 'income');
  }

  private opcion(cuenta: Account): UiOption {
    return {
      value: cuenta.id,
      label: `${cuenta.name} · ${this.i18n.t(`form.account.type.${cuenta.type}`)}${['transfer', 'advance'].includes(this.operation()) ? ' · ' + cuenta.currency : ''}`,
    };
  }

  private admiteTarjeta(): boolean {
    if (this.kind() !== 'expense') return false;
    const operation = this.operation();
    if (operation === 'advance') return this.caps.allows(P.movimientos.avances.crear);
    if (operation === 'normal' || operation === 'loan') return this.caps.allows(P.movimientos.creditos.crear);
    return false;
  }

  accountOptions(): readonly UiOption[] {
    const cuentas = this.datos
      .accounts()
      .filter((cuenta) =>
        this.operation() === 'advance' ? cuenta.type === 'credit' : cuenta.type !== 'credit' || this.admiteTarjeta(),
      );
    return [{ value: '', label: this.i18n.t('form.actions.select') }, ...cuentas.map((cuenta) => this.opcion(cuenta))];
  }

  targetAccountOptions(): readonly UiOption[] {
    const origen = this.datos.account(String(this.model['accountId'] ?? ''));
    return [
      { value: '', label: this.i18n.t('form.actions.select') },
      ...this.datos
        .accounts()
        .filter((cuenta) => cuenta.type !== 'credit' && cuenta.id !== origen?.id)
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
        this.operation() === 'transfer' || this.operation() === 'advance' ? this.monedaDelMonto() : undefined,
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
