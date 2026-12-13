import { Component, computed, effect, inject, input, output } from '@angular/core';
import { signoDeTono } from '@core/state/economia';
import { Movement } from '@core/state';
import { IconoDeMovimientoComponent, claseDeMovimiento, colorDeImporte, tipoDeMovimiento } from '@shared/movements';
import { ChipEstadoComponent } from '@ui/chips';
import { PagerComponent } from '@ui/pager';
import { SkeletonComponent } from '@ui/skeleton';
import { MovimientosFachada } from '../movimientos-fachada';
import { TeclaDeLista, idDespuesDeTecla } from './movimientos-tableta-seleccion';

const TECLAS_DE_LISTA: readonly string[] = ['ArrowUp', 'ArrowDown', 'Home', 'End'];

@Component({
  selector: 'app-movimientos-tableta-lista',
  imports: [ChipEstadoComponent, IconoDeMovimientoComponent, PagerComponent, SkeletonComponent],
  host: { class: '@container relative block min-w-0', 'data-slot': 'tableta-lista' },
  template: `
    <section class="relative" [attr.aria-busy]="f.book.movementsLoading()">
      @if (f.book.movementsLoading() && !f.book.movementRows().length) {
        <fin-skeleton class="block min-h-64 overflow-hidden rounded-card" />
      } @else if (!f.movimientosVisibles().length) {
        <p class="rounded-card bg-card p-8 text-center text-base text-muted-foreground shadow-card">
          {{
            f.book.errorDeCarga() ?? (f.hayFiltrosLocales() ? f.i18n.t('table.emptyFiltered') : f.i18n.t('table.empty'))
          }}
        </p>
      } @else {
        <div
          role="listbox"
          tabindex="0"
          data-slot="lista-de-movimientos"
          class="group/lista overflow-hidden rounded-card bg-card shadow-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          [attr.aria-label]="f.i18n.t('movements.list.label')"
          [attr.aria-activedescendant]="seleccionado() ? 'mov-' + seleccionado() : null"
          (keydown)="alTeclear($event)"
        >
          @for (grupo of f.gruposDeDias(); track grupo.fecha) {
            <div role="group" data-slot="grupo-de-dia" [attr.aria-label]="grupo.etiqueta">
              <div class="flex items-baseline justify-between gap-3 bg-muted/60 px-5 py-2" aria-hidden="true">
                <span class="text-sm font-semibold">{{ grupo.etiqueta }}</span>
                <span class="text-xs text-muted-foreground tabular-nums">{{
                  f.i18n.t('movements.day.count', { count: grupo.items.length })
                }}</span>
              </div>
              @for (movimiento of grupo.items; track movimiento.id) {
                @let activo = seleccionado() === movimiento.id;
                @let tipo = tipoDe(movimiento);
                <div
                  role="option"
                  data-slot="fila-de-movimiento"
                  class="grid min-h-16 cursor-pointer grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-2.5 transition-colors hover:bg-accent/60"
                  [id]="'mov-' + movimiento.id"
                  [class.bg-accent]="activo"
                  [class.group-focus-visible/lista:outline-2]="activo"
                  [class.group-focus-visible/lista:-outline-offset-2]="activo"
                  [class.group-focus-visible/lista:outline-ring]="activo"
                  [attr.aria-selected]="activo"
                  (click)="seleccionar.emit(movimiento.id)"
                >
                  <fin-icono-de-movimiento
                    [clase]="claseDe(movimiento)"
                    [icono]="f.categoriaConocida(movimiento.category) ? f.iconoDe(movimiento.category) : null"
                    [color]="f.colorDe(movimiento.category)"
                  />
                  <span class="grid min-w-0 gap-0.5">
                    <span class="truncate text-base font-semibold">{{ movimiento.description }}</span>
                    <span class="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
                      <span class="min-w-0 truncate">{{ f.cuentaDe(movimiento) }}</span>
                      @if (movimiento.category) {
                        <span class="hidden @[28rem]:inline" aria-hidden="true">·</span>
                        <span class="hidden min-w-0 truncate @[28rem]:inline">{{ movimiento.category }}</span>
                      }
                      @if (movimiento.status === 'pending') {
                        <fin-chip-estado tono="aviso">{{
                          f.i18n.t('movements.column.status.pending')
                        }}</fin-chip-estado>
                      }
                    </span>
                  </span>
                  <span class="text-end text-base font-bold whitespace-nowrap tabular-nums" [class]="color(tipo)"
                    >{{ signo(tipo) }}{{ f.importeDe(movimiento) }}</span
                  >
                </div>
              }
            </div>
          }
        </div>
        <fin-pager
          class="mt-4 justify-center"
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
export class MovimientosTabletaListaComponent {
  protected readonly f = inject(MovimientosFachada);
  readonly seleccionado = input<string | null>(null);
  readonly seleccionar = output<string | null>();
  private readonly ids = computed(() => this.f.movimientosVisibles().map((movimiento) => movimiento.id));

  constructor() {
    effect(() => {
      const id = this.seleccionado();
      if (id) document.getElementById(`mov-${id}`)?.scrollIntoView({ block: 'nearest' });
    });
  }

  protected alTeclear(evento: KeyboardEvent): void {
    if (evento.key === 'Escape') {
      this.seleccionar.emit(null);
      return;
    }
    if (!TECLAS_DE_LISTA.includes(evento.key)) return;
    evento.preventDefault();
    this.seleccionar.emit(idDespuesDeTecla(this.ids(), this.seleccionado(), evento.key as TeclaDeLista));
  }

  protected claseDe(movimiento: Movement) {
    return claseDeMovimiento(movimiento);
  }
  protected tipoDe(movimiento: Movement) {
    return tipoDeMovimiento(movimiento);
  }
  protected color(tipo: ReturnType<typeof tipoDeMovimiento>): string {
    return colorDeImporte(tipo);
  }
  protected signo(tipo: ReturnType<typeof tipoDeMovimiento>): string {
    return signoDeTono(tipo);
  }
}
