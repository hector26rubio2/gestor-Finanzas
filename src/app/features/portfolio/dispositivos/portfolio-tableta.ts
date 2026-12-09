import { Component, inject } from '@angular/core';
import type { Investment } from '@core/state';
import { CarruselPaginasComponent, PaginaDirective } from '@ui/carrusel-paginas';
import { TarjetaDestacadaComponent } from '@ui/tarjeta-destacada';
import { CarteraDetalleComponent } from '../partes/detalle-de-inversion';
import { CarteraDistribucionComponent } from '../partes/distribucion';
import { CarteraCostoValorComponent } from '../partes/grafica-costo-valor';
import { IndicadoresDeCarteraComponent } from '../partes/indicadores-de-cartera';
import { CarteraListaComponent } from '../partes/lista-de-inversiones';
import { PortfolioFachada } from '../portfolio-fachada';

@Component({
  selector: 'app-portfolio-tableta',
  imports: [
    CarruselPaginasComponent,
    PaginaDirective,
    TarjetaDestacadaComponent,
    CarteraDetalleComponent,
    CarteraDistribucionComponent,
    CarteraCostoValorComponent,
    IndicadoresDeCarteraComponent,
    CarteraListaComponent,
  ],
  template: `
    <div class="grid min-w-0 gap-4 pb-4">
      <div class="grid min-w-0 items-stretch gap-4 [grid-template-columns:minmax(0,1fr)_minmax(0,1fr)]">
        <fin-tarjeta-destacada
          data-slot="patrimonio-neto"
          [etiqueta]="fachada.i18n.t('portfolio.overview.netWorth')"
          [cifra]="fachada.store.money(fachada.patrimonioNeto())"
        />
        <fin-cartera-distribucion />
      </div>
      <div class="grid min-w-0 items-start gap-4 [grid-template-columns:minmax(0,5fr)_minmax(0,6fr)]">
        <fin-cartera-lista [seleccionadaId]="fachada.inversionElegidaId()" (elegir)="elegir($event)" />
        <div class="grid min-w-0 gap-4" data-slot="panel-de-detalle">
          <fin-cartera-detalle />
          <section data-slot="graficas" data-responsive-charts class="min-w-0">
            <fin-carrusel-paginas
              [ariaLabel]="fachada.i18n.t('portfolio.carousel.charts')"
              [etiquetas]="[fachada.i18n.t('portfolio.chart.costValue'), fachada.i18n.t('portfolio.carousel.summary')]"
            >
              <fin-cartera-costo-valor finPagina class="p-1" />
              <fin-cartera-indicadores finPagina class="p-1" [columnas]="1" />
            </fin-carrusel-paginas>
          </section>
        </div>
      </div>
    </div>
  `,
  host: { class: 'block min-w-0', 'data-slot': 'patrimonio-tableta' },
})
export class PortfolioTabletaComponent {
  protected readonly fachada = inject(PortfolioFachada);

  protected elegir(inversion: Investment): void {
    this.fachada.elegir(inversion.id);
  }
}
