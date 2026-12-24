import { Component, computed, inject, input } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { BarraDeAvanceComponent } from '@ui/barra-de-avance';
import { IconComponent } from '@ui/icon';
import { MovementsFachada } from '../../movements.fachada';

@Component({
  selector: 'app-movimientos-resumen',
  imports: [BarraDeAvanceComponent, HlmButton, HlmSheetImports, IconComponent],
  host: {
    class: 'flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3',
    'data-slot': 'resumen-de-movimientos',
  },
  template: `
    <dl
      class="grid min-w-0 flex-[1_1_16rem] grid-cols-3 gap-4"
      data-slot="resumen-del-periodo"
      data-testid="movimientos-kpis-resumen"
      [attr.aria-label]="f.i18n.t('movements.kpi.summary.label')"
    >
      @for (cifra of cifras(); track cifra.etiqueta) {
        <div class="@container min-w-0">
          <dt class="text-xs text-muted-foreground">{{ cifra.etiqueta }}</dt>
          <dd
            class="text-[clamp(0.75rem,11cqi,1.125rem)] leading-snug font-bold whitespace-nowrap tabular-nums"
            [class]="cifra.color"
          >
            {{ cifra.valor }}
          </dd>
        </div>
      }
    </dl>
    <ng-content />
    @if (conCategorias()) {
      <hlm-sheet side="right">
        <button
          hlmSheetTrigger
          hlmBtn
          variant="ghost"
          type="button"
          class="min-h-11 shrink-0 gap-1 rounded-lg px-2 text-sm text-primary"
          data-slot="ver-categorias-del-periodo"
        >
          {{ f.i18n.t('movements.panel.topCategories') }}
          <fin-icon name="next" class="[--icon-size:16px]" aria-hidden="true" />
        </button>
        <hlm-sheet-content
          *hlmSheetPortal
          class="w-[min(27rem,85vw)] max-w-none! overflow-y-auto px-5 pt-4 pb-5"
          data-slot="panel-categorias-del-periodo"
        >
          <hlm-sheet-header class="shrink-0 pe-12">
            <h2 hlmSheetTitle>{{ f.i18n.t('movements.panel.topCategories') }}</h2>
          </hlm-sheet-header>
          @if (!f.categoriasDelPanel().length) {
            <p class="text-sm text-muted-foreground">{{ f.i18n.t('movements.panel.noCategories') }}</p>
          } @else {
            <ul class="grid gap-4" data-slot="categorias-principales">
              @for (fila of f.categoriasDelPanel(); track fila.category) {
                <li class="grid gap-2 rounded-xl border border-border p-3">
                  <span class="min-w-0 text-sm font-medium [overflow-wrap:anywhere]">{{ fila.category }}</span>
                  <div class="flex items-baseline justify-between gap-2">
                    <b class="min-w-0 text-base text-foreground tabular-nums [overflow-wrap:anywhere]">
                      {{ f.dinero(fila.amount) }}
                    </b>
                    <span class="shrink-0 text-xs text-muted-foreground tabular-nums">{{ fila.percent }} %</span>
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
        </hlm-sheet-content>
      </hlm-sheet>
    }
  `,
})
export class MovimientosResumenComponent {
  readonly conCategorias = input(true);
  protected readonly f = inject(MovementsFachada);
  protected readonly cifras = computed(() => [
    {
      etiqueta: this.f.i18n.t('movements.kpi.summary.income'),
      valor: this.f.dinero(this.f.ingresosMostrados()),
      color: 'text-success',
    },
    {
      etiqueta: this.f.i18n.t('movements.kpi.summary.expense'),
      valor: this.f.dinero(this.f.gastosMostrados()),
      color: 'text-destructive',
    },
    { etiqueta: this.f.i18n.t('movements.kpi.summary.net'), valor: this.f.dinero(this.f.netoMostrado()), color: '' },
  ]);
}
