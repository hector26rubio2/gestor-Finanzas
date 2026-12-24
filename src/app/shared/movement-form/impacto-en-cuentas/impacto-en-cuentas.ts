import { Component, Input, inject } from '@angular/core';
import { AppStore } from '@core/state';
import { I18nService } from '@core/i18n';
import { impactoEnCuentas, type ModeloConImpacto } from './impacto';

@Component({
  selector: 'fin-impacto-en-cuentas',
  template: `
    @let filas = impacto();
    @if (filas.length) {
      <section
        class="grid gap-2"
        data-slot="impacto-en-cuentas"
        [attr.aria-label]="i18n.t('form.movement.impact.title')"
      >
        <h3 class="text-sm font-bold">{{ i18n.t('form.movement.impact.title') }}</h3>
        <dl class="grid gap-2.5 rounded-xl bg-muted p-3.5 text-sm">
          @for (fila of filas; track fila.cuenta.id) {
            <div class="flex items-baseline justify-between gap-3">
              <dt class="min-w-0 text-muted-foreground wrap-anywhere">{{ fila.cuenta.name }}</dt>
              <dd
                class="m-0 shrink-0 font-semibold tabular-nums"
                [class]="fila.cambio < 0 ? 'text-destructive' : 'text-success'"
              >
                {{ fila.cambio < 0 ? '−' : '+' }}{{ dinero(abs(fila.cambio), fila.cuenta.currency) }}
              </dd>
            </div>
            <div class="flex items-baseline justify-between gap-3">
              <dt class="text-muted-foreground">
                {{ i18n.t(fila.esDeuda ? 'form.movement.impact.newDebt' : 'form.movement.impact.newBalance') }}
              </dt>
              <dd class="m-0 shrink-0 font-semibold tabular-nums">
                {{ dinero(fila.esDeuda ? abs(fila.saldo) : fila.saldo, fila.cuenta.currency) }}
              </dd>
            </div>
          }
        </dl>
      </section>
    }
  `,
})
export class ImpactoEnCuentasComponent {
  @Input({ required: true }) model!: ModeloConImpacto;
  private readonly store = inject(AppStore);
  protected readonly i18n = inject(I18nService);
  protected readonly abs = Math.abs;

  protected impacto() {
    if (!this.store.saldos().confirmado) return [];
    return impactoEnCuentas(
      this.model,
      (id) => this.store.account(id),
      (cuenta) => this.store.saldos().saldoDe(cuenta),
    );
  }

  protected dinero(valor: number, moneda: string): string {
    return this.store.money(valor, moneda);
  }
}
