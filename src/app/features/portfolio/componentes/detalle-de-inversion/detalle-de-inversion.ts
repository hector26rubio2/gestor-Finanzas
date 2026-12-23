import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { SIN_DATO } from '@shared/utils';
import { IconComponent } from '@ui/icon';
import { PortfolioFachada } from '../../portfolio.fachada';

@Component({
  selector: 'fin-cartera-detalle',
  imports: [HlmButton, IconComponent],
  host: { class: 'grid min-w-0 gap-3 [&>section]:h-full', 'data-slot': 'detalle-de-inversion' },
  template: `
    @if (fachada.inversionElegida(); as inversion) {
      <header class="flex items-center gap-3 rounded-card border border-border bg-card p-3.5 shadow-card">
        <span class="grid size-12 shrink-0 place-items-center rounded-xl bg-accent text-primary">
          <fin-icon name="trendUp" class="[--icon-size:24px]" />
        </span>
        <div class="grid min-w-0 flex-1">
          <h3 class="text-base font-bold [overflow-wrap:anywhere]">{{ inversion.name }}</h3>
          <small class="truncate text-xs text-muted-foreground">{{ fachada.instrumento(inversion.type) }}</small>
        </div>
        <button
          hlmBtn
          variant="outline"
          type="button"
          class="min-h-11 shrink-0 gap-1.5"
          data-slot="editar-inversion"
          (click)="fachada.editar(inversion.id)"
        >
          <fin-icon name="next" />{{ fachada.i18n.t('table.rowDetail.show') }}
        </button>
      </header>
      <dl class="grid grid-cols-2 gap-2 text-sm [&>div]:min-w-0 [&_dd]:[overflow-wrap:anywhere]">
        <div class="rounded-card border border-border bg-card p-3 shadow-card">
          <dt class="text-xs text-muted-foreground">{{ fachada.i18n.t('portfolio.column.value') }}</dt>
          <dd class="font-bold tabular-nums">{{ fachada.dinero(inversion.value, inversion.currency) }}</dd>
        </div>
        <div class="rounded-card border border-border bg-card p-3 shadow-card">
          <dt class="text-xs text-muted-foreground">{{ fachada.i18n.t('portfolio.column.cost') }}</dt>
          <dd class="font-bold tabular-nums">{{ fachada.dinero(inversion.cost, inversion.currency) }}</dd>
        </div>
        <div class="rounded-card border border-border bg-card p-3 shadow-card">
          <dt class="text-xs text-muted-foreground">{{ fachada.i18n.t('portfolio.column.return') }}</dt>
          <dd
            class="font-bold tabular-nums"
            [class.text-success]="inversion.value > inversion.cost"
            [class.text-destructive]="inversion.value < inversion.cost"
          >
            {{ fachada.rendimientoDe(inversion.value, inversion.cost) }}
          </dd>
        </div>
        <div class="rounded-card border border-border bg-card p-3 shadow-card">
          <dt class="text-xs text-muted-foreground">{{ fachada.i18n.t('portfolio.column.institution') }}</dt>
          <dd class="truncate font-bold">{{ inversion.institution || sinDato }}</dd>
        </div>
        <div class="col-span-2 rounded-card border border-border bg-card p-3 shadow-card">
          <dt class="text-xs text-muted-foreground">{{ fachada.i18n.t('portfolio.column.risk') }}</dt>
          <dd class="font-bold">{{ riesgo(inversion) }}</dd>
        </div>
      </dl>
    } @else {
      <section data-slot="resumen-de-cartera" class="grid h-full grid-rows-[auto_minmax(0,1fr)_auto] gap-3">
        <div class="rounded-card border border-border bg-card p-3.5 shadow-card">
          <h3 class="mb-2 text-sm font-bold">{{ fachada.i18n.t('portfolio.summary.top') }}</h3>
          <ul class="grid gap-1">
            @for (posicion of fachada.topPosiciones(); track posicion.id) {
              <li>
                <button
                  type="button"
                  class="grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-lg px-2 py-1.5 text-start hover:bg-accent"
                  (click)="fachada.elegir(posicion.id)"
                >
                  <span class="grid min-w-0">
                    <strong class="truncate text-sm">{{ posicion.nombre }}</strong>
                    <small class="truncate text-xs text-muted-foreground">{{ posicion.tipo }}</small>
                  </span>
                  <span class="grid justify-items-end">
                    <strong class="text-sm tabular-nums">{{ posicion.valor }}</strong>
                    <small
                      class="text-xs tabular-nums"
                      [class.text-success]="posicion.sube"
                      [class.text-destructive]="!posicion.sube"
                      >{{ posicion.rendimiento }}</small
                    >
                  </span>
                </button>
              </li>
            }
          </ul>
        </div>
        <div class="rounded-card border border-border bg-card p-3.5 shadow-card">
          <h3 class="mb-2 text-sm font-bold">{{ fachada.i18n.t('portfolio.summary.distribution') }}</h3>
          <ul class="grid gap-2">
            @for (tipo of fachada.distribucionPorTipo(); track tipo.tipo) {
              <li class="grid gap-1">
                <span class="flex items-baseline justify-between gap-2 text-xs">
                  <span class="truncate">{{ tipo.tipo }}</span>
                  <span class="tabular-nums text-muted-foreground">{{ fachada.porcentaje(tipo.porcentaje) }}</span>
                </span>
                <span class="block h-1.5 overflow-hidden rounded-full bg-muted">
                  <span class="block h-full rounded-full bg-primary" [style.width.%]="tipo.porcentaje"></span>
                </span>
              </li>
            }
          </ul>
        </div>
        <p class="px-1 text-xs text-muted-foreground">{{ fachada.i18n.t('portfolio.detail.empty') }}</p>
      </section>
    }
  `,
})
export class CarteraDetalleComponent {
  protected readonly fachada = inject(PortfolioFachada);
  protected readonly sinDato = SIN_DATO;

  protected riesgo(inversion: { risk?: string; liquidity?: string }): string {
    if (!inversion.risk) return SIN_DATO;
    return inversion.liquidity ? `${inversion.risk} · ${inversion.liquidity}` : inversion.risk;
  }
}
