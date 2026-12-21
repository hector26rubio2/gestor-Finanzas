import { Component, computed, inject, input, output } from '@angular/core';
import { I18nService } from '@core/i18n';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { ReportsFachada } from '../../reports.fachada';
import type { Rango } from '@shared/historia';
import type { ComparacionDeReporte } from '../../dominio/comparacion-de-periodos';
import type { SeleccionDeResumen } from './trazabilidad-de-resumen';

@Component({
  selector: 'fin-comparacion-de-resumen',
  imports: [HlmTooltip, HlmButton],
  host: { class: 'block min-w-0', 'data-slot': 'comparacion-resumen' },
  styles: [
    `
      .encabezado-plegable {
        list-style: none;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
      }
      .encabezado-plegable::-webkit-details-marker {
        display: none;
      }
      .flecha-plegable {
        inline-size: 0.5rem;
        block-size: 0.5rem;
        flex: none;
        border: solid currentColor;
        border-width: 0 2px 2px 0;
        margin-inline: 0.25rem;
        transform: rotate(-45deg);
      }
      details[open] > summary > .flecha-plegable {
        transform: rotate(45deg);
      }
    `,
  ],
  template: `
    @if (resultado(); as comparacion) {
      <details open class="min-w-0 rounded-xl border border-border bg-card p-3" data-slot="comparacion-plegable">
        <summary
          class="encabezado-plegable min-h-8 cursor-pointer rounded-md px-1 py-1 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-ring"
        >
          <h2>
            {{ i18n.t('reports.comparison.title') }}
            <span class="text-xs text-muted-foreground"
              >· {{ i18n.t(adicional() ? 'reports.compare.referenceB' : 'reports.compare.referenceA') }}</span
            >
          </h2>
          <span class="flecha-plegable" data-slot="flecha-plegable" aria-hidden="true"></span>
        </summary>
        <div class="mt-2 flex flex-wrap gap-2" data-slot="etiquetas-de-comparacion">
          <span class="rounded-md border border-border bg-muted/60 px-2 py-1 text-xs">
            <strong>{{ i18n.t('reports.compare.base') }}:</strong>
            <span class="tabular-nums"> {{ rangoBase().start }} – {{ rangoBase().end }}</span>
          </span>
          <span class="rounded-md border border-primary/25 bg-primary/10 px-2 py-1 text-xs">
            <strong>{{ i18n.t(adicional() ? 'reports.compare.referenceB' : 'reports.compare.referenceA') }}:</strong>
            <span class="tabular-nums"> {{ comparacion.periodo.start }} – {{ comparacion.periodo.end }}</span>
          </span>
        </div>
        @if (comparacion.estado === 'lista') {
          <div class="my-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] gap-2">
            @for (tarjeta of filas(); track tarjeta.clave) {
              @if (tarjeta.clave === 'ingresos' || tarjeta.clave === 'gastos' || tarjeta.clave === 'neto') {
                <article class="min-w-0 rounded-lg border border-border bg-muted/40 p-3">
                  <h3 class="text-xs font-semibold text-muted-foreground">{{ tarjeta.etiqueta }}</h3>
                  <strong class="block text-base tabular-nums">{{ f.dinero(tarjeta.actual) }}</strong>
                  <div class="mt-1 flex flex-wrap items-center gap-1 text-xs">
                    <span class="tabular-nums text-muted-foreground"
                      >{{ i18n.t(adicional() ? 'reports.compare.referenceB' : 'reports.compare.referenceA') }}
                      {{ f.dinero(tarjeta.anterior) }}</span
                    >
                    <span class="rounded-md bg-primary/10 px-1.5 py-0.5 font-semibold tabular-nums">
                      {{ tarjeta.diferencia > 0 ? '+' : '' }}{{ f.dinero(tarjeta.diferencia) }}
                      @if (tarjeta.porcentaje !== null) {
                        ({{ porcentaje(tarjeta.porcentaje) }})
                      }
                    </span>
                  </div>
                </article>
              }
            }
          </div>

          <div class="min-w-0 overflow-x-auto">
            <table class="w-full text-xs tabular-nums">
              <caption class="sr-only">
                {{
                  i18n.t('reports.comparison.title')
                }}
              </caption>
              <thead class="text-left text-muted-foreground">
                <tr>
                  <th scope="col" class="py-2">{{ i18n.t('reports.comparison.column.indicator') }}</th>
                  <th scope="col" class="px-1 py-2 text-end">{{ i18n.t('reports.compare.base') }}</th>
                  <th scope="col" class="px-1 py-2 text-end">
                    {{ i18n.t(adicional() ? 'reports.compare.referenceB' : 'reports.compare.referenceA') }}
                  </th>
                  <th scope="col" class="py-2 text-end">{{ i18n.t('reports.comparison.column.difference') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (fila of filas(); track fila.clave; let i = $index) {
                  @if (fila.grupo !== 'totales' && (!i || filas()[i - 1].grupo !== fila.grupo)) {
                    <tr class="border-t border-border bg-muted/30">
                      <th colspan="4" scope="colgroup" class="p-2 text-start font-semibold">
                        {{ i18n.t('reports.comparison.' + fila.grupo) }}
                      </th>
                    </tr>
                  }
                  <tr class="border-t border-border">
                    <th scope="row" class="p-1 py-2 text-start font-medium">
                      @if (fila.detalle; as seleccion) {
                        <button
                          type="button"
                          hlmBtn
                          variant="link"
                          size="sm"
                          class="min-h-8 cursor-pointer px-0 text-start"
                          (click)="detalleElegido.emit(seleccion)"
                        >
                          {{ fila.etiqueta }}
                        </button>
                      } @else {
                        {{ fila.etiqueta }}
                      }
                    </th>
                    <td class="p-1 text-end">{{ f.dinero(fila.actual) }}</td>
                    <td class="p-1 text-end">{{ f.dinero(fila.anterior) }}</td>
                    <td class="py-2 text-end">
                      <strong>{{ f.dinero(fila.diferencia) }}</strong>
                      @if (fila.porcentaje !== null) {
                        <span class="block text-muted-foreground">{{ porcentaje(fila.porcentaje) }}</span>
                      } @else {
                        <span
                          class="block text-muted-foreground"
                          [hlmTooltip]="i18n.t('reports.comparison.noBase')"
                          tabindex="0"
                          [attr.aria-label]="i18n.t('reports.comparison.noBase')"
                          >—</span
                        >
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          @if (comparacion.mesesDeRecurrencias.length) {
            <details
              class="mt-2 min-w-0 overflow-x-auto rounded-lg border border-border px-2"
              data-slot="variacion-recurrentes-plegable"
            >
              <summary
                class="encabezado-plegable min-h-8 cursor-pointer rounded-md py-1 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-ring"
              >
                {{ i18n.t('reports.comparison.recurringChanges') }}
                <span class="flecha-plegable" data-slot="flecha-plegable" aria-hidden="true"></span>
              </summary>
              <table class="w-full min-w-0 text-xs tabular-nums">
                <caption class="sr-only">
                  {{
                    i18n.t('reports.comparison.recurringChanges')
                  }}
                </caption>
                <thead class="text-left text-muted-foreground">
                  <tr>
                    <th scope="col" class="p-1">{{ i18n.t('reports.csv.month') }}</th>
                    <th scope="col" class="p-1">{{ i18n.t('reports.comparison.recurring') }}</th>
                    <th scope="col" class="p-1">{{ i18n.t('reports.comparison.unlinked') }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (fila of comparacion.mesesDeRecurrencias; track fila.mesActual) {
                    <tr class="border-t border-border">
                      <th scope="row" class="p-1 text-start whitespace-nowrap">
                        {{ fila.mesActual }} / {{ fila.mesAnterior }}
                      </th>
                      <td class="p-1">
                        <span>{{ f.dinero(fila.recurrente.actual) }} / {{ f.dinero(fila.recurrente.anterior) }}</span
                        ><strong class="block"
                          >{{ f.dinero(fila.recurrente.diferencia) }}
                          @if (fila.recurrente.porcentaje !== null) {
                            ({{ porcentaje(fila.recurrente.porcentaje) }})
                          }
                        </strong>
                      </td>
                      <td class="p-1">
                        <span>{{ f.dinero(fila.sinVinculo.actual) }} / {{ f.dinero(fila.sinVinculo.anterior) }}</span
                        ><strong class="block"
                          >{{ f.dinero(fila.sinVinculo.diferencia) }}
                          @if (fila.sinVinculo.porcentaje !== null) {
                            ({{ porcentaje(fila.sinVinculo.porcentaje) }})
                          }
                        </strong>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </details>
          }
        } @else {
          <p class="text-sm text-muted-foreground" role="status">
            {{ i18n.t('reports.comparison.status.' + comparacion.estado) }}
          </p>
          @if (comparacion.estado === 'error') {
            <button
              hlmBtn
              type="button"
              variant="outline"
              size="sm"
              class="mt-2"
              (click)="f.reintentarComparacion(adicional())"
            >
              {{ i18n.t('reports.comparison.retry') }}
            </button>
          }
        }
      </details>
    }
  `,
})
export class ComparacionDeResumenComponent {
  protected readonly f = inject(ReportsFachada);
  protected readonly i18n = inject(I18nService);
  readonly adicional = input(false);
  readonly fijada = input<ComparacionDeReporte | null>(null);
  readonly baseFijada = input<Rango | null>(null);
  protected readonly rangoBase = computed(() => this.baseFijada() ?? this.f.rangoDelReporte());
  protected readonly resultado = computed(
    () => this.fijada() ?? (this.adicional() ? this.f.comparacionAdicional() : this.f.comparacion()),
  );
  readonly detalleElegido = output<SeleccionDeResumen>();

  protected readonly filas = computed(() => {
    const c = this.resultado();
    if (!c || c.estado !== 'lista') return [];
    const conceptos = [
      { clave: 'ingresos', etiqueta: this.i18n.t('reports.legend.income'), valor: c.ingresos },
      { clave: 'gastos', etiqueta: this.i18n.t('reports.legend.expense'), valor: c.gastos },
      { clave: 'neto', etiqueta: this.i18n.t('reports.kpi.net.label'), valor: c.neto },
      { clave: 'recurrente', etiqueta: this.i18n.t('reports.comparison.recurring'), valor: c.recurrente },
      { clave: 'sin-vinculo', etiqueta: this.i18n.t('reports.comparison.unlinked'), valor: c.sinVinculo },
    ];
    const puedeAbrir = !this.fijada() && this.f.can(this.f.P.movimientos.ver);
    return [
      ...conceptos.flatMap((item) =>
        item.valor
          ? [{ ...item.valor, clave: item.clave, etiqueta: item.etiqueta, detalle: null, grupo: 'totales' }]
          : [],
      ),
      ...(['increases', 'decreases'] as const).flatMap((grupo) =>
        c.categorias
          .filter((item) => (grupo === 'increases' ? item.diferencia > 0 : item.diferencia < 0))
          .slice(0, 3)
          .map((item) => ({
            ...item,
            clave: 'cat:' + (item.id ?? item.nombre),
            etiqueta: item.nombre,
            detalle: puedeAbrir
              ? {
                  tipo: 'categoria' as const,
                  clave: item.nombre,
                  etiqueta: item.nombre,
                  comparar: true,
                  adicional: this.adicional(),
                  idCategoria: item.id,
                }
              : null,
            grupo,
          })),
      ),
      ...c.recurrencias
        .filter((item) => item.diferencia !== 0)
        .slice(0, 4)
        .map((item) => ({
          ...item,
          clave: 'rec:' + item.id,
          etiqueta: item.nombre,
          detalle: puedeAbrir
            ? {
                tipo: 'recurrencia' as const,
                clave: item.id,
                etiqueta: item.nombre,
                comparar: true,
                adicional: this.adicional(),
              }
            : null,
          grupo: 'recurringChanges',
        })),
    ];
  });
  protected porcentaje(valor: number): string {
    return new Intl.NumberFormat(undefined, {
      style: 'percent',
      maximumFractionDigits: 1,
      signDisplay: 'exceptZero',
    }).format(valor / 100);
  }
}
