import { Component, computed, inject } from '@angular/core';
import { PortfolioFachada } from '../../portfolio.fachada';

@Component({
  selector: 'app-balance-del-patrimonio',
  host: { class: 'grid min-w-0 content-start gap-4', 'data-slot': 'balance-del-patrimonio' },
  template: `
    @for (bloque of bloques(); track bloque.titulo) {
      <section class="rounded-card bg-card p-4 shadow-card">
        <h2 class="text-base font-bold">{{ bloque.titulo }}</h2>
        <dl class="grid divide-y divide-border text-sm">
          @for (fila of bloque.filas; track fila.nombre) {
            <div class="flex items-baseline justify-between gap-3 py-2.5">
              <dt class="text-muted-foreground wrap-anywhere">{{ fila.nombre }}</dt>
              <dd class="font-semibold tabular-nums" [class.text-destructive]="fila.valor.startsWith('−')">
                {{ fila.valor }}
              </dd>
            </div>
          }
        </dl>
      </section>
    }
  `,
})
export class BalanceDelPatrimonioComponent {
  private readonly fachada = inject(PortfolioFachada);
  private readonly i18n = this.fachada.i18n;
  protected readonly bloques = computed(() =>
    [
      {
        titulo: this.i18n.t('portfolio.balance.title'),
        filas: [
          {
            nombre: this.i18n.t('accounts.kpi.available.label'),
            valor: this.fachada.dinero(this.fachada.disponible()),
          },
          { nombre: this.i18n.t('portfolio.balance.cards'), valor: this.fachada.comoDeuda(this.fachada.deuda()) },
          ...this.filasDePrestamos(),
          {
            nombre: this.i18n.t('portfolio.kpi.available.label'),
            valor: this.fachada.cifraDePatrimonio(this.fachada.patrimonioLiquido()),
          },
          {
            nombre: this.i18n.t('portfolio.kpi.investments.label'),
            valor: this.fachada.dinero(this.fachada.investmentValue()),
          },
        ],
      },
      { titulo: this.i18n.t('portfolio.balance.accounts'), filas: this.fachada.saldosDeCuentas() },
      { titulo: this.i18n.t('portfolio.balance.cards'), filas: this.fachada.deudasDeTarjetas() },
    ].filter((bloque) => bloque.filas.length),
  );

  private filasDePrestamos() {
    const prestamos = this.fachada.prestamos();
    if (!prestamos) return [];
    return [
      { nombre: this.i18n.t('reports.netWorth.loans.label'), valor: this.fachada.comoDeuda(prestamos.porPagar) },
      { nombre: this.i18n.t('reports.netWorth.owedToMe.label'), valor: this.fachada.dinero(prestamos.porCobrar) },
    ];
  }
}
