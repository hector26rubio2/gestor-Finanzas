import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Params, RouterLink } from '@angular/router';
import { IconComponent } from '@ui/icon/icon';

const CLASE_ACCION =
  'ms-auto inline-flex min-h-11 min-w-11 max-w-full items-center gap-0.5 rounded-lg px-2 text-start text-sm font-semibold text-foreground underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

@Component({
  selector: 'fin-encabezado-seccion',
  imports: [IconComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'data-slot': 'encabezado-seccion',
    class: 'flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-0.5',
  },
  template: `
    @if (nivel() === 3) {
      <h3 class="min-w-[min(9rem,100%)] flex-1 text-base leading-tight font-bold [overflow-wrap:anywhere]">
        {{ titulo() }}
      </h3>
    } @else {
      <h2 class="min-w-[min(9rem,100%)] flex-1 text-base leading-tight font-bold [overflow-wrap:anywhere]">
        {{ titulo() }}
      </h2>
    }
    @if (accion(); as texto) {
      @if (enlace(); as ruta) {
        <a data-slot="accion-de-seccion" [class]="claseAccion" [routerLink]="ruta" [queryParams]="consulta()">
          <span class="min-w-0 [overflow-wrap:anywhere]">{{ texto }}</span><fin-icon
            name="next"
            class="shrink-0 [--icon-size:16px]"
            aria-hidden="true"
          />
        </a>
      } @else {
        <button data-slot="accion-de-seccion" type="button" [class]="claseAccion" (click)="accionPulsada.emit()">
          <span class="min-w-0 [overflow-wrap:anywhere]">{{ texto }}</span><fin-icon
            name="next"
            class="shrink-0 [--icon-size:16px]"
            aria-hidden="true"
          />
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
