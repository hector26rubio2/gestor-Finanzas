import { Component, input } from '@angular/core';
import { ChartCardComponent } from '@ui/chart';
import type { ChartOption } from '@ui/chart/chart';

@Component({
  selector: 'fin-grafica-de-saldos',
  imports: [ChartCardComponent],
  host: { 'data-slot': 'grafica-de-saldos', class: 'block min-w-0', '[class.h-full]': "alto() === 'fill'" },
  template: `
    <fin-chart-card
      [title]="titulo()"
      [description]="descripcion()"
      [option]="opcion()"
      [hasData]="conDatos()"
      [empty]="vacio()"
      [height]="alto()"
    />
  `,
})
export class GraficaDeSaldosComponent {
  readonly titulo = input.required<string>();
  readonly descripcion = input('');
  readonly opcion = input.required<ChartOption>();
  readonly conDatos = input(true);
  readonly vacio = input('');
  readonly alto = input<number | 'fill'>(200);
}
