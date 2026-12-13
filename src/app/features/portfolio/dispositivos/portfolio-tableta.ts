import { Component, computed, effect, inject, signal } from '@angular/core';
import type { Investment } from '@core/state';
import { ponerAccionDeCabecera } from '@shared/header-actions.service';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon';
import { Pantalla } from '@ui/pantalla';
import { CIFRA_OCULTA, TarjetaDestacadaComponent } from '@ui/tarjeta-destacada';
import { CarteraDetalleComponent } from '../partes/detalle-de-inversion';
import { CarteraCostoValorMovilComponent } from '../partes/bloques-de-costo-valor-movil';
import { CarteraDistribucionMovilComponent } from '../partes/distribucion-movil';
import { CarteraListaMovilComponent } from '../partes/lista-de-inversiones-movil';
import { PortfolioFachada } from '../portfolio-fachada';

@Component({
  selector: 'app-portfolio-tableta',
  imports: [
    HojaComponent,
    IconComponent,
    TarjetaDestacadaComponent,
    CarteraCostoValorMovilComponent,
    CarteraDetalleComponent,
    CarteraDistribucionMovilComponent,
    CarteraListaMovilComponent,
  ],
  template: `
    <div class="grid min-w-0 gap-5 pb-4">
      <div class="grid min-w-0 items-stretch gap-4" [class]="horizontal() ? 'grid-cols-2' : 'grid-cols-1'">
        <fin-tarjeta-destacada
          class="flex flex-col justify-center"
          data-slot="patrimonio-neto"
          data-tour="inversiones-kpis"
          [etiqueta]="fachada.i18n.t('portfolio.overview.netWorth')"
          [cifra]="fachada.store.money(fachada.patrimonioNeto())"
          [(oculto)]="cifrasOcultas"
        >
          <dl
            class="mt-3 grid gap-x-3 gap-y-2 text-xs [&>div]:min-w-0"
            [class]="horizontal() ? 'grid-cols-2' : 'grid-cols-3'"
            data-slot="cifras-del-patrimonio"
          >
            <div data-slot="kpi-patrimonio-liquido">
              <dt class="text-white/75">{{ fachada.i18n.t('portfolio.kpi.available.label') }}</dt>
              <dd class="truncate text-sm font-bold tabular-nums">
                {{ visible(fachada.store.money(fachada.store.available() - fachada.store.debt())) }}
              </dd>
            </div>
            <div>
              <dt class="text-white/75">{{ fachada.i18n.t('portfolio.kpi.investments.label') }}</dt>
              <dd class="truncate text-sm font-bold tabular-nums">
                {{ visible(fachada.store.money(fachada.investmentValue())) }}
              </dd>
            </div>
            <div [class.col-span-2]="horizontal()">
              <dt class="text-white/75">{{ fachada.i18n.t('portfolio.kpi.gain.label') }}</dt>
              <dd class="inline-flex max-w-full items-center gap-0.5 truncate text-sm font-bold tabular-nums">
                <fin-icon [name]="fachada.gainIcon()" class="shrink-0 [--icon-size:14px]" />
                {{ visible(fachada.store.money(fachada.investmentGain())) }}
              </dd>
            </div>
          </dl>
          @if (fachada.otrasMonedasTexto(); as otras) {
            @if (!cifrasOcultas()) {
              <p class="mt-2 truncate text-xs text-white/75" data-slot="otras-monedas">{{ otras }}</p>
            }
          }
        </fin-tarjeta-destacada>
        <fin-cartera-distribucion-movil />
      </div>
      <div
        class="grid min-w-0 items-start gap-4"
        [class]="horizontal() ? '[grid-template-columns:minmax(0,5fr)_minmax(0,6fr)]' : 'grid-cols-1'"
      >
        <fin-cartera-lista-movil [seleccionadaId]="fachada.inversionElegidaId()" (elegir)="elegir($event)" />
        <div class="grid min-w-0 gap-4" data-slot="panel-de-detalle">
          @if (horizontal()) {
            <div class="rounded-card bg-card p-4 shadow-card [&_.rounded-card.border]:border-transparent">
              <fin-cartera-detalle />
            </div>
          }
          <fin-cartera-costo-valor-movil />
        </div>
      </div>
    </div>
    @if (!horizontal()) {
      <fin-hoja
        [(abierta)]="detalleAbierto"
        [titulo]="fachada.inversionElegida()?.name ?? fachada.i18n.t('workspace.inspector.title.investment')"
      >
        <div class="[&_.rounded-card.border]:border-transparent"><fin-cartera-detalle /></div>
      </fin-hoja>
    }
  `,
  host: { class: 'block min-w-0', 'data-slot': 'patrimonio-tableta' },
})
export class PortfolioTabletaComponent {
  protected readonly fachada = inject(PortfolioFachada);
  private readonly pantalla = inject(Pantalla);
  protected readonly horizontal = computed(() => this.pantalla.tamano() === 'amplio');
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
}
