import { Component, inject } from '@angular/core';
import { BarraDeAvanceComponent } from '@ui/barra-de-avance';
import { MovimientosFachada } from '../movimientos-fachada';

@Component({
  selector: 'app-movimientos-tableta-resumen',
  imports: [BarraDeAvanceComponent],
  host: { class: 'grid min-w-0 gap-6', 'data-slot': 'tableta-resumen-del-periodo' },
  template: `
    <h2 class="text-lg font-semibold">{{ f.i18n.t('movements.panel.label') }}</h2>
    <dl class="grid gap-4" data-slot="resumen-del-periodo">
      <div class="grid gap-0.5">
        <dt class="text-sm text-muted-foreground">{{ f.i18n.t('movements.kpi.summary.net') }}</dt>
        <dd class="text-3xl font-bold tabular-nums">{{ f.store.money(f.netoMostrado()) }}</dd>
      </div>
      <div class="grid grid-cols-2 gap-4">
        <div class="grid gap-0.5 rounded-xl bg-success-soft p-3">
          <dt class="text-sm text-muted-foreground">{{ f.i18n.t('movements.kpi.summary.income') }}</dt>
          <dd class="text-base font-bold text-success tabular-nums">{{ f.store.money(f.ingresosMostrados()) }}</dd>
        </div>
        <div class="grid gap-0.5 rounded-xl bg-danger-soft p-3">
          <dt class="text-sm text-muted-foreground">{{ f.i18n.t('movements.kpi.summary.expense') }}</dt>
          <dd class="text-base font-bold text-destructive tabular-nums">{{ f.store.money(f.gastosMostrados()) }}</dd>
        </div>
      </div>
    </dl>
    <section class="grid gap-3" [attr.aria-label]="f.i18n.t('movements.panel.topCategories')">
      <h3 class="text-sm font-semibold">{{ f.i18n.t('movements.panel.topCategories') }}</h3>
      @if (!f.categoriasDelPanel().length) {
        <p class="text-sm text-muted-foreground">{{ f.i18n.t('movements.panel.noCategories') }}</p>
      } @else {
        <ul class="grid gap-3.5" data-slot="categorias-principales">
          @for (fila of f.categoriasDelPanel(); track fila.category) {
            <li class="grid gap-1.5">
              <div class="flex items-baseline justify-between gap-3">
                <span class="min-w-0 truncate text-base font-medium">{{ fila.category }}</span>
                <span class="shrink-0 text-sm text-muted-foreground tabular-nums"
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
      }
    </section>
  `,
})
export class MovimientosTabletaResumenComponent {
  protected readonly f = inject(MovimientosFachada);
}
