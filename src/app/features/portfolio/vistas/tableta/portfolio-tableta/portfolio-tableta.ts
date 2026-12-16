import { NgTemplateOutlet } from '@angular/common';
import { Component, ElementRef, effect, inject, signal, viewChild } from '@angular/core';
import type { Investment } from '@core/state';
import { IconComponent } from '@ui/icon';
import { CIFRA_OCULTA, TarjetaDestacadaComponent } from '@ui/tarjeta-destacada';
import { PatrimonioTabletaComposicionComponent } from '../patrimonio-tableta-composicion/patrimonio-tableta-composicion';
import { PatrimonioTabletaCostoValorComponent } from '../patrimonio-tableta-costo-valor/patrimonio-tableta-costo-valor';
import { PatrimonioTabletaDetalleComponent } from '../patrimonio-tableta-detalle/patrimonio-tableta-detalle';
import { PatrimonioTabletaTablaComponent } from '../patrimonio-tableta-tabla/patrimonio-tableta-tabla';
import { PortfolioFachada } from '../../../portfolio.fachada';

@Component({
  selector: 'app-portfolio-tableta',
  imports: [
    NgTemplateOutlet,
    IconComponent,
    TarjetaDestacadaComponent,
    PatrimonioTabletaComposicionComponent,
    PatrimonioTabletaCostoValorComponent,
    PatrimonioTabletaDetalleComponent,
    PatrimonioTabletaTablaComponent,
  ],
  template: `
    <div
      class="min-w-0 gap-5"
      [class]="fachada.horizontal() ? 'flex h-full min-h-0 flex-col' : 'grid pb-4'"
      [attr.data-orientacion]="fachada.orientacion()"
    >
      @if (fachada.horizontal()) {
        <div
          class="grid min-h-0 min-w-0 flex-1 grid-cols-[minmax(0,21rem)_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] items-start gap-5"
          data-slot="patrimonio-horizontal"
        >
          <div
            class="relative grid h-full min-h-0 min-w-0 grid-cols-1 auto-rows-max content-start gap-5 overflow-y-auto p-1"
            data-slot="columna-resumen"
          >
            <ng-container [ngTemplateOutlet]="resumen" />
            <app-patrimonio-tableta-composicion />
            <app-patrimonio-tableta-costo-valor />
          </div>
          <div
            class="relative grid h-full min-h-0 min-w-0 grid-cols-1 auto-rows-max content-start gap-5 overflow-y-auto p-1"
            data-slot="columna-activos"
          >
            <app-patrimonio-tableta-tabla
              [seleccionadaId]="fachada.inversionElegidaId()"
              [costoSoloAncho]="true"
              (elegir)="elegir($event)"
            />
            <section
              role="region"
              class="rounded-card bg-card p-6 shadow-card"
              data-slot="panel-de-detalle"
              [attr.aria-label]="fachada.i18n.t('portfolio.tablet.detail.label')"
            >
              <app-patrimonio-tableta-detalle />
            </section>
          </div>
        </div>
      } @else {
        <div class="grid min-w-0 gap-5" data-slot="patrimonio-vertical">
          <ng-container [ngTemplateOutlet]="resumen" />
          <div class="grid min-w-0 grid-cols-[repeat(2,minmax(0,1fr))] items-start gap-5">
            <app-patrimonio-tableta-composicion />
            <app-patrimonio-tableta-costo-valor />
          </div>
          <app-patrimonio-tableta-tabla [seleccionadaId]="fachada.inversionElegidaId()" (elegir)="elegir($event)" />
        </div>
      }
    </div>
    <ng-template #resumen>
      <fin-tarjeta-destacada
        class="flex flex-col justify-center"
        data-slot="patrimonio-neto"
        data-tour="inversiones-kpis"
        [etiqueta]="fachada.i18n.t('portfolio.overview.netWorth')"
        [cifra]="fachada.dinero(fachada.patrimonioNeto())"
        [(oculto)]="cifrasOcultas"
      >
        <dl
          class="mt-3 grid gap-x-3 gap-y-2 text-sm [&>div]:min-w-0"
          [class]="fachada.horizontal() ? 'grid-cols-2' : 'grid-cols-3'"
          data-slot="cifras-del-patrimonio"
        >
          <div data-slot="kpi-patrimonio-liquido">
            <dt class="text-white/75">{{ fachada.i18n.t('portfolio.kpi.available.label') }}</dt>
            <dd class="whitespace-normal [overflow-wrap:anywhere] text-base font-bold tabular-nums">
              {{ visible(fachada.dinero(fachada.patrimonioLiquido())) }}
            </dd>
          </div>
          <div>
            <dt class="text-white/75">{{ fachada.i18n.t('portfolio.kpi.investments.label') }}</dt>
            <dd class="whitespace-normal [overflow-wrap:anywhere] text-base font-bold tabular-nums">
              {{ visible(fachada.dinero(fachada.investmentValue())) }}
            </dd>
          </div>
          <div [class.col-span-2]="fachada.horizontal()">
            <dt class="text-white/75">{{ fachada.i18n.t('portfolio.kpi.gain.label') }}</dt>
            <dd
              class="inline-flex max-w-full items-center gap-0.5 whitespace-normal [overflow-wrap:anywhere] text-base font-bold tabular-nums"
            >
              <fin-icon [name]="fachada.gainIcon()" class="shrink-0 [--icon-size:14px]" />
              {{ visible(fachada.dinero(fachada.investmentGain())) }}
            </dd>
          </div>
        </dl>
        @if (fachada.otrasMonedasTexto(); as otras) {
          @if (!cifrasOcultas()) {
            <p class="mt-2 whitespace-normal [overflow-wrap:anywhere] text-sm text-white/75" data-slot="otras-monedas">
              {{ otras }}
            </p>
          }
        }
      </fin-tarjeta-destacada>
    </ng-template>
    @if (!fachada.horizontal() && fachada.panelAbierto() && fachada.inversionElegida()) {
      <div
        class="fixed inset-0 z-40 bg-foreground/30"
        data-slot="velo-del-panel"
        aria-hidden="true"
        (click)="fachada.cerrarPanel()"
      ></div>
      <section
        #panelLateral
        role="region"
        tabindex="-1"
        class="fixed inset-y-0 end-0 z-50 w-[420px] max-w-full overflow-y-auto bg-card p-6 shadow-card outline-none"
        data-slot="panel-lateral"
        [attr.aria-label]="fachada.i18n.t('portfolio.tablet.detail.label')"
        (keydown.escape)="fachada.cerrarPanel()"
      >
        <app-patrimonio-tableta-detalle [conCierre]="true" (cerrar)="fachada.cerrarPanel()" />
      </section>
    }
  `,
  host: {
    class: 'min-w-0',
    '[class]': "fachada.horizontal() ? 'flex min-h-0 flex-1 flex-col' : 'block'",
    'data-slot': 'patrimonio-tableta',
  },
})
export class PortfolioTabletaComponent {
  protected readonly fachada = inject(PortfolioFachada);
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panelLateral');
  protected readonly cifrasOcultas = signal(false);

  constructor() {
    effect(() => {
      if (this.fachada.panelAbierto()) queueMicrotask(() => this.panel()?.nativeElement.focus({ preventScroll: true }));
    });
  }

  protected visible(cifra: string): string {
    return this.cifrasOcultas() ? CIFRA_OCULTA : cifra;
  }

  protected elegir(inversion: Investment): void {
    if (this.fachada.horizontal()) this.fachada.elegir(inversion.id);
    else this.fachada.elegirEnVertical(inversion.id);
  }
}
