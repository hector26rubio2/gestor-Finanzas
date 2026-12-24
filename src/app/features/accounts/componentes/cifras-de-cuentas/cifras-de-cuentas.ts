import { Component, computed, inject } from '@angular/core';
import { AccountsFachada } from '../../accounts.fachada';

@Component({
  selector: 'app-cifras-de-cuentas',
  host: {
    class: 'block min-w-0 shrink-0 rounded-card bg-card px-5 py-4 shadow-card',
    'data-slot': 'saldo-total',
    'data-tour': 'cuentas-kpis',
  },
  template: `
    <dl class="grid grid-cols-2 gap-4 min-[600px]:grid-cols-4">
      @for (cifra of cifras(); track cifra.etiqueta) {
        <div class="@container min-w-0">
          <dt class="text-xs text-muted-foreground">{{ cifra.etiqueta }}</dt>
          <dd
            class="text-[clamp(0.9rem,11cqi,1.5rem)] leading-snug font-bold tabular-nums wrap-anywhere"
            data-slot="cifra"
          >
            {{ cifra.valor }}
          </dd>
          <dd class="text-xs text-muted-foreground">{{ cifra.pista }}</dd>
        </div>
      }
    </dl>
  `,
})
export class CifrasDeCuentasComponent {
  private readonly fachada = inject(AccountsFachada);
  private readonly i18n = this.fachada.i18n;
  protected readonly cifras = computed(() => {
    const proxima = this.fachada.nextDue();
    const cupo = this.fachada.cupoTotal();
    return [
      {
        etiqueta: this.i18n.t('accounts.kpi.available.label'),
        valor: this.fachada.totalDisponible(),
        pista: this.i18n.t('accounts.summary.activeAccounts', { n: this.fachada.cuentasSinTarjetas().length }),
      },
      {
        etiqueta: this.i18n.t('accounts.kpi.debt.label'),
        valor: this.fachada.deudaTotal(),
        pista: this.i18n.t('accounts.summary.creditCards', { n: this.fachada.tarjetas().length }),
      },
      {
        etiqueta: this.i18n.t('accounts.selected.available'),
        valor: this.fachada.dinero(cupo.disponible),
        pista: this.i18n.t('accounts.summary.ofLimit', { amount: this.fachada.dinero(cupo.limite) }),
      },
      {
        etiqueta: this.i18n.t('accounts.kpi.nextDue.label'),
        valor: proxima?.account.name ?? this.i18n.t('accounts.kpi.none'),
        pista: proxima ? this.fachada.fechaLarga(proxima.date) : this.i18n.t('accounts.kpi.nextDue.empty'),
      },
    ];
  });
}
