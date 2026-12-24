import { Component, effect, inject, signal, untracked } from '@angular/core';
import { ApiWritesBus, FinanceApiClient } from '@core/api';
import { AppStore } from '@core/state';
import { parseMoney } from '@core/utils';
import { fechaCorta } from '@shared/utils';
import { PortfolioFachada } from '../../portfolio.fachada';

const MAXIMO = 4;

@Component({
  selector: 'app-valorizaciones-recientes',
  host: { class: 'block min-w-0 empty:hidden', 'data-slot': 'valorizaciones-recientes' },
  template: `
    @if (fachada.inversionElegida()) {
      <section class="grid gap-1 rounded-card bg-card p-4 shadow-card">
        <h2 class="text-base font-bold">{{ fachada.i18n.t('portfolio.valuations.title') }}</h2>
        @if (estado() === 'listo' && filas().length) {
          <dl class="grid divide-y divide-border text-sm">
            @for (fila of filas(); track fila.id) {
              <div class="flex items-baseline justify-between gap-3 py-2.5">
                <dt class="text-muted-foreground">{{ fila.fecha }}</dt>
                <dd class="font-semibold tabular-nums">{{ fila.valor }}</dd>
              </div>
            }
          </dl>
        } @else {
          <p class="py-3 text-sm text-muted-foreground" role="status">{{ fachada.i18n.t(aviso()) }}</p>
        }
      </section>
    }
  `,
})
export class ValorizacionesRecientesComponent {
  protected readonly fachada = inject(PortfolioFachada);
  private readonly api = inject(FinanceApiClient);
  private readonly store = inject(AppStore);
  private readonly escrituras = inject(ApiWritesBus);
  protected readonly estado = signal<'cargando' | 'listo' | 'error'>('cargando');
  protected readonly filas = signal<readonly { id: string; fecha: string; valor: string }[]>([]);

  constructor() {
    effect((limpiar) => {
      const id = this.fachada.inversionElegidaId();
      this.escrituras.version();
      this.estado.set('cargando');
      this.filas.set([]);
      if (!id) return;
      const consulta = untracked(() =>
        this.api.investmentValuations(id).subscribe({
          next: (valorizaciones) => {
            this.filas.set(
              [...valorizaciones]
                .sort((a, b) => b.date.localeCompare(a.date))
                .slice(0, MAXIMO)
                .map((valorizacion) => ({
                  id: valorizacion.id,
                  fecha: fechaCorta(valorizacion.date, this.store.preferences().locale),
                  valor: this.fachada.dinero(parseMoney(valorizacion.value), valorizacion.value.currency),
                })),
            );
            this.estado.set('listo');
          },
          error: () => this.estado.set('error'),
        }),
      );
      limpiar(() => consulta.unsubscribe());
    });
  }

  protected aviso(): string {
    if (this.estado() === 'cargando') return 'skeleton.loading';
    return this.estado() === 'error' ? 'workspace.investment.history.loadFailed' : 'portfolio.valuations.empty';
  }
}
