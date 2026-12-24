import { Component, inject } from '@angular/core';
import { SaldoNoConfirmadoComponent } from '@shared/saldo-no-confirmado';
import { AccountsFachada } from '../../../accounts.fachada';
import { AnalisisDeCuentasComponent } from '../../../componentes/analisis-de-cuentas/analisis-de-cuentas';
import { BarraDeCuentasComponent } from '../../../componentes/barra-de-cuentas/barra-de-cuentas';
import { ListaDeCuentasComponent } from '../../../componentes/lista-de-cuentas/lista-de-cuentas';

@Component({
  selector: 'app-accounts-movil',
  imports: [AnalisisDeCuentasComponent, BarraDeCuentasComponent, ListaDeCuentasComponent, SaldoNoConfirmadoComponent],
  template: `
    <fin-saldo-no-confirmado />
    <dl class="grid gap-1 rounded-card bg-card p-4 shadow-card" data-slot="saldo-total" data-tour="cuentas-kpis">
      <dt class="text-sm text-muted-foreground">
        {{ i18n.t('accounts.summary.availableIn', { n: fachada.cuentasSinTarjetas().length }) }}
      </dt>
      <dd class="text-3xl font-bold tabular-nums wrap-anywhere">{{ fachada.totalDisponible() }}</dd>
      <div class="mt-1 flex flex-wrap justify-between gap-x-3 text-sm">
        <dt class="text-muted-foreground">{{ i18n.t('accounts.kpi.debt.label') }}</dt>
        <dd class="font-bold tabular-nums">{{ fachada.deudaTotal() }}</dd>
      </div>
    </dl>
    <app-barra-de-cuentas />
    <app-lista-de-cuentas (elegir)="fachada.verDetalle($event)" />
    <app-analisis-de-cuentas />
  `,
  host: { class: 'grid min-w-0 content-start gap-3.5 pb-4', 'data-slot': 'cuentas-movil' },
})
export class AccountsMovilComponent {
  protected readonly fachada = inject(AccountsFachada);
  protected readonly i18n = this.fachada.i18n;
}
