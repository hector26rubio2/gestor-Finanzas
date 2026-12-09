import { Component, inject, signal } from '@angular/core';
import type { Investment } from '@core/state';
import { CarruselPaginasComponent, PaginaDirective } from '@ui/carrusel-paginas';
import { HojaComponent } from '@ui/hoja';
import { TarjetaDestacadaComponent } from '@ui/tarjeta-destacada';
import { CarteraDetalleComponent } from '../partes/detalle-de-inversion';
import { CarteraDistribucionComponent } from '../partes/distribucion';
import { CarteraCostoValorComponent } from '../partes/grafica-costo-valor';
import { IndicadoresDeCarteraComponent } from '../partes/indicadores-de-cartera';
import { CarteraListaComponent } from '../partes/lista-de-inversiones';
import { PortfolioFachada } from '../portfolio-fachada';

@Component({
  selector: 'app-portfolio-movil',
  imports: [
    CarruselPaginasComponent,
    PaginaDirective,
    HojaComponent,
    TarjetaDestacadaComponent,
    CarteraDetalleComponent,
    CarteraDistribucionComponent,
    CarteraCostoValorComponent,
    IndicadoresDeCarteraComponent,
    CarteraListaComponent,
  ],
  template: `
    <div class="grid min-w-0 gap-4 pb-4">
      <fin-tarjeta-destacada
        class="flex flex-col justify-center"
        data-slot="patrimonio-neto"
        [etiqueta]="fachada.i18n.t('portfolio.overview.netWorth')"
        [cifra]="fachada.store.money(fachada.patrimonioNeto())"
      />
      <fin-cartera-distribucion />
      <fin-cartera-lista [seleccionadaId]="fachada.inversionElegidaId()" (elegir)="abrir($event)" />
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
    <fin-hoja [(abierta)]="hojaAbierta" [titulo]="fachada.inversionElegida()?.name ?? ''">
      <fin-cartera-detalle />
    </fin-hoja>
  `,
  host: { class: 'block min-w-0', 'data-slot': 'patrimonio-movil' },
})
export class PortfolioMovilComponent {
  protected readonly fachada = inject(PortfolioFachada);
  protected readonly hojaAbierta = signal(false);

  protected abrir(inversion: Investment): void {
    this.fachada.elegir(inversion.id);
    this.hojaAbierta.set(true);
  }
}
