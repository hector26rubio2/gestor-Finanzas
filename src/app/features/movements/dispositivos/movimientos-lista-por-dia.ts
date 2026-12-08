import { Component, inject, signal } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { Movement } from '@core/state';
import { CategoryIconComponent } from '@ui/category-icon';
import { ChipEstadoComponent } from '@ui/chips';
import { TipoDeImporte } from '@ui/fila-movimiento';
import { IconComponent } from '@ui/icon/icon';
import { PagerComponent } from '@ui/pager';
import { SkeletonComponent } from '@ui/skeleton';
import { MovimientosFachada } from '../movimientos-fachada';
import {
  ClaseDeMovimiento,
  claseDeMovimiento,
  netoDelDia,
  presentacionDeClase,
  subtituloDeMovimiento,
} from '../movimiento-presentacion';

const DIAS_ABIERTOS_POR_DEFECTO = 3;
const SIGNO: Readonly<Record<TipoDeImporte, string>> = { ingreso: '+', gasto: '−', neutro: '' };
const COLOR: Readonly<Record<TipoDeImporte, string>> = {
  ingreso: 'text-success',
  gasto: 'text-destructive',
  neutro: 'text-foreground',
};

@Component({
  selector: 'app-movimientos-lista-por-dia',
  imports: [HlmButton, CategoryIconComponent, ChipEstadoComponent, IconComponent, PagerComponent, SkeletonComponent],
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
        <div class="rounded-card border border-border bg-card p-6 text-center text-sm text-muted-foreground">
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
        <div class="overflow-hidden rounded-card border border-border bg-card">
          @for (grupo of f.gruposDeDias(); track grupo.fecha; let indice = $index) {
            @let abierto = estaAbierto(grupo.fecha, indice);
            @let neto = netoDe(grupo.items);
            <section data-slot="grupo-de-dia" class="border-border not-first:border-t">
              <button
                type="button"
                data-slot="cabecera-de-dia"
                class="flex min-h-11 w-full items-center gap-2 px-3 text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                [attr.aria-expanded]="abierto"
                [attr.aria-label]="grupo.etiqueta"
                (click)="alternar(grupo.fecha)"
              >
                <fin-icon
                  name="chevronDown"
                  class="shrink-0 text-muted-foreground transition-transform"
                  [class.-rotate-90]="!abierto"
                />
                <span class="grid min-w-0 flex-1">
                  <span class="text-sm font-semibold break-words">{{ grupo.etiqueta }}</span>
                  <span class="text-xs text-muted-foreground">{{
                    f.i18n.t('movements.day.count', { count: grupo.items.length })
                  }}</span>
                </span>
                <span class="shrink-0 text-sm font-medium whitespace-nowrap text-muted-foreground tabular-nums"
                  >{{ neto < 0 ? '−' : neto > 0 ? '+' : '' }}{{ f.store.money(abs(neto)) }}</span
                >
              </button>
              @if (abierto) {
                <ul class="divide-y divide-border px-3">
                  @for (movimiento of grupo.items; track movimiento.id) {
                    @let clase = claseDe(movimiento);
                    @let tipo = f.tipoDe(movimiento);
                    <li>
                      <button
                        type="button"
                        data-slot="fila-de-movimiento"
                        class="flex min-h-14 w-full items-center gap-3 rounded-lg py-2 text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        [class.bg-accent]="f.filaActivaId() === movimiento.id"
                        [attr.aria-current]="f.filaActivaId() === movimiento.id ? 'true' : null"
                        (click)="f.abrirMovimiento(movimiento.id)"
                      >
                        @if (usaCategoria(movimiento, clase)) {
                          <span
                            class="grid size-10 shrink-0 place-items-center rounded-full text-lg"
                            [attr.data-clase]="clase"
                            [style.background]="fondoDe(movimiento.category)"
                            [style.color]="f.colorDe(movimiento.category)"
                          >
                            <fin-category-icon [icon]="f.iconoDe(movimiento.category)" />
                          </span>
                        } @else {
                          <span
                            class="grid size-10 shrink-0 place-items-center rounded-full text-lg"
                            [attr.data-clase]="clase"
                            [class]="presentacion(clase).tono"
                          >
                            <fin-icon [name]="presentacion(clase).icono" />
                          </span>
                        }
                        <span class="grid min-w-0 flex-1">
                          <span class="line-clamp-2 text-sm font-semibold break-words">{{
                            movimiento.description
                          }}</span>
                          <span class="line-clamp-1 text-xs text-muted-foreground">{{ subtituloDe(movimiento) }}</span>
                          @if (movimiento.status === 'pending') {
                            <span class="mt-1">
                              <fin-chip-estado tono="aviso">{{
                                f.i18n.t('movements.column.status.pending')
                              }}</fin-chip-estado>
                            </span>
                          }
                        </span>
                        <span
                          class="flex-none text-end text-sm font-bold whitespace-nowrap tabular-nums"
                          [class]="colorDe(tipo)"
                        >
                          <span class="sr-only">{{ tipo === 'ingreso' ? '+' : tipo === 'gasto' ? '-' : '' }}</span>
                          <span aria-hidden="true">{{ signoDe(tipo) }}</span>{{ f.importeDe(movimiento) }}
                        </span>
                      </button>
                    </li>
                  }
                </ul>
              }
            </section>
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
  private readonly alternados = signal<ReadonlySet<string>>(new Set());

  protected estaAbierto(fecha: string, indice: number): boolean {
    return indice < DIAS_ABIERTOS_POR_DEFECTO !== this.alternados().has(fecha);
  }
  protected alternar(fecha: string): void {
    const siguiente = new Set(this.alternados());
    if (!siguiente.delete(fecha)) siguiente.add(fecha);
    this.alternados.set(siguiente);
  }
  protected netoDe(movimientos: readonly Movement[]): number {
    return netoDelDia(movimientos);
  }
  protected abs(valor: number): number {
    return Math.abs(valor);
  }
  protected claseDe(movimiento: Movement): ClaseDeMovimiento {
    return claseDeMovimiento(movimiento);
  }
  protected presentacion(clase: ClaseDeMovimiento) {
    return presentacionDeClase(clase);
  }
  protected usaCategoria(movimiento: Movement, clase: ClaseDeMovimiento): boolean {
    return (clase === 'ingreso' || clase === 'gasto') && this.f.categoriaConocida(movimiento.category);
  }
  protected fondoDe(categoria: string): string | null {
    const color = this.f.colorDe(categoria);
    return color ? `color-mix(in srgb, ${color} 16%, var(--surface))` : null;
  }
  protected subtituloDe(movimiento: Movement): string {
    return subtituloDeMovimiento(
      movimiento,
      this.f.cuentaDe(movimiento),
      this.f.categoriaConocida(movimiento.category),
    );
  }
  protected signoDe(tipo: TipoDeImporte): string {
    return SIGNO[tipo];
  }
  protected colorDe(tipo: TipoDeImporte): string {
    return COLOR[tipo];
  }
}
