import { Component, inject, input } from '@angular/core';
import { BarraDeAvanceComponent } from '@ui/barra-de-avance';
import { PanelSeccionComponent } from '@ui/panel-derecho';
import { MovementsFachada } from '../../../movements.fachada';

@Component({
  selector: 'app-movimientos-resumen-del-periodo',
  imports: [BarraDeAvanceComponent, PanelSeccionComponent],
  host: { class: 'contents' },
  template: `
    @if (conResumen()) {
      <fin-panel-seccion [titulo]="f.i18n.t('movements.panel.label')" icono="movements">
        <dl class="grid grid-cols-1! gap-x-0! divide-y divide-border" data-slot="resumen-del-periodo">
          <div class="flex items-baseline justify-between gap-3 py-2">
            <dt class="text-sm text-muted-foreground">{{ f.i18n.t('movements.kpi.summary.income') }}</dt>
            <dd class="truncate font-semibold text-success tabular-nums">{{ f.dinero(f.ingresosMostrados()) }}</dd>
          </div>
          <div class="flex items-baseline justify-between gap-3 py-2">
            <dt class="text-sm text-muted-foreground">{{ f.i18n.t('movements.kpi.summary.expense') }}</dt>
            <dd class="truncate font-semibold text-destructive tabular-nums">
              {{ f.dinero(f.gastosMostrados()) }}
            </dd>
          </div>
          <div class="flex items-baseline justify-between gap-3 py-2">
            <dt class="text-sm font-medium text-foreground">{{ f.i18n.t('movements.kpi.summary.net') }}</dt>
            <dd class="truncate font-semibold tabular-nums">{{ f.dinero(f.netoMostrado()) }}</dd>
          </div>
        </dl>
      </fin-panel-seccion>
    }
    <fin-panel-seccion [titulo]="f.i18n.t('movements.panel.topCategories')" icono="portfolio">
      @if (!f.categoriasDelPanel().length) {
        <p class="text-sm text-muted-foreground">{{ f.i18n.t('movements.panel.noCategories') }}</p>
      } @else {
        <ul class="grid gap-3" data-slot="categorias-principales">
          @for (fila of f.categoriasDelPanel(); track fila.category) {
            <li class="grid gap-1.5">
              <div class="flex items-baseline justify-between gap-3 text-xs">
                <span class="min-w-0 truncate text-sm font-medium">{{ fila.category }}</span>
                <span class="shrink-0 tabular-nums text-muted-foreground"
                  ><b class="text-foreground">{{ f.dinero(fila.amount) }}</b> · {{ fila.percent }} %</span
                >
              </div>
              <fin-barra-de-avance
                grosor="fina"
                nivel="acento"
                [porcentaje]="fila.percent"
                [etiqueta]="fila.category"
              />
            </li>
          }
        </ul>
        <p class="mt-3 text-xs text-muted-foreground">{{ f.i18n.t('movements.panel.pageNote') }}</p>
      }
    </fin-panel-seccion>
    @if (conIndicadores()) {
      <fin-panel-seccion [titulo]="f.i18n.t('movements.panel.indicators')" icono="trendUp">
        <dl
          class="grid grid-cols-1! gap-x-0! gap-y-2! divide-y divide-border text-sm"
          data-slot="indicadores-del-periodo"
        >
          <div class="flex items-baseline justify-between gap-3 py-2 first:pt-0 last:pb-0">
            <dt class="min-w-0 text-muted-foreground">{{ f.i18n.t('movements.kpi.savings.label') }}</dt>
            <dd class="shrink-0 text-end font-semibold whitespace-nowrap tabular-nums">
              {{ f.tasaDeAhorroMostrada() }}
            </dd>
          </div>
          <div class="flex items-baseline justify-between gap-3 py-2 first:pt-0 last:pb-0">
            <dt class="min-w-0 text-muted-foreground">{{ f.i18n.t('movements.kpi.records.label') }}</dt>
            <dd class="shrink-0 text-end font-semibold whitespace-nowrap tabular-nums">
              {{ f.numero(f.registrosMostrados()) }}
            </dd>
          </div>
          <div class="flex items-baseline justify-between gap-3 py-2 first:pt-0 last:pb-0">
            <dt class="min-w-0 text-muted-foreground">{{ f.i18n.t('movements.kpi.recurring.label') }}</dt>
            <dd class="shrink-0 text-end font-semibold whitespace-nowrap tabular-nums">{{ f.recurringExpenses() }}</dd>
          </div>
          @let deuda = f.longestDebt();
          <div class="flex items-baseline justify-between gap-3 py-2 first:pt-0 last:pb-0">
            <dt class="min-w-0 text-muted-foreground">{{ f.i18n.t('movements.kpi.installments.label') }}</dt>
            <dd class="shrink-0 text-end font-semibold whitespace-nowrap">
              {{
                deuda
                  ? f.i18n.t('movements.kpi.installments.value', { count: deuda.remaining })
                  : f.i18n.t('movements.kpi.none')
              }}
            </dd>
          </div>
          @let principal = f.topCategory();
          <div class="flex items-baseline justify-between gap-3 py-2 first:pt-0 last:pb-0">
            <dt class="min-w-0 text-muted-foreground">{{ f.i18n.t('movements.kpi.topCategory.label') }}</dt>
            <dd class="min-w-0 truncate text-end font-semibold">
              {{ principal ? principal.category : f.i18n.t('movements.kpi.none') }}
            </dd>
          </div>
        </dl>
      </fin-panel-seccion>
    }
  `,
})
export class MovimientosResumenDelPeriodoComponent {
  protected readonly f = inject(MovementsFachada);
  readonly conIndicadores = input(false);
  readonly conResumen = input(true);
}
