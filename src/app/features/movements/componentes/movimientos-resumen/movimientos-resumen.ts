import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { BarraDeAvanceComponent } from '@ui/barra-de-avance';
import { IconComponent } from '@ui/icon';
import { MovementsFachada } from '../../movements.fachada';

@Component({
  selector: 'app-movimientos-resumen',
  imports: [BarraDeAvanceComponent, HlmButton, HlmSheetImports, IconComponent],
  host: {
    class: 'grid min-w-0 rounded-card bg-card shadow-card',
    '[class]': "f.orientacion() === 'horizontal' ? 'gap-0.5 px-3 pb-2' : 'gap-1 px-3 pb-3'",
    'data-slot': 'tableta-resumen-del-periodo',
  },
  template: `
    <div class="flex min-w-0 items-center justify-between gap-2">
      <h2 class="min-w-0 text-sm font-semibold">{{ f.i18n.t('movements.panel.label') }}</h2>
      <hlm-sheet side="right">
        <button
          hlmSheetTrigger
          hlmBtn
          variant="ghost"
          type="button"
          class="group/categorias min-h-11 min-w-11 shrink-0 rounded-lg border-0 bg-transparent! p-0!"
          data-slot="ver-categorias-del-periodo"
        >
          <span
            data-slot="categorias-del-periodo-visual"
            class="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-card px-2 text-xs font-medium group-hover/categorias:bg-muted group-focus-visible/categorias:bg-muted"
          >
            {{ f.i18n.t('movements.panel.topCategories') }}
            <fin-icon name="next" class="[--icon-size:12px]" aria-hidden="true" />
          </span>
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
    </div>
    <dl
      class="grid min-w-0 grid-cols-3 gap-2"
      [attr.data-slot]="f.orientacion() === 'vertical' ? 'banda-de-resumen' : 'resumen-del-periodo'"
      data-testid="movimientos-kpis-resumen"
    >
      <div
        class="@container/importe flex min-w-0 items-baseline gap-x-2 rounded-xl bg-muted"
        [class]="f.orientacion() === 'vertical' ? 'justify-between px-2 py-1.5' : 'px-2.5 py-1'"
      >
        <dt class="shrink-0 text-xs leading-tight text-muted-foreground">
          {{ f.i18n.t('movements.kpi.summary.net') }}
        </dt>
        <dd class="text-[clamp(0.625rem,6cqi,0.875rem)] leading-tight font-bold whitespace-nowrap tabular-nums">
          {{ f.dinero(f.netoMostrado()) }}
        </dd>
      </div>
      <div
        class="@container/importe flex min-w-0 items-baseline gap-x-2 rounded-xl bg-success-soft"
        [class]="f.orientacion() === 'vertical' ? 'justify-between px-2 py-1.5' : 'px-2.5 py-1'"
      >
        <dt class="shrink-0 text-xs leading-tight text-muted-foreground">
          {{ f.i18n.t('movements.kpi.summary.income') }}
        </dt>
        <dd
          class="text-[clamp(0.625rem,6cqi,0.875rem)] leading-tight font-bold whitespace-nowrap tabular-nums text-success"
        >
          {{ f.dinero(f.ingresosMostrados()) }}
        </dd>
      </div>
      <div
        class="@container/importe flex min-w-0 items-baseline gap-x-2 rounded-xl bg-danger-soft"
        [class]="f.orientacion() === 'vertical' ? 'justify-between px-2 py-1.5' : 'px-2.5 py-1'"
      >
        <dt class="shrink-0 text-xs leading-tight text-muted-foreground">
          {{ f.i18n.t('movements.kpi.summary.expense') }}
        </dt>
        <dd
          class="text-[clamp(0.625rem,6cqi,0.875rem)] leading-tight font-bold whitespace-nowrap tabular-nums text-destructive"
        >
          {{ f.dinero(f.gastosMostrados()) }}
        </dd>
      </div>
    </dl>
  `,
})
export class MovimientosResumenComponent {
  protected readonly f = inject(MovementsFachada);
}
