import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { Component, Input, inject, input } from '@angular/core';
import { ControlContainer, FormsModule, NgForm } from '@angular/forms';
import { I18nService } from '@core/i18n';
import { FieldComponent } from '@ui/field/field';
import { DatosDelFormularioFachada } from '../datos-del-formulario.fachada';
import { mensualDesdeAnual } from '@core/utils/tasas';
import { isForeignCurrency } from '@core/utils/money';
import { CARD_BUCKET, TIPOS_DE_COMPRA, claveDeConcepto } from '@core/api/card-buckets';
import { UiSelectComponent, type UiOption } from '@ui/select/select';
import { NumericInputDirective } from '@ui/numeric-input';
import { AppStore, CAPABILITIES } from '@core/state';
import { P } from '@core/modelo';
import { MovementRecurrenceFieldsComponent } from '../recurrence-fields/recurrence-fields';

@Component({
  selector: 'fin-movement-installment-fields',
  imports: [
    NumericInputDirective,
    HlmButton,
    HlmInput,
    FormsModule,
    FieldComponent,
    UiSelectComponent,
    MovementRecurrenceFieldsComponent,
  ],
  templateUrl: './installment-fields.html',
  host: { style: 'display: contents' },
  viewProviders: [{ provide: ControlContainer, useExisting: NgForm }],
})
export class MovementInstallmentFieldsComponent {
  @Input({ required: true }) model!: Record<string, any>;
  readonly currentEditable = input(false);
  readonly showRecurrence = input(false);
  readonly i18n = inject(I18nService);
  private readonly datos = inject(DatosDelFormularioFachada);
  private readonly store = inject(AppStore);
  private readonly caps = inject(CAPABILITIES);
  puedeAbrirCartera(): boolean {
    return (
      this.card()?.type === 'credit' &&
      this.caps.allows(P.movimientos.creditos.crear) &&
      (this.caps.allows(P.movimientos.pagos.crear) || this.caps.allows(P.movimientos.prestamos.crear))
    );
  }
  abrirCartera(): void {
    if (this.puedeAbrirCartera()) this.store.form.set({ kind: 'balance-transfer', accountId: this.model['accountId'] });
  }

  private card() {
    return this.datos.account(this.model['accountId']);
  }

  cardMonthlyRate(): number | undefined {
    const anual = this.card()?.annualRate;
    return anual === undefined ? undefined : mensualDesdeAnual(anual);
  }

  esCompraAUnaCuota(): boolean {
    return (
      this.model['operationType'] !== 'advance' && this.model['cardBucket'] === CARD_BUCKET.singleInstallmentPurchases
    );
  }

  muestraTasa(): boolean {
    return (
      this.model['operationType'] === 'advance' ||
      (Number(this.model['installmentTotal']) > 1 &&
        !this.esCompraAUnaCuota() &&
        this.model['cardBucket'] !== CARD_BUCKET.zeroRatePurchases)
    );
  }

  onTotalChange(total: number | null): void {
    this.model['installmentTotal'] = total;
    if (this.model['operationType'] === 'advance') return;
    if (this.model['cardBucket'] === CARD_BUCKET.zeroRatePurchases) {
      this.model['installmentRate'] = 0;
    } else if (Number(total) <= 1) {
      this.model['installmentRate'] = undefined;
    }
  }

  monthlyRate(): number | null {
    return this.model['installmentRate'] ?? this.cardMonthlyRate() ?? null;
  }

  onMonthlyRateChange(value: number | null): void {
    this.model['installmentRate'] = value;
  }

  useCardRate(): void {
    this.model['installmentRate'] = undefined;
  }

  tiposDeCompra(): UiOption[] {
    return [
      { value: '', label: this.i18n.t('form.movement.cardBucket.auto') },
      ...TIPOS_DE_COMPRA.map((tipo) => ({
        value: String(tipo),
        label: this.i18n.t(`card.bucket.${claveDeConcepto(tipo)}`),
      })),
    ];
  }

  carteraNoDisponible(): boolean {
    return this.model['cardBucket'] === CARD_BUCKET.balanceTransfer && !this.model['id'];
  }

  tipoDeCompra(): string {
    return this.model['cardBucket'] ? String(this.model['cardBucket']) : '';
  }

  onTipoDeCompra(valor: string): void {
    const tipo = Number(valor) || undefined;
    if (this.model['cardBucket'] !== tipo) this.model['installmentRate'] = undefined;
    this.model['cardBucket'] = tipo;
    if (tipo === CARD_BUCKET.zeroRatePurchases) this.model['installmentRate'] = 0;
    if (tipo === CARD_BUCKET.singleInstallmentPurchases) this.model['installmentTotal'] = 1;
    if (
      tipo === CARD_BUCKET.internationalPurchases &&
      !isForeignCurrency(this.model['originalCurrency'] as string | undefined)
    )
      this.model['originalCurrency'] = 'USD';
  }

  isOverridden(): boolean {
    return this.model['installmentRate'] !== undefined && this.model['installmentRate'] !== null;
  }
}
