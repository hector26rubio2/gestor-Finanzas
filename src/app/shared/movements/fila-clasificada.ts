import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { signoDeTono } from '@core/state/economia';
import { TipoDeImporte } from '@ui/fila-movimiento';
import { IconoDeMovimientoComponent } from './icono-de-movimiento';
import { ClaseDeMovimiento, colorDeImporte } from './movimiento-presentacion';

const SIGNO_ACCESIBLE: Readonly<Record<TipoDeImporte, string>> = { ingreso: '+', gasto: '-', neutro: '' };

@Component({
  selector: 'fin-fila-clasificada',
  imports: [IconoDeMovimientoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'data-slot': 'fila-clasificada', class: 'flex min-h-14 min-w-0 items-center gap-3 py-2' },
  template: `
    <fin-icono-de-movimiento [clase]="clase()" [icono]="icono()" [color]="color()" [cuadrado]="compacta()" />
    <span class="grid min-w-0 flex-1">
      <span data-slot="descripcion" class="text-sm font-semibold" [class]="claseDescripcion()">{{
        descripcion()
      }}</span>
      <span class="line-clamp-1 text-xs text-muted-foreground">{{ subtitulo() }}</span>
      <ng-content />
    </span>
    <span class="flex-none text-end text-sm font-bold whitespace-nowrap tabular-nums" [class]="colorDelImporte()">
      <span class="sr-only">{{ signoAccesible() }}</span>
      <span aria-hidden="true">{{ signo() }}</span>{{ importe() }}
    </span>
  `,
})
export class FilaClasificadaComponent {
  readonly clase = input.required<ClaseDeMovimiento>();
  readonly descripcion = input.required<string>();
  readonly subtitulo = input('');
  readonly importe = input.required<string>();
  readonly tipo = input<TipoDeImporte>('neutro');
  readonly signoExplicito = input<string | undefined>(undefined);
  readonly icono = input<string | null>(null);
  readonly color = input<string | null>(null);
  readonly compacta = input(false);

  protected readonly claseDescripcion = computed(() => (this.compacta() ? 'truncate' : 'line-clamp-2 break-words'));
  protected readonly signo = computed(() => (this.signoExplicito() ?? signoDeTono(this.tipo())).replace('-', '−'));
  protected readonly signoAccesible = computed(
    () => this.signoExplicito()?.replace('−', '-') ?? SIGNO_ACCESIBLE[this.tipo()],
  );
  protected readonly colorDelImporte = computed(() => colorDeImporte(this.tipo()));
}
