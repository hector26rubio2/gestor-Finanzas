import { Component, computed, inject, output } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { IconComponent } from '@ui/icon';
import { ReportsFachada } from '../../reports.fachada';
import type { SeleccionDeResumen } from '../detalle-de-reportes/trazabilidad-de-resumen';

@Component({
  selector: 'fin-detalle-por-mes',
  imports: [HlmButton, IconComponent],
  host: { class: 'block min-w-0', 'data-slot': 'detalle-por-mes' },
  template: `
    <section class="min-w-0 rounded-card bg-card p-4 shadow-card">
      <header class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="text-base font-bold">{{ f.i18n.t('reports.monthly.title') }}</h2>
        <button
          hlmBtn
          variant="ghost"
          type="button"
          class="min-h-11 rounded-xl text-primary"
          (click)="f.elegirSeccion('explorer')"
        >
          {{ f.i18n.t('reports.monthly.explore') }}<fin-icon name="next" />
        </button>
      </header>
      <div class="overflow-x-auto" tabindex="0" role="region" [attr.aria-label]="f.i18n.t('reports.monthly.title')">
        <table class="w-full text-sm tabular-nums">
          <thead class="text-muted-foreground">
            <tr>
              <th scope="col" class="px-2 py-2.5 text-start font-medium">{{ f.i18n.t('reports.csv.month') }}</th>
              <th scope="col" class="px-2 py-2.5 text-end font-medium">{{ f.i18n.t('reports.csv.income') }}</th>
              <th scope="col" class="px-2 py-2.5 text-end font-medium">{{ f.i18n.t('reports.csv.expense') }}</th>
              <th scope="col" class="px-2 py-2.5 text-end font-medium">{{ f.i18n.t('reports.csv.net') }}</th>
            </tr>
          </thead>
          <tbody>
            @for (fila of filas(); track fila.key) {
              <tr class="border-t border-border whitespace-nowrap" [attr.data-mes]="fila.key">
                <th scope="row" class="px-2 text-start font-semibold">
                  @if (trazable()) {
                    <button
                      hlmBtn
                      variant="link"
                      type="button"
                      class="min-h-11 px-0 font-semibold text-foreground"
                      (click)="detalleElegido.emit({ tipo: 'mes', clave: fila.key, etiqueta: fila.nombre })"
                    >
                      {{ fila.nombre }}
                    </button>
                  } @else {
                    <span class="flex min-h-11 items-center">{{ fila.nombre }}</span>
                  }
                </th>
                <td class="px-2 text-end font-medium text-success">{{ f.conSigno(fila.income) }}</td>
                <td class="px-2 text-end font-medium text-destructive">{{ f.conSigno(-fila.expense) }}</td>
                <td class="px-2 text-end font-semibold" [class]="fila.net < 0 ? 'text-destructive' : 'text-success'">
                  {{ f.conSigno(fila.net) }}
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </section>
  `,
})
export class DetallePorMesComponent {
  protected readonly f = inject(ReportsFachada);
  readonly detalleElegido = output<SeleccionDeResumen>();
  protected readonly trazable = computed(() => this.f.can(this.f.P.movimientos.ver));
  protected readonly filas = computed(() => {
    const formato = new Intl.DateTimeFormat(this.f.locale(), { month: 'short', year: 'numeric', timeZone: 'UTC' });
    return this.f
      .reportSeries()
      .map((fila) => ({ ...fila, nombre: formato.format(new Date(`${fila.key}-01T00:00:00Z`)) }))
      .reverse();
  });
}
