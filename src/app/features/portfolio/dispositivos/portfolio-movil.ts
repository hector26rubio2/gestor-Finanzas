import { Component, inject, signal } from '@angular/core';
import type { Investment } from '@core/state';
import { ponerAccionDeCabecera } from '@shared/header-actions.service';
import { HojaComponent } from '@ui/hoja';
import { TarjetaDestacadaComponent } from '@ui/tarjeta-destacada';
import { CarteraDetalleMovilComponent } from '../partes/detalle-de-inversion-movil';
import { CarteraDistribucionMovilComponent } from '../partes/distribucion-movil';
import { CarteraCostoValorComponent } from '../partes/grafica-costo-valor';
import { IndicadoresDeCarteraComponent } from '../partes/indicadores-de-cartera';
import { CarteraListaMovilComponent } from '../partes/lista-de-inversiones-movil';
import { PortfolioFachada } from '../portfolio-fachada';

@Component({
  selector: 'app-portfolio-movil',
  imports: [
    HojaComponent,
    TarjetaDestacadaComponent,
    CarteraDetalleMovilComponent,
    CarteraCostoValorComponent,
    CarteraDistribucionMovilComponent,
    IndicadoresDeCarteraComponent,
    CarteraListaMovilComponent,
  ],
  template: `
    <div class="grid min-w-0 gap-4 pb-4">
      <fin-tarjeta-destacada
        class="flex flex-col justify-center"
        data-slot="patrimonio-neto"
        [etiqueta]="fachada.i18n.t('portfolio.overview.netWorth')"
        [cifra]="fachada.store.money(fachada.patrimonioNeto())"
      />
      <fin-cartera-distribucion-movil />
      <fin-cartera-lista-movil [seleccionadaId]="fachada.inversionElegidaId()" (elegir)="abrir($event)" />
      <fin-cartera-costo-valor data-responsive-charts />
      <fin-cartera-indicadores [columnas]="1" />
    </div>
    <fin-hoja [(abierta)]="hojaAbierta" [titulo]="fachada.inversionElegida()?.name ?? ''">
      <fin-cartera-detalle-movil />
    </fin-hoja>
  `,
  host: { class: 'block min-w-0', 'data-slot': 'patrimonio-movil' },
})
export class PortfolioMovilComponent {
  protected readonly fachada = inject(PortfolioFachada);
  protected readonly hojaAbierta = signal(false);

  constructor() {
    ponerAccionDeCabecera(() =>
      this.fachada.puedeCrear()
        ? {
            icono: 'plus',
            etiqueta: this.fachada.i18n.t('workspace.actions.newInvestment'),
            ejecutar: () => this.fachada.store.form.set({ kind: 'investment' }),
          }
        : null,
    );
  }

  protected abrir(inversion: Investment): void {
    this.fachada.elegir(inversion.id);
    this.hojaAbierta.set(true);
  }
}
