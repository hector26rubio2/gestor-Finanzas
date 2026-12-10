import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { SIN_DATO } from '@shared/utils';
import { IconComponent } from '@ui/icon';
import { PortfolioFachada } from '../portfolio-fachada';

@Component({
  selector: 'fin-cartera-detalle',
  imports: [HlmButton, IconComponent],
  host: { class: 'grid min-w-0 gap-3', 'data-slot': 'detalle-de-inversion' },
  template: `
    @if (fachada.inversionElegida(); as inversion) {
      <header class="flex items-center gap-3 rounded-card border border-border bg-card p-3.5 shadow-card">
        <span class="grid size-12 shrink-0 place-items-center rounded-xl bg-accent text-primary">
          <fin-icon name="trendUp" class="[--icon-size:24px]" />
        </span>
        <div class="grid min-w-0 flex-1">
          <h3 class="text-base font-bold [overflow-wrap:anywhere]">{{ inversion.name }}</h3>
          <small class="truncate text-xs text-muted-foreground">{{ inversion.type }}</small>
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
          <dd class="font-bold tabular-nums">{{ fachada.store.money(inversion.value, inversion.currency) }}</dd>
        </div>
        <div class="rounded-card border border-border bg-card p-3 shadow-card">
          <dt class="text-xs text-muted-foreground">{{ fachada.i18n.t('portfolio.column.cost') }}</dt>
          <dd class="font-bold tabular-nums">{{ fachada.store.money(inversion.cost, inversion.currency) }}</dd>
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
      <p
        data-slot="detalle-vacio"
        class="rounded-card border border-border bg-card p-6 text-center text-sm text-muted-foreground shadow-card"
      >
        {{ fachada.i18n.t('portfolio.detail.empty') }}
      </p>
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
