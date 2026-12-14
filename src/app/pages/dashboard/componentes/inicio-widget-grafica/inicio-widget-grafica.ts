import { Component, input, output } from '@angular/core';
import { ChartComponent, GraficaFantasmaComponent, type ChartOption, type TipoFantasma } from '@ui/chart';

@Component({
  selector: 'fin-inicio-widget-grafica',
  imports: [ChartComponent, GraficaFantasmaComponent],
  host: { class: 'flex min-h-0 min-w-0 flex-1 flex-col', '[class.justify-center]': 'centrada()' },
  template: `
    @if (opcion(); as opcion) {
      <fin-chart [option]="opcion" height="fill" [ariaLabel]="etiqueta()" (pick)="pick.emit($event)" />
    } @else {
      <fin-grafica-fantasma class="min-h-32 flex-1" [tipo]="fantasma()" [mensaje]="mensaje()" [alto]="120" />
    }
  `,
})
export class InicioWidgetGraficaComponent {
  readonly opcion = input<ChartOption | null>(null);
  readonly etiqueta = input('');
  readonly fantasma = input<TipoFantasma>('barras');
  readonly mensaje = input('');
  readonly centrada = input(false);
  readonly pick = output<string>();
}
