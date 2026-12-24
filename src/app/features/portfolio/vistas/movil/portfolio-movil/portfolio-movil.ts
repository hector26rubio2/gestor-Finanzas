import { Component, computed, inject, signal } from '@angular/core';
import type { Investment } from '@core/state';
import { SegmentedComponent } from '@ui/segmented';
import { CarteraEvolucionComponent } from '../../../componentes/grafica-evolucion/grafica-evolucion';
import { IconComponent } from '@ui/icon';
import { CIFRA_OCULTA, TarjetaDestacadaComponent } from '@ui/tarjeta-destacada';
import { CarteraDistribucionComponent } from '../../../componentes/distribucion/distribucion';
import { CarteraCostoValorMovilComponent } from '../bloques-de-costo-valor/bloques-de-costo-valor';
import { CarteraListaComponent } from '../../../componentes/lista-de-inversiones/lista-de-inversiones';
import { PortfolioFachada } from '../../../portfolio.fachada';

@Component({
  selector: 'app-portfolio-movil',
  imports: [
    IconComponent,
    SegmentedComponent,
    CarteraEvolucionComponent,
    TarjetaDestacadaComponent,
    CarteraCostoValorMovilComponent,
    CarteraDistribucionComponent,
    CarteraListaComponent,
  ],
  template: `
    <div class="grid min-w-0 gap-4 pb-4">
      <fin-tarjeta-destacada
        class="flex min-w-0 flex-col justify-center"
        data-slot="patrimonio-neto"
        data-tour="inversiones-kpis"
        [etiqueta]="fachada.i18n.t('portfolio.overview.netWorth')"
        [cifra]="fachada.dinero(fachada.patrimonioNeto())"
        [(oculto)]="cifrasOcultas"
      >
        <dl
          class="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,7.75rem),1fr))] gap-x-3 gap-y-2 text-xs [&>div]:min-w-0"
          data-slot="cifras-del-patrimonio"
        >
          <div data-slot="kpi-patrimonio-liquido">
            <dt class="text-white/75">{{ fachada.i18n.t('portfolio.kpi.available.label') }}</dt>
            <dd class="whitespace-normal [overflow-wrap:anywhere] text-sm font-bold tabular-nums">
              {{ visible(fachada.dinero(fachada.patrimonioLiquido())) }}
            </dd>
          </div>
          <div>
            <dt class="text-white/75">{{ fachada.i18n.t('portfolio.kpi.investments.label') }}</dt>
            <dd class="whitespace-normal [overflow-wrap:anywhere] text-sm font-bold tabular-nums">
              {{ visible(fachada.dinero(fachada.investmentValue())) }}
            </dd>
          </div>
          <div class="col-span-full">
            <dt class="text-white/75">{{ fachada.i18n.t('portfolio.kpi.gain.label') }}</dt>
            <dd
              class="inline-flex max-w-full items-center gap-0.5 whitespace-normal [overflow-wrap:anywhere] text-sm font-bold tabular-nums"
            >
              <fin-icon [name]="fachada.gainIcon()" class="shrink-0 [--icon-size:14px]" />
              {{ visible(fachada.dinero(fachada.investmentGain())) }}
            </dd>
            @if (fachada.avisoSinCosto(); as aviso) {
              <dd class="text-xs text-white/75 [overflow-wrap:anywhere]" data-slot="aviso-sin-costo">{{ aviso }}</dd>
            }
          </div>
        </dl>
        @if (fachada.otrasMonedasTexto(); as otras) {
          @if (!cifrasOcultas()) {
            <p class="mt-2 whitespace-normal [overflow-wrap:anywhere] text-xs text-white/75" data-slot="otras-monedas">
              {{ otras }}
            </p>
          }
        }
      </fin-tarjeta-destacada>
      <fin-cartera-lista
        class="min-h-24"
        variante="movil"
        [seleccionadaId]="fachada.inversionElegidaId()"
        (elegir)="abrir($event)"
      />
      <fin-segmented
        data-slot="selector-grafica-movil-cartera"
        [anchoCompleto]="true"
        class="min-w-0 [&_[role=tablist]]:auto-cols-max! [&_[role=tab]]:px-3"
        [options]="opciones()"
        [value]="grafica()"
        [ariaLabel]="fachada.i18n.t('portfolio.chart.options')"
        (valueChange)="elegirGrafica($event)"
      />
      @switch (grafica()) {
        @case ('distribucion') {
          <fin-cartera-distribucion variante="movil" />
        }
        @case ('costo') {
          <fin-cartera-costo-valor-movil />
        }
        @case ('evolucion') {
          <fin-cartera-evolucion [alto]="230" />
        }
      }
    </div>
  `,
  host: { class: 'block min-w-0', 'data-slot': 'patrimonio-movil' },
})
export class PortfolioMovilComponent {
  protected readonly fachada = inject(PortfolioFachada);
  protected readonly cifrasOcultas = signal(false);
  protected readonly grafica = signal<'distribucion' | 'costo' | 'evolucion'>('distribucion');
  protected readonly opciones = computed(() => [
    { value: 'distribucion', label: this.fachada.i18n.t('portfolio.chart.distributionTab') },
    { value: 'costo', label: this.fachada.i18n.t('portfolio.chart.costTab') },
    { value: 'evolucion', label: this.fachada.i18n.t('portfolio.chart.evolutionTab') },
  ]);
  protected elegirGrafica(valor: string): void {
    if (valor === 'distribucion' || valor === 'costo' || valor === 'evolucion') this.grafica.set(valor);
  }

  protected visible(cifra: string): string {
    return this.cifrasOcultas() ? CIFRA_OCULTA : cifra.replace(/\u00a0|\u202f/g, ' ');
  }

  protected abrir(inversion: Investment): void {
    this.fachada.elegir(inversion.id);
    this.fachada.editar(inversion.id);
  }
}
