import { Component, computed, inject, signal } from '@angular/core';
import { FormField, FormRoot, form, type FieldTree } from '@angular/forms/signals';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { firstValueFrom } from 'rxjs';
import { ObligationsApi, type ApiCapitalPrepaymentPreview } from '@core/api/obligations.api';
import { I18nService } from '@core/i18n';
import { AppStore, CAPABILITIES, PeopleCommands } from '@core/state';
import { P } from '@core/modelo';
import { PeopleStore } from '@features/people';
import { DateFieldComponent } from '@ui/date-field';
import { FieldComponent } from '@ui/field';
import { IconComponent } from '@ui/icon';
import { MontoInputDirective } from '@ui/monto-input';
import { FinAcciones, OverlayComponent } from '@ui/overlay';
import { UiOption, UiSelectComponent } from '@ui/select';
import { type DatosDeAbono, esquemaDeAbono } from './debt-payment.schema';

@Component({
  selector: 'fin-debt-payment',
  imports: [
    DateFieldComponent,
    FieldComponent,
    FormField,
    FormRoot,
    HlmButton,
    HlmInput,
    IconComponent,
    MontoInputDirective,
    OverlayComponent,
    FinAcciones,
    UiSelectComponent,
  ],
  templateUrl: './debt-payment.html',
})
export class DebtPaymentComponent {
  private readonly commands = inject(PeopleCommands);
  private readonly people = inject(PeopleStore);
  private readonly api = inject(ObligationsApi);
  private readonly capacidades = inject(CAPABILITIES);
  readonly modoCapital = signal<1 | 2 | null>(null);
  private intentoDeCapital: { clave: string; id: string } | undefined;
  readonly store = inject(AppStore);
  readonly i18n = inject(I18nService);
  readonly error = signal('');
  readonly debtId = this.store.form()?.targetId ?? '';
  readonly debt = computed(() => this.people.deudas().find((deuda) => deuda.id === this.debtId));
  readonly currency = computed(() => this.debt()?.moneda ?? this.store.baseCurrency());
  readonly pending = computed(() => this.debt()?.pendiente ?? 0);
  readonly puedeCompararCapital = computed(() => {
    const deuda = this.debt();
    return !!(
      deuda &&
      deuda.direccion === 'owing' &&
      deuda.producto &&
      deuda.totalCuotas &&
      deuda.tasaMensual !== null &&
      !deuda.tarjeta &&
      !deuda.saldada
    );
  });
  private readonly comparacion = signal<{
    clave: string;
    resultado?: ApiCapitalPrepaymentPreview;
    error?: boolean;
  } | null>(null);
  private versionDeComparacion = 0;
  readonly comparandoCapital = signal(false);
  readonly puedeElegirCapital = computed(() => {
    const resultado = this.comparacionActual()?.resultado;
    return (
      !!resultado &&
      Number(resultado.outstandingInterest.amount) === 0 &&
      this.capacidades.allows(P.movimientos.pagos.crear)
    );
  });
  private readonly claveDeComparacion = computed(() => `${this.modelo().date}|${this.modelo().amount}`);
  readonly comparacionActual = computed(() => {
    const comparacion = this.comparacion();
    return comparacion?.clave === this.claveDeComparacion() ? comparacion : null;
  });
  readonly accounts = computed(() =>
    this.store.data().accounts.filter((cuenta) => cuenta.type !== 'credit' && cuenta.currency === this.currency()),
  );
  readonly accountOptions = computed<readonly UiOption[]>(() =>
    this.accounts().map((cuenta) => ({ value: cuenta.id, label: cuenta.name })),
  );
  readonly pendingText = computed(() =>
    this.i18n.t('form.debtPayment.hint.pending', {
      amount: this.store.money(this.pending(), this.currency()),
    }),
  );
  readonly modelo = signal<DatosDeAbono>({
    date: this.store.hoy(),
    amount: this.montoInicial(),
    account: this.cuentaInicial(),
    note: '',
  });
  readonly formulario = form(
    this.modelo,
    esquemaDeAbono(
      () => this.pending(),
      (clave) => this.i18n.t(clave),
    ),
    { name: 'abono-de-deuda', submission: { action: async () => this.save() } },
  );

  async compararCapital(): Promise<void> {
    const deuda = this.debt();
    const { date, amount } = this.modelo();
    if (!deuda || !this.puedeCompararCapital() || !amount || !date) return;
    const version = ++this.versionDeComparacion;
    const clave = this.claveDeComparacion();
    this.comparacion.set(null);
    this.comparandoCapital.set(true);
    try {
      const resultado = await firstValueFrom(
        this.api.previsualizarAbonoCapital(deuda.id, date, { amount: String(amount), currency: deuda.moneda }),
      );
      if (version === this.versionDeComparacion) this.comparacion.set({ clave, resultado });
    } catch {
      if (version === this.versionDeComparacion) this.comparacion.set({ clave, error: true });
    } finally {
      if (version === this.versionDeComparacion) this.comparandoCapital.set(false);
    }
  }

  mensaje(campo: FieldTree<unknown>): string {
    const estado = campo();
    return estado.touched() ? (estado.errors()[0]?.message ?? '') : '';
  }

  async save(): Promise<void> {
    const datos = this.modelo();
    const deuda = this.debt();
    try {
      this.error.set('');
      if (!deuda) throw new Error(this.i18n.t('form.error.notFound'));
      const modo = this.modoCapital();
      const resultado = this.comparacionActual()?.resultado;
      if (modo && (!resultado || !this.puedeElegirCapital()))
        throw new Error(this.i18n.t('form.debtPayment.preview.error'));
      const capitalPrepayment =
        modo && resultado ? { mode: modo, expectedPrincipal: resultado.outstandingPrincipal } : undefined;
      if (capitalPrepayment) {
        const clave = JSON.stringify([
          deuda.id,
          datos.date,
          datos.amount,
          datos.account,
          datos.note,
          capitalPrepayment,
        ]);
        if (this.intentoDeCapital?.clave !== clave) this.intentoDeCapital = { clave, id: crypto.randomUUID() };
      }
      await this.commands.abonarDeuda({
        obligationId: deuda.id,
        date: datos.date,
        amount: Number(datos.amount),
        currency: deuda.moneda,
        accountId: datos.account,
        note: datos.note,
        ...(capitalPrepayment ? { capitalPrepayment, idempotencyKey: this.intentoDeCapital?.id } : {}),
      });
      this.people.recargar();
      this.store.form.set(null);
      this.store.toast.set(this.i18n.t('toast.debtPayment.created'));
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : this.i18n.t('form.debtPayment.error.saveFailed'));
    }
  }

  private montoInicial(): number | null {
    const deuda = this.debt();
    if (!deuda) return null;
    return Math.min(deuda.cuota ?? deuda.pendiente, deuda.pendiente) || null;
  }

  private cuentaInicial(): string {
    const cuentas = this.accounts();
    return (cuentas.find((cuenta) => cuenta.isDefault) ?? cuentas[0])?.id ?? '';
  }
}
