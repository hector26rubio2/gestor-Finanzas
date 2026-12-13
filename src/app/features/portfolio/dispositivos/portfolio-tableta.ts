import { NgTemplateOutlet } from '@angular/common';
import { Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import type { Investment } from '@core/state';
import { ponerAccionDeCabecera } from '@shared/header-actions.service';
import { IconComponent } from '@ui/icon';
import { Pantalla } from '@ui/pantalla';
import { CIFRA_OCULTA, TarjetaDestacadaComponent } from '@ui/tarjeta-destacada';
import { PatrimonioTabletaComposicionComponent } from './tableta/patrimonio-tableta-composicion';
import { PatrimonioTabletaCostoValorComponent } from './tableta/patrimonio-tableta-costo-valor';
import { PatrimonioTabletaDetalleComponent } from './tableta/patrimonio-tableta-detalle';
import { PatrimonioTabletaTablaComponent } from './tableta/patrimonio-tableta-tabla';
import { PortfolioFachada } from '../portfolio-fachada';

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
    <div class="grid min-w-0 gap-5 pb-4" [attr.data-orientacion]="orientacion()">
      @if (horizontal()) {
        <div
          class="grid min-w-0 grid-cols-[minmax(0,21rem)_minmax(0,1fr)] items-start gap-5"
          data-slot="patrimonio-horizontal"
        >
          <div class="grid min-w-0 gap-5" data-slot="columna-resumen">
            <ng-container [ngTemplateOutlet]="resumen" />
            <app-patrimonio-tableta-composicion />
            <app-patrimonio-tableta-costo-valor />
          </div>
          <div class="grid min-w-0 gap-5" data-slot="columna-activos">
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
        [cifra]="fachada.store.money(fachada.patrimonioNeto())"
        [(oculto)]="cifrasOcultas"
      >
        <dl
          class="mt-3 grid gap-x-3 gap-y-2 text-sm [&>div]:min-w-0"
          [class]="horizontal() ? 'grid-cols-2' : 'grid-cols-3'"
          data-slot="cifras-del-patrimonio"
        >
          <div data-slot="kpi-patrimonio-liquido">
            <dt class="text-white/75">{{ fachada.i18n.t('portfolio.kpi.available.label') }}</dt>
            <dd class="truncate text-base font-bold tabular-nums">
              {{ visible(fachada.store.money(fachada.store.available() - fachada.store.debt())) }}
            </dd>
          </div>
          <div>
            <dt class="text-white/75">{{ fachada.i18n.t('portfolio.kpi.investments.label') }}</dt>
            <dd class="truncate text-base font-bold tabular-nums">
              {{ visible(fachada.store.money(fachada.investmentValue())) }}
            </dd>
          </div>
          <div [class.col-span-2]="horizontal()">
            <dt class="text-white/75">{{ fachada.i18n.t('portfolio.kpi.gain.label') }}</dt>
            <dd class="inline-flex max-w-full items-center gap-0.5 truncate text-base font-bold tabular-nums">
              <fin-icon [name]="fachada.gainIcon()" class="shrink-0 [--icon-size:14px]" />
              {{ visible(fachada.store.money(fachada.investmentGain())) }}
            </dd>
          </div>
        </dl>
        @if (fachada.otrasMonedasTexto(); as otras) {
          @if (!cifrasOcultas()) {
            <p class="mt-2 truncate text-sm text-white/75" data-slot="otras-monedas">{{ otras }}</p>
          }
        }
      </fin-tarjeta-destacada>
    </ng-template>
    @if (!horizontal() && detalleAbierto() && fachada.inversionElegida()) {
      <div
        class="fixed inset-0 z-40 bg-foreground/30"
        data-slot="velo-del-panel"
        aria-hidden="true"
        (click)="cerrarPanel()"
      ></div>
      <section
        #panelLateral
        role="region"
        tabindex="-1"
        class="fixed inset-y-0 end-0 z-50 w-[420px] max-w-full overflow-y-auto bg-card p-6 shadow-card outline-none"
        data-slot="panel-lateral"
        [attr.aria-label]="fachada.i18n.t('portfolio.tablet.detail.label')"
        (keydown.escape)="cerrarPanel()"
      >
        <app-patrimonio-tableta-detalle [conCierre]="true" (cerrar)="cerrarPanel()" />
      </section>
    }
  `,
  host: { class: 'block min-w-0', 'data-slot': 'patrimonio-tableta' },
})
export class PortfolioTabletaComponent {
  protected readonly fachada = inject(PortfolioFachada);
  private readonly pantalla = inject(Pantalla);
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panelLateral');
  protected readonly orientacion = this.pantalla.orientacion;
  protected readonly horizontal = computed(() => this.orientacion() === 'horizontal');
  protected readonly cifrasOcultas = signal(false);
  protected readonly detalleAbierto = signal(false);

  constructor() {
    ponerAccionDeCabecera(() =>
      this.fachada.puedeCrear()
        ? {
            icono: 'more',
            etiqueta: this.fachada.i18n.t('workspace.actions.more'),
            ejecutar: () => undefined,
            tour: 'inversiones-nueva',
            opciones: [
              {
                icono: 'plus',
                etiqueta: this.fachada.i18n.t('workspace.actions.newInvestment'),
                ejecutar: () => this.fachada.store.form.set({ kind: 'investment' }),
              },
            ],
          }
        : null,
    );
    effect(() => {
      if (this.detalleAbierto()) queueMicrotask(() => this.panel()?.nativeElement.focus({ preventScroll: true }));
    });
    effect(() => {
      const primera = this.fachada.inversiones()[0];
      if (this.horizontal() && !this.fachada.inversionElegidaId() && primera) this.fachada.elegir(primera.id);
    });
  }

  protected visible(cifra: string): string {
    return this.cifrasOcultas() ? CIFRA_OCULTA : cifra;
  }

  protected elegir(inversion: Investment): void {
    this.fachada.elegir(inversion.id);
    if (!this.horizontal()) this.detalleAbierto.set(true);
  }

  protected cerrarPanel(): void {
    this.detalleAbierto.set(false);
    this.fachada.inversionElegidaId.set(null);
  }
}
