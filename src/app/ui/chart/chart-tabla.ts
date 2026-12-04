import { Component, computed, inject, input } from '@angular/core';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { I18nService } from '@core/i18n';
import type { TablaDeEnlaces } from './tabla-alternativa';

@Component({
  selector: 'fin-chart-tabla',
  imports: [HlmTableImports],
  host: {
    class: 'block min-h-0 min-w-0 overflow-auto rounded-md focus-visible:outline-2 focus-visible:-outline-offset-2',
    '[attr.role]': 'filas().length ? "region" : null',
    '[attr.tabindex]': 'filas().length ? 0 : null',
    '[attr.aria-label]': 'filas().length ? titulo() : null',
  },
  template: `
    @if (filas().length) {
      <table hlmTable class="text-xs">
        <caption class="sr-only">
          {{
            titulo()
          }}
        </caption>
        <thead hlmTHead>
          <tr hlmTr>
            <th hlmTh scope="col" class="px-1">{{ i18n.t('chart.table.source') }}</th>
            <th hlmTh scope="col" class="px-1">{{ i18n.t('chart.table.target') }}</th>
            <th hlmTh scope="col" class="px-1 text-end">{{ i18n.t('chart.table.value') }}</th>
            <th hlmTh scope="col" class="px-1 text-end">{{ i18n.t('chart.table.share') }}</th>
          </tr>
        </thead>
        <tbody hlmTBody>
          @for (fila of filas(); track $index) {
            <tr hlmTr>
              <td hlmTd class="px-1 whitespace-normal">{{ fila.origen }}</td>
              <td hlmTd class="px-1 whitespace-normal">{{ fila.destino }}</td>
              <td hlmTd class="px-1 text-end tabular-nums">{{ fila.valor }}</td>
              <td hlmTd class="px-1 text-end tabular-nums">{{ fila.participacion }}</td>
            </tr>
          }
        </tbody>
      </table>
    } @else {
      <p class="py-6 text-center text-sm text-muted-foreground">{{ i18n.t('chart.table.empty') }}</p>
    }
  `,
})
export class ChartTablaComponent {
  readonly tabla = input.required<TablaDeEnlaces>();
  readonly titulo = input.required<string>();
  protected readonly i18n = inject(I18nService);

  protected readonly filas = computed(() => {
    const { filas, formato, locale } = this.tabla();
    const total = filas.reduce((suma, fila) => suma + fila.valor, 0);
    const porcentaje = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 });
    return filas.map((fila) => ({
      origen: fila.origen,
      destino: fila.destino,
      valor: formato(fila.valor),
      participacion: porcentaje.format(fila.valor / total),
    }));
  });
}
