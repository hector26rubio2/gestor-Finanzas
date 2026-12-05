import { Component, inject, input } from '@angular/core';
import { BarraDeAvanceComponent } from '@ui/barra-de-avance';
import { PanelSeccionComponent } from '@ui/panel-derecho';
import { MovimientosFachada } from '../movimientos-fachada';

@Component({
  selector: 'app-movimientos-resumen-del-periodo',
  imports: [BarraDeAvanceComponent, PanelSeccionComponent],
  host: { class: 'contents' },
  template: `
    <fin-panel-seccion [titulo]="f.i18n.t('movements.panel.label')" icono="movements">
      <dl class="grid gap-2" data-slot="resumen-del-periodo">
        <div class="flex items-baseline justify-between gap-3 rounded-xl bg-success-soft px-3 py-2.5">
          <dt class="text-xs font-semibold text-success">{{ f.i18n.t('movements.kpi.summary.income') }}</dt>
          <dd class="truncate font-bold text-success tabular-nums">{{ f.store.money(f.ingresosMostrados()) }}</dd>
        </div>
        <div class="flex items-baseline justify-between gap-3 rounded-xl bg-danger-soft px-3 py-2.5">
          <dt class="text-xs font-semibold text-destructive">{{ f.i18n.t('movements.kpi.summary.expense') }}</dt>
          <dd class="truncate font-bold text-destructive tabular-nums">{{ f.store.money(f.gastosMostrados()) }}</dd>
        </div>
        <div class="flex items-baseline justify-between gap-3 rounded-xl bg-accent px-3 py-2.5">
          <dt class="text-xs font-semibold text-primary">{{ f.i18n.t('movements.kpi.summary.net') }}</dt>
          <dd class="truncate font-bold tabular-nums">{{ f.store.money(f.netoMostrado()) }}</dd>
        </div>
      </dl>
    </fin-panel-seccion>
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
                  ><b class="text-foreground">{{ f.store.money(fila.amount) }}</b> · {{ fila.percent }} %</span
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
        <dl class="grid gap-2 text-sm" data-slot="indicadores-del-periodo">
          <div class="flex justify-between gap-3">
            <dt class="text-muted-foreground">{{ f.i18n.t('movements.kpi.savings.label') }}</dt>
            <dd class="font-semibold tabular-nums">{{ f.tasaDeAhorroMostrada() }}</dd>
          </div>
          <div class="flex justify-between gap-3">
            <dt class="text-muted-foreground">{{ f.i18n.t('movements.kpi.records.label') }}</dt>
            <dd class="font-semibold tabular-nums">{{ f.store.number(f.registrosMostrados()) }}</dd>
          </div>
          <div class="flex justify-between gap-3">
            <dt class="text-muted-foreground">{{ f.i18n.t('movements.kpi.recurring.label') }}</dt>
            <dd class="font-semibold tabular-nums">{{ f.recurringExpenses() }}</dd>
          </div>
          @let deuda = f.longestDebt();
          <div class="flex justify-between gap-3">
            <dt class="text-muted-foreground">{{ f.i18n.t('movements.kpi.installments.label') }}</dt>
            <dd class="font-semibold">
              {{
                deuda
                  ? f.i18n.t('movements.kpi.installments.value', { count: deuda.remaining })
                  : f.i18n.t('movements.kpi.none')
              }}
            </dd>
          </div>
          @let principal = f.topCategory();
          <div class="flex justify-between gap-3">
            <dt class="text-muted-foreground">{{ f.i18n.t('movements.kpi.topCategory.label') }}</dt>
            <dd class="truncate font-semibold">
              {{ principal ? principal.category : f.i18n.t('movements.kpi.none') }}
            </dd>
          </div>
        </dl>
      </fin-panel-seccion>
    }
  `,
})
export class MovimientosResumenDelPeriodoComponent {
  protected readonly f = inject(MovimientosFachada);
  readonly conIndicadores = input(false);
}
