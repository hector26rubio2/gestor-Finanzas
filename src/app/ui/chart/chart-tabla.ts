import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { Component, computed, inject, input, signal } from '@angular/core';
import { filasOcultas, filasVisibles } from './filas-visibles';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { I18nService } from '@core/i18n';
import type { TablaAlternativa } from './tabla-alternativa';

@Component({
  selector: 'fin-chart-tabla',
  imports: [HlmTooltip, HlmTableImports],
  host: {
    class: 'block min-h-0 min-w-0 rounded-md focus-visible:outline-2 focus-visible:-outline-offset-2',
    '[class.overflow-auto]': '!compacta()',
    '[attr.role]': 'filas().length ? "region" : null',
    '[attr.tabindex]': 'filas().length ? 0 : null',
    '[attr.aria-label]': 'filas().length ? titulo() : null',
  },
  template: `
    @if (filas().length) {
      <table hlmTable class="text-xs" [class.table-fixed]="compacta()">
        <caption class="sr-only">
          {{
            titulo()
          }}
        </caption>
        <thead hlmTHead>
          <tr hlmTr>
            @for (columna of columnas(); track $index) {
              <th hlmTh scope="col" class="px-1">{{ columna }}</th>
            }
            <th hlmTh scope="col" class="px-1 text-end" [class.w-[6.25rem]]="compacta()">
              {{ i18n.t('chart.table.value') }}
            </th>
            <th hlmTh scope="col" class="px-1 text-end" [class.w-11]="compacta()">
              @if (compacta()) {
                <span class="sr-only">{{ i18n.t('chart.table.share') }}</span>
                <span aria-hidden="true">{{ i18n.t('chart.table.shareShort') }}</span>
              } @else {
                {{ i18n.t('chart.table.share') }}
              }
            </th>
          </tr>
        </thead>
        <tbody hlmTBody>
          @for (fila of visibles(); track $index) {
            <tr hlmTr>
              @for (nombre of fila.nombres; track $index) {
                <td
                  hlmTd
                  class="px-1 whitespace-normal"
                  [class]="compacta() ? 'hyphens-auto break-words [overflow-wrap:anywhere]' : ''"
                >
                  @if (compacta()) {
                    <span class="block whitespace-normal [overflow-wrap:anywhere]" tabindex="0" [hlmTooltip]="nombre">{{
                      nombre
                    }}</span>
                  } @else {
                    {{ nombre }}
                  }
                </td>
              }
              <td hlmTd class="px-1 text-end tabular-nums">{{ fila.valor }}</td>
              <td hlmTd class="px-1 text-end tabular-nums">{{ fila.participacion }}</td>
            </tr>
          }
        </tbody>
      </table>
      @if (ocultas() > 0 || expandida()) {
        <button
          type="button"
          data-slot="ver-todas"
          class="mt-1 min-h-11 w-full rounded-md text-sm font-medium text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          [attr.aria-expanded]="expandida()"
          (click)="expandida.set(!expandida())"
        >
          {{ expandida() ? i18n.t('chart.table.showLess') : i18n.t('chart.table.viewAll', { count: filas().length }) }}
        </button>
      }
    } @else {
      <p class="py-6 text-center text-sm text-muted-foreground">{{ i18n.t('chart.table.empty') }}</p>
    }
  `,
})
export class ChartTablaComponent {
  readonly tabla = input.required<TablaAlternativa>();
  readonly titulo = input.required<string>();
  readonly compacta = input(false);
  protected readonly expandida = signal(false);
  protected readonly visibles = computed(() =>
    this.compacta() ? filasVisibles(this.filas(), this.expandida()) : this.filas(),
  );
  protected readonly ocultas = computed(() =>
    this.compacta() ? filasOcultas(this.filas().length, this.expandida()) : 0,
  );
  protected readonly i18n = inject(I18nService);

  protected readonly columnas = computed(() => {
    const tabla = this.tabla();
    return 'concepto' in tabla
      ? [tabla.concepto]
      : [this.i18n.t('chart.table.source'), this.i18n.t('chart.table.target')];
  });

  protected readonly filas = computed(() => {
    const tabla = this.tabla();
    const filas =
      'concepto' in tabla
        ? tabla.filas.map((fila) => ({ nombres: [fila.nombre], valor: fila.valor }))
        : tabla.filas.map((fila) => ({ nombres: [fila.origen, fila.destino], valor: fila.valor }));
    const total = filas.reduce((suma, fila) => suma + Math.abs(fila.valor), 0);
    const porcentaje = new Intl.NumberFormat(tabla.locale, { style: 'percent', maximumFractionDigits: 1 });
    return filas.map((fila) => ({
      nombres: fila.nombres,
      valor: tabla.formato(fila.valor),
      participacion: porcentaje.format(total ? Math.abs(fila.valor) / total : 0),
    }));
  });
}
