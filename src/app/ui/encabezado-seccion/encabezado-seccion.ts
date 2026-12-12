import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Params, RouterLink } from '@angular/router';
import { IconComponent } from '@ui/icon/icon';

const CLASE_ACCION =
  'inline-flex min-h-11 items-center gap-0.5 rounded-lg ps-2 text-sm font-semibold text-primary no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

@Component({
  selector: 'fin-encabezado-seccion',
  imports: [IconComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'data-slot': 'encabezado-seccion', class: 'flex min-w-0 items-center justify-between gap-3' },
  template: `
    @if (nivel() === 3) {
      <h3 class="min-w-0 truncate text-base font-bold">{{ titulo() }}</h3>
    } @else {
      <h2 class="min-w-0 truncate text-base font-bold">{{ titulo() }}</h2>
    }
    @if (accion(); as texto) {
      @if (enlace(); as ruta) {
        <a data-slot="accion-de-seccion" [class]="claseAccion" [routerLink]="ruta" [queryParams]="consulta()">
          {{ texto }}<fin-icon name="next" class="[--icon-size:16px]" />
        </a>
      } @else {
        <button data-slot="accion-de-seccion" type="button" [class]="claseAccion" (click)="accionPulsada.emit()">
          {{ texto }}<fin-icon name="next" class="[--icon-size:16px]" />
        </button>
      }
    }
  `,
})
export class EncabezadoSeccionComponent {
  readonly titulo = input.required<string>();
  readonly nivel = input<2 | 3>(2);
  readonly accion = input<string>();
  readonly enlace = input<string>();
  readonly consulta = input<Params>();
  readonly accionPulsada = output<void>();
  readonly claseAccion = CLASE_ACCION;
}
