import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18nService } from '@core/i18n';
import { P } from '@core/session';
import { CAPABILITIES } from '@core/state';
import { FilaMovimientoComponent, agruparPorDia } from '@ui/fila-movimiento';
import { AccountsFachada } from '../accounts-fachada';

@Component({
  selector: 'fin-cuentas-movimientos',
  imports: [FilaMovimientoComponent, RouterLink],
  host: { 'data-slot': 'movimientos-de-cuenta', class: 'block min-w-0' },
  template: `
    <header
      class="mb-1 flex flex-wrap items-center justify-between gap-x-2 max-[599.98px]:flex-col max-[599.98px]:items-start max-[599.98px]:gap-0"
    >
      <h3 class="min-w-0 text-base font-bold" data-slot="titulo-de-movimientos">{{ fachada.tituloDeMovimientos() }}</h3>
      @if (puedeVer()) {
        <a
          class="inline-flex min-h-11 shrink-0 items-center rounded-lg px-0 text-sm min-[600px]:px-2 font-semibold text-primary focus-visible:outline-2 focus-visible:outline-ring"
          routerLink="/movements"
          [queryParams]="verTodosParams()"
          >{{ i18n.t('accounts.detail.seeAll') }}</a
        >
      }
    </header>
    @if (!grupos().length) {
      <p class="py-4 text-center text-sm text-muted-foreground" role="status">
        {{ fachada.cargandoMovimientos() ? i18n.t('accounts.detail.loading') : i18n.t('accounts.detail.empty') }}
      </p>
    } @else {
      @for (grupo of grupos(); track grupo.fecha) {
        <div data-slot="grupo-de-dia">
          <h4 class="mt-2 mb-1 text-xs font-semibold text-muted-foreground">{{ grupo.etiqueta }}</h4>
          <ul class="divide-y divide-border">
            @for (fila of grupo.items; track fila.id) {
              <li>
                <button
                  type="button"
                  class="block w-full rounded-lg text-start focus-visible:outline-2 focus-visible:outline-ring"
                  (click)="fachada.abrirMovimiento(fila.id)"
                >
                  <fin-fila-movimiento
                    [descripcion]="fila.description"
                    [categoria]="fila.category"
                    [icono]="fila.icon"
                    [color]="fila.color"
                    [importe]="fila.importe"
                    [tipo]="fila.tipo"
                  />
                </button>
              </li>
            }
          </ul>
        </div>
      }
    }
  `,
})
export class MovimientosDeCuentaComponent {
  protected readonly fachada = inject(AccountsFachada);
  protected readonly i18n = inject(I18nService);
  private readonly capacidades = inject(CAPABILITIES);
  readonly maximo = input(10);
  protected readonly puedeVer = computed(() => this.capacidades.allows(P.movimientos.ver));
  protected readonly grupos = computed(() =>
    agruparPorDia(
      this.fachada.filasDeMovimientos().slice(0, this.maximo()),
      this.fachada.store.hoy(),
      this.fachada.store.preferences().locale,
      { hoy: this.i18n.t('day.today'), ayer: this.i18n.t('day.yesterday') },
    ),
  );
  protected readonly verTodosParams = computed(() => {
    const id = this.fachada.selectedAccountFilter();
    return id === 'all' ? {} : { cuenta: id };
  });
}
