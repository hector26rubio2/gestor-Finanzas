import { Component, computed, inject, signal } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { Movement } from '@core/state';
import { P } from '@core/modelo';
import { ChipEstadoComponent } from '@ui/chips';
import { EmptyStateComponent } from '@ui/empty-state';
import { SkeletonComponent } from '@ui/skeleton';
import {
  ClaseDeMovimiento,
  FilaClasificadaComponent,
  claseDeMovimiento,
  netoDelDia,
  subtituloDeMovimiento,
  signoDeNeto,
  estadoDeMovimiento,
  signoVisibleDeMovimiento,
  tipoDeMovimiento,
} from '@shared/movements';
import { MovementsFachada } from '../../../movements.fachada';

@Component({
  selector: 'app-movimientos-lista-movil',
  imports: [HlmButton, ChipEstadoComponent, EmptyStateComponent, FilaClasificadaComponent, SkeletonComponent],
  host: { class: 'relative block min-w-0 pb-4', 'data-slot': 'lista-por-dia' },
  template: `
    <section [attr.aria-busy]="f.cargando()" [attr.aria-label]="f.i18n.t('movements.list.label')">
      @if (f.cargando() && !f.hayFilasCargadas()) {
        <fin-skeleton tipo="lista" class="rounded-card shadow-card" />
      } @else if (!f.movimientosVisibles().length) {
        <div class="rounded-card bg-card p-4 shadow-card">
          @if (f.errorDeCarga(); as motivo) {
            <div role="alert" class="grid justify-items-center gap-3 p-4 text-center text-sm text-muted-foreground">
              <p class="font-medium text-foreground">{{ f.i18n.t('table.error.title') }}</p>
              <p>{{ motivo }}</p>
              <button hlmBtn variant="outline" type="button" class="min-h-11" (click)="f.reintentarCarga()">
                {{ f.i18n.t('table.error.retry') }}
              </button>
            </div>
          } @else {
            <fin-empty
              icon="movements"
              [title]="f.hayFiltrosLocales() ? f.i18n.t('table.emptyFiltered') : f.i18n.t('table.empty')"
              [detail]="''"
            />
            @if (hayFiltrosActivos()) {
              <div class="mt-3 grid">
                <button
                  hlmBtn
                  variant="outline"
                  type="button"
                  class="min-h-11 w-full"
                  data-slot="limpiar-filtros-vacio"
                  (click)="limpiarFiltros()"
                >
                  {{ f.i18n.t('movements.filters.clear') }}
                </button>
              </div>
            }
          }
        </div>
      } @else {
        <div
          class="relative overflow-hidden rounded-card bg-card shadow-card"
          [class]="
            f.can(P.movimientos.crear)
              ? 'max-[359.98px]:[&_ul]:pr-16 max-[359.98px]:[&_h2>button]:pr-16 max-[359.98px]:[&_fin-fila-clasificada]:gap-2'
              : ''
          "
        >
          @if (f.cargando()) {
            <div
              class="pointer-events-none absolute inset-x-0 top-0 z-[2] h-0.5 animate-pulse bg-primary"
              role="progressbar"
              [attr.aria-label]="f.i18n.t('skeleton.loading')"
            ></div>
          }
          @for (grupo of f.gruposDeDias(); track grupo.fecha) {
            @let neto = netoDe(grupo.items);
            <section data-slot="grupo-de-dia">
              <h2 data-slot="cabecera-de-dia">
                <button
                  type="button"
                  class="flex min-h-11 w-full items-center gap-3 bg-muted/60 px-4 py-1.5 text-start text-xs font-semibold text-foreground"
                  [attr.aria-expanded]="!plegados().has(grupo.fecha)"
                  [attr.aria-controls]="'mov-dia-' + grupo.fecha"
                  (click)="alternar(grupo.fecha)"
                >
                  <span aria-hidden="true">{{ plegados().has(grupo.fecha) ? '+' : '−' }}</span>
                  <span class="min-w-0 flex-1 [overflow-wrap:anywhere]">{{ grupo.etiqueta }}</span>
                  <span class="shrink-0 whitespace-nowrap tabular-nums"
                    >{{ signoDeNeto(neto) }}{{ f.dinero(abs(neto)) }}</span
                  >
                </button>
              </h2>
              <ul
                [id]="'mov-dia-' + grupo.fecha"
                [hidden]="plegados().has(grupo.fecha)"
                class="divide-y divide-border px-4"
              >
                @for (movimiento of grupo.items; track movimiento.id) {
                  @let clase = claseDe(movimiento);
                  @let tipo = tipoDe(movimiento);
                  <li>
                    <button
                      type="button"
                      data-slot="fila-de-movimiento"
                      class="block min-h-14 w-full text-start focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
                      (click)="f.abrirMovimiento(movimiento.id)"
                    >
                      <fin-fila-clasificada
                        class="w-full [&_[data-slot=descripcion]]:line-clamp-none! [&_[data-slot=descripcion]]:whitespace-normal! [&_[data-slot=descripcion]]:wrap-anywhere [&_.line-clamp-1]:line-clamp-none"
                        [compacta]="true"
                        [clase]="clase"
                        [descripcion]="movimiento.description"
                        [subtitulo]="subtituloDe(movimiento)"
                        [importe]="f.importeDe(movimiento)"
                        [signoExplicito]="signoDe(movimiento)"
                        [tipo]="tipo"
                        [icono]="f.categoriaConocida(movimiento.category) ? f.iconoDe(movimiento.category) : null"
                        [color]="f.colorDe(movimiento.category)"
                      >
                        @if (movimiento.status === 'pending' || movimiento.anulado) {
                          <span class="mt-1">
                            <fin-chip-estado [tono]="movimiento.anulado ? 'neutro' : 'aviso'">{{
                              f.i18n.t('movements.column.status.' + estadoDe(movimiento))
                            }}</fin-chip-estado>
                          </span>
                        }
                      </fin-fila-clasificada>
                    </button>
                  </li>
                }
              </ul>
            </section>
          }
        </div>
        <div class="mt-3 grid justify-items-center gap-2" data-slot="cargar-mas">
          <p class="text-xs text-muted-foreground tabular-nums" role="status">
            {{
              f.i18n.t('movements.loadMore.shown', {
                shown: f.cargadosMovil(),
                total: f.total() || f.cargadosMovil(),
              })
            }}
          </p>
          @if (f.hayMasMovil()) {
            <button
              hlmBtn
              variant="outline"
              type="button"
              class="min-h-11 w-full transition-[color,background-color,border-color,box-shadow]!"
              data-slot="cargar-mas-boton"
              [disabled]="f.cargando()"
              (click)="f.cargarMasMovil()"
            >
              {{ f.i18n.t('movements.loadMore.action') }}
            </button>
          }
        </div>
      }
    </section>
  `,
})
export class MovimientosListaMovilComponent {
  protected readonly plegados = signal(new Set<string>());
  protected alternar(fecha: string) {
    const dias = new Set(this.plegados());
    if (!dias.delete(fecha)) dias.add(fecha);
    this.plegados.set(dias);
  }

  protected readonly f = inject(MovementsFachada);
  protected readonly P = P;

  protected readonly hayFiltrosActivos = computed(
    () => this.f.hayFiltrosLocales() || this.f.cuentaFiltrada() !== 'all',
  );

  protected limpiarFiltros(): void {
    this.f.limpiarFiltros();
    this.f.buscar('');
  }

  protected netoDe(movimientos: readonly Movement[]): number {
    return netoDelDia(movimientos);
  }
  protected readonly signoDeNeto = signoDeNeto;
  protected readonly estadoDe = estadoDeMovimiento;
  protected readonly signoDe = signoVisibleDeMovimiento;
  protected abs(valor: number): number {
    return Math.abs(valor);
  }
  protected claseDe(movimiento: Movement): ClaseDeMovimiento {
    return claseDeMovimiento(movimiento);
  }
  protected tipoDe(movimiento: Movement) {
    return tipoDeMovimiento(movimiento);
  }
  protected subtituloDe(movimiento: Movement): string {
    return subtituloDeMovimiento(
      movimiento,
      this.f.cuentaDe(movimiento),
      this.f.categoriaConocida(movimiento.category),
    );
  }
}
