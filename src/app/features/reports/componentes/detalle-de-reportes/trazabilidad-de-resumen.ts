import { Component, DestroyRef, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import type { Movement } from '@core/modelo/view-model';
import { toMovement } from '@core/modelo';
import { FinanceApiClient } from '@core/api';
import { firstValueFrom } from 'rxjs';
import { AppStore, esEconomico, esGasto, montoDeGasto, montoDeIngreso } from '@core/state';
import { I18nService } from '@core/i18n';
import { HlmButton } from '@spartan-ng/helm/button';
import { ReportsFachada } from '../../reports.fachada';

export type SeleccionDeResumen =
  | { tipo: 'mes' | 'dia' | 'periodo'; clave: string; etiqueta: string }
  | {
      tipo: 'categoria' | 'recurrencia';
      clave: string;
      etiqueta: string;
      comparar?: boolean;
      adicional?: boolean;
      idCategoria?: string | null;
    };
@Component({
  selector: 'fin-trazabilidad-de-resumen',
  imports: [HlmButton],
  host: { class: 'block min-w-0', 'data-slot': 'trazabilidad-de-resumen' },
  template: `
    <section class="min-w-0 rounded-2xl border border-border bg-card p-4">
      <div class="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <div class="min-w-0">
          <h2 class="text-base font-semibold">
            {{
              i18n.t(
                seleccion().tipo === 'dia'
                  ? 'reports.overview.dailyMovements'
                  : seleccion().tipo === 'periodo'
                    ? 'reports.overview.movements'
                    : 'reports.trace.title'
              )
            }}
          </h2>
          <p class="break-words text-sm text-muted-foreground">{{ seleccion().etiqueta }}</p>
        </div>
        <button hlmBtn variant="outline" type="button" size="sm" (click)="cerrar.emit()">
          {{ i18n.t('admin.common.close') }}
        </button>
      </div>
      <p class="my-2 text-xs text-muted-foreground" role="status">
        {{ i18n.t('reports.explorer.count', { count: filas().length }) }}
        · {{ i18n.t('reports.legend.income') }} {{ f.dinero(ingresos()) }} · {{ i18n.t('reports.legend.expense') }}
        {{ f.dinero(gastos()) }}
      </p>
      @if (f.parcial()) {
        <p class="text-xs font-semibold" role="status">{{ i18n.t('reports.partialWarning') }}</p>
      }
      @if (conComparacion()) {
        <p class="my-2 text-xs text-muted-foreground">
          {{ i18n.t('reports.comparison.column.previous') }}: {{ f.dinero(gastosAnteriores()) }} ·
          {{ i18n.t('reports.comparison.column.difference') }}: {{ f.dinero(gastos() - gastosAnteriores()) }}
        </p>
      }
      @if (filasDeTabla().length) {
        <div class="max-h-64 min-w-0 overflow-auto rounded-md border border-border">
          <table class="w-full text-xs tabular-nums">
            <caption class="sr-only">
              {{
                i18n.t(
                  seleccion().tipo === 'dia'
                    ? 'reports.overview.dailyMovements'
                    : seleccion().tipo === 'periodo'
                      ? 'reports.overview.movements'
                      : 'reports.trace.title'
                )
              }}
            </caption>
            <thead class="sticky top-0 bg-card text-left">
              <tr>
                <th scope="col" class="p-2">{{ i18n.t('reports.trace.date') }}</th>
                <th scope="col" class="p-2">{{ i18n.t('reports.trace.movement') }}</th>
                <th scope="col" class="p-2 text-end">{{ i18n.t('reports.legend.income') }}</th>
                <th scope="col" class="p-2 text-end">{{ i18n.t('reports.legend.expense') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (fila of visibles(); track fila.movimiento.id + fila.anterior) {
                <tr class="border-t border-border">
                  <td class="p-2 whitespace-nowrap">{{ fila.movimiento.date }}</td>
                  <th scope="row" class="min-w-0 p-2 text-start font-normal">
                    @let descripcion = fila.movimiento.description || i18n.t('movements.fallback.noDescription');
                    @if (puedeAbrir()) {
                      <button
                        hlmBtn
                        variant="link"
                        size="sm"
                        type="button"
                        class="h-auto min-w-0 max-w-full cursor-pointer justify-start px-0 text-start whitespace-normal"
                        data-slot="reports-trace-open-movement"
                        [attr.aria-label]="i18n.t('people.inspector.movement') + ': ' + descripcion"
                        [attr.aria-busy]="abriendo() === fila.movimiento.id"
                        [disabled]="abriendo() !== null"
                        (click)="abrirMovimiento(fila.movimiento.id)"
                      >
                        <span class="min-w-0 break-words">{{ descripcion }}</span>
                      </button>
                    } @else {
                      <span class="break-words">{{ descripcion }}</span>
                    }
                    <span class="block break-words text-muted-foreground">
                      {{ fila.movimiento.category }}
                      @if (conComparacion()) {
                        ·
                        {{
                          i18n.t(
                            fila.anterior ? 'reports.comparison.column.previous' : 'reports.comparison.column.current'
                          )
                        }}
                      }
                    </span>
                  </th>
                  <td class="p-2 text-end">{{ f.dinero(montoDeIngreso(fila.movimiento)) }}</td>
                  <td class="p-2 text-end">{{ f.dinero(montoDeGasto(fila.movimiento)) }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        @if (paginas() > 1) {
          <div class="mt-2 flex flex-wrap items-center justify-end gap-2">
            <button
              hlmBtn
              variant="outline"
              type="button"
              size="sm"
              [disabled]="pagina() === 0"
              (click)="pagina.update((v) => v - 1)"
            >
              {{ i18n.t('reports.trace.previous') }}
            </button>
            <span class="text-xs" aria-live="polite">{{ pagina() + 1 }} / {{ paginas() }}</span>
            <button
              hlmBtn
              variant="outline"
              type="button"
              size="sm"
              [disabled]="pagina() + 1 === paginas()"
              (click)="pagina.update((v) => v + 1)"
            >
              {{ i18n.t('reports.trace.next') }}
            </button>
          </div>
        }
      } @else {
        <p class="py-3 text-sm text-muted-foreground">{{ i18n.t('reports.noMovements') }}</p>
      }
    </section>
  `,
})
export class TrazabilidadDeResumenComponent {
  protected readonly f = inject(ReportsFachada);
  protected readonly i18n = inject(I18nService);
  protected readonly montoDeIngreso = montoDeIngreso;
  protected readonly montoDeGasto = montoDeGasto;
  readonly seleccion = input.required<SeleccionDeResumen>();
  readonly cerrar = output<void>();
  private readonly store = inject(AppStore);
  private readonly api = inject(FinanceApiClient);
  private readonly destruccion = inject(DestroyRef);
  protected readonly abriendo = signal<string | null>(null);
  protected readonly puedeAbrir = computed(
    () => !!this.store.organization()?.id && this.f.can(this.f.P.movimientos.ver),
  );

  protected async abrirMovimiento(id: string): Promise<void> {
    const organizacion = this.store.organization()?.id;
    const seleccion = this.seleccion();
    const inspector = this.store.inspector();
    if (
      !organizacion ||
      !this.puedeAbrir() ||
      this.abriendo() ||
      !this.visibles().some(({ movimiento }) => movimiento.id === id)
    )
      return;

    const vigente = () =>
      !this.destruccion.destroyed &&
      this.store.organization()?.id === organizacion &&
      this.puedeAbrir() &&
      this.seleccion() === seleccion &&
      this.store.inspector() === inspector &&
      this.filasDeTabla().some(({ movimiento }) => movimiento.id === id);

    this.abriendo.set(id);
    try {
      if (!this.store.movimiento(id)) {
        const movimiento = await firstValueFrom(this.api.movement(id));
        if (!vigente()) return;
        if (movimiento.id !== id) throw new Error();
        this.store.recordarMovimientos([toMovement(this.i18n, this.store.kindCatalog(), movimiento)]);
      }
      if (vigente()) this.store.inspect('movement', id);
    } catch {
      if (vigente()) this.store.toast.set(this.i18n.t('table.error.title'));
    } finally {
      if (!this.destruccion.destroyed) this.abriendo.set(null);
    }
  }

  private comprende(m: Movement, ids: ReadonlyMap<string, string | null> | null): boolean {
    const s = this.seleccion();
    if (s.tipo === 'periodo') return true;
    if (s.tipo === 'dia') return m.date.slice(0, 10) === s.clave;
    if (!esEconomico(m)) return false;
    switch (s.tipo) {
      case 'mes':
        return m.date.slice(0, 7) === s.clave;
      case 'categoria':
        return (
          esGasto(m) &&
          (s.idCategoria === undefined
            ? m.category === s.clave
            : ids?.has(m.id) === true &&
              ids.get(m.id) === s.idCategoria &&
              (s.idCategoria !== null || m.category === s.clave))
        );
      case 'recurrencia':
        return esGasto(m) && m.recurrenceId === s.clave;
    }
  }

  private ordenar(
    movimientos: readonly Movement[],
    originales: ReturnType<ReportsFachada['reportApiMovements']>,
  ): Movement[] {
    const ids = originales ? new Map(originales.map((m) => [m.id, m.links.category ?? null])) : null;
    return movimientos
      .filter((m) => this.comprende(m, ids))
      .sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  }

  protected readonly conComparacion = computed(() => {
    const s = this.seleccion();
    if ((s.tipo !== 'categoria' && s.tipo !== 'recurrencia') || !s.comparar) return false;
    return (s.adicional ? this.f.comparacionAdicional() : this.f.comparacion())?.estado === 'lista';
  });
  protected readonly filas = computed(() =>
    this.f.can(this.f.P.movimientos.ver) ? this.ordenar(this.f.reportMovements(), this.f.reportApiMovements()) : [],
  );
  private readonly anteriores = computed(() =>
    this.conComparacion() && this.f.can(this.f.P.movimientos.ver) ? this.ordenarDeReferencia() : [],
  );
  private ordenarDeReferencia(): Movement[] {
    const seleccion = this.seleccion();
    const adicional = (seleccion.tipo === 'categoria' || seleccion.tipo === 'recurrencia') && seleccion.adicional;
    return adicional
      ? this.ordenar(this.f.movimientosDeComparacionAdicional(), this.f.movimientosApiDeComparacionAdicional())
      : this.ordenar(this.f.movimientosDeComparacion(), this.f.movimientosApiDeComparacion());
  }
  protected readonly filasDeTabla = computed(() => [
    ...this.filas().map((movimiento) => ({ movimiento, anterior: false })),
    ...this.anteriores().map((movimiento) => ({ movimiento, anterior: true })),
  ]);
  protected readonly ingresos = computed(() => this.filas().reduce((total, m) => total + montoDeIngreso(m), 0));
  protected readonly gastos = computed(() => this.filas().reduce((total, m) => total + montoDeGasto(m), 0));
  protected readonly gastosAnteriores = computed(() =>
    this.anteriores().reduce((total, m) => total + montoDeGasto(m), 0),
  );
  protected readonly pagina = linkedSignal({ source: this.filasDeTabla, computation: () => 0 });
  protected readonly paginas = computed(() => Math.ceil(this.filasDeTabla().length / 10));
  protected readonly visibles = computed(() => this.filasDeTabla().slice(this.pagina() * 10, this.pagina() * 10 + 10));
}
