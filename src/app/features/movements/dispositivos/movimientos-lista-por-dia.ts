import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { ChipEstadoComponent } from '@ui/chips';
import { FilaMovimientoComponent } from '@ui/fila-movimiento';
import { PagerComponent } from '@ui/pager';
import { SkeletonComponent } from '@ui/skeleton';
import { MovimientosFachada } from '../movimientos-fachada';

@Component({
  selector: 'app-movimientos-lista-por-dia',
  imports: [HlmButton, ChipEstadoComponent, FilaMovimientoComponent, PagerComponent, SkeletonComponent],
  host: { class: 'relative block min-w-0', 'data-slot': 'lista-por-dia' },
  template: `
    <section
      class="relative"
      [attr.aria-busy]="f.book.movementsLoading()"
      [attr.aria-label]="f.i18n.t('movements.list.label')"
    >
      @if (f.book.movementsLoading()) {
        @if (f.book.movementRows().length === 0) {
          <fin-skeleton class="absolute inset-0 z-[2] overflow-hidden opacity-90" />
        } @else {
          <div
            class="pointer-events-none absolute inset-x-0 top-0 z-[2] h-0.5 animate-pulse bg-primary"
            role="progressbar"
            [attr.aria-label]="f.i18n.t('skeleton.loading')"
          ></div>
        }
      }
      @if (!f.movimientosVisibles().length) {
        <div
          class="rounded-card border border-border bg-card p-6 text-center text-sm text-muted-foreground shadow-card"
        >
          @if (f.book.errorDeCarga(); as motivo) {
            <div role="alert" class="grid justify-items-center gap-3">
              <p class="font-medium text-foreground">{{ f.i18n.t('table.error.title') }}</p>
              <p>{{ motivo }}</p>
              <button hlmBtn variant="outline" type="button" (click)="f.book.reintentarCarga()">
                {{ f.i18n.t('table.error.retry') }}
              </button>
            </div>
          } @else {
            {{ f.hayFiltrosLocales() ? f.i18n.t('table.emptyFiltered') : f.i18n.t('table.empty') }}
          }
        </div>
      } @else {
        <div class="grid gap-3">
          @for (grupo of f.gruposDeDias(); track grupo.fecha) {
            <div
              data-slot="grupo-de-dia"
              class="overflow-hidden rounded-card border border-border bg-card px-3 pb-1 shadow-card"
            >
              <h3 class="pt-3 pb-1 text-xs font-semibold text-muted-foreground">{{ grupo.etiqueta }}</h3>
              <ul class="divide-y divide-border">
                @for (movimiento of grupo.items; track movimiento.id) {
                  <li>
                    <button
                      type="button"
                      class="block min-h-11 w-full rounded-lg text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      [class.bg-accent]="f.filaActivaId() === movimiento.id"
                      [attr.aria-current]="f.filaActivaId() === movimiento.id ? 'true' : null"
                      (click)="f.abrirMovimiento(movimiento.id)"
                    >
                      <fin-fila-movimiento
                        [descripcion]="movimiento.description"
                        [categoria]="movimiento.category"
                        [icono]="f.iconoDe(movimiento.category)"
                        [color]="f.colorDe(movimiento.category)"
                        [importe]="f.importeDe(movimiento)"
                        [tipo]="f.tipoDe(movimiento)"
                      />
                      @if (movimiento.status === 'pending') {
                        <span class="mb-2 block ps-[3.25rem]">
                          <fin-chip-estado tono="aviso">{{
                            f.i18n.t('movements.column.status.pending')
                          }}</fin-chip-estado>
                        </span>
                      }
                    </button>
                  </li>
                }
              </ul>
            </div>
          }
        </div>
        <fin-pager
          class="mt-3 justify-center"
          [page]="f.store.remoteMovementPage()"
          [size]="f.store.remoteMovementSize()"
          [total]="f.store.remoteMovementTotal()"
          [summary]="
            f.i18n.t('table.showingRange', {
              from: f.desdeMovil(),
              to: f.hastaMovil(),
              total: f.store.remoteMovementTotal(),
            })
          "
          (pageChange)="f.loadMovementPage($event)"
        />
      }
    </section>
  `,
})
export class MovimientosListaPorDiaComponent {
  protected readonly f = inject(MovimientosFachada);
}
