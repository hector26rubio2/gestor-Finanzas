import { Component, inject, input, output } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { SIN_DATO } from '@shared/utils';
import { IconComponent } from '@ui/icon';
import { PortfolioFachada } from '../../../portfolio.fachada';

@Component({
  selector: 'app-patrimonio-tableta-detalle',
  imports: [HlmButton, IconComponent],
  host: { class: 'grid min-w-0 content-start gap-4', 'data-slot': 'detalle-de-inversion' },
  template: `
    @if (fachada.inversionElegida(); as inversion) {
      <header class="flex items-center gap-3">
        <span class="grid size-12 shrink-0 place-items-center rounded-xl bg-accent text-primary">
          <fin-icon name="trendUp" class="[--icon-size:24px]" />
        </span>
        <div class="grid min-w-0 flex-1">
          <h2 class="whitespace-normal [overflow-wrap:anywhere] text-xl font-bold" [attr.title]="inversion.name">
            {{ inversion.name }}
          </h2>
          <span class="whitespace-normal [overflow-wrap:anywhere] text-sm text-muted-foreground">{{
            inversion.type
          }}</span>
        </div>
        @if (conCierre()) {
          <button
            hlmBtn
            variant="ghost"
            size="icon"
            type="button"
            class="size-11 shrink-0 rounded-lg"
            data-slot="cerrar-detalle"
            [attr.aria-label]="fachada.i18n.t('overlay.close')"
            (click)="cerrar.emit()"
          >
            <fin-icon name="close" />
          </button>
        }
      </header>
      <dl class="grid grid-cols-2 gap-2">
        <div class="grid min-w-0 gap-0.5 rounded-xl bg-muted/60 p-3">
          <dt class="text-sm text-muted-foreground">{{ fachada.i18n.t('portfolio.column.value') }}</dt>
          <dd class="m-0 whitespace-normal [overflow-wrap:anywhere] text-lg font-bold tabular-nums">
            {{ fachada.dinero(inversion.value, inversion.currency) }}
          </dd>
        </div>
        <div class="grid min-w-0 gap-0.5 rounded-xl bg-muted/60 p-3">
          <dt class="text-sm text-muted-foreground">{{ fachada.i18n.t('portfolio.column.cost') }}</dt>
          <dd class="m-0 whitespace-normal [overflow-wrap:anywhere] text-lg font-bold tabular-nums">
            {{ fachada.dinero(inversion.cost, inversion.currency) }}
          </dd>
        </div>
        <div class="grid min-w-0 gap-0.5 rounded-xl bg-muted/60 p-3">
          <dt class="text-sm text-muted-foreground">{{ fachada.i18n.t('portfolio.column.return') }}</dt>
          <dd
            class="m-0 text-lg font-bold tabular-nums"
            [class.text-success]="inversion.value > inversion.cost"
            [class.text-destructive]="inversion.value < inversion.cost"
          >
            {{ fachada.rendimientoDe(inversion.value, inversion.cost) }}
          </dd>
        </div>
        <div class="grid min-w-0 gap-0.5 rounded-xl bg-muted/60 p-3">
          <dt class="text-sm text-muted-foreground">{{ fachada.i18n.t('portfolio.column.institution') }}</dt>
          <dd
            class="m-0 whitespace-normal [overflow-wrap:anywhere] text-lg font-bold"
            [attr.title]="inversion.institution || sinDato"
          >
            {{ inversion.institution || sinDato }}
          </dd>
        </div>
        <div class="col-span-2 grid min-w-0 gap-0.5 rounded-xl bg-muted/60 p-3">
          <dt class="text-sm text-muted-foreground">{{ fachada.i18n.t('portfolio.column.risk') }}</dt>
          <dd class="m-0 text-lg font-bold">{{ riesgo(inversion) }}</dd>
        </div>
      </dl>
      <footer class="flex flex-wrap gap-2" data-slot="acciones-de-inversion">
        <button
          hlmBtn
          variant="outline"
          type="button"
          class="min-h-11 shrink-0 gap-1.5 rounded-xl"
          data-slot="editar-inversion"
          (click)="fachada.editar(inversion.id)"
        >
          <fin-icon name="edit" />{{ fachada.i18n.t('table.rowDetail.show') }}
        </button>
      </footer>
    } @else {
      <p data-slot="detalle-vacio" class="py-10 text-center text-base text-muted-foreground">
        {{ fachada.i18n.t('portfolio.detail.empty') }}
      </p>
    }
  `,
})
export class PatrimonioTabletaDetalleComponent {
  protected readonly fachada = inject(PortfolioFachada);
  protected readonly sinDato = SIN_DATO;
  readonly conCierre = input(false);
  readonly cerrar = output<void>();

  protected riesgo(inversion: { risk?: string; liquidity?: string }): string {
    if (!inversion.risk) return SIN_DATO;
    return inversion.liquidity ? `${inversion.risk} · ${inversion.liquidity}` : inversion.risk;
  }
}
