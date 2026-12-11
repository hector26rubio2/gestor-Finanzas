import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CategoryIconComponent } from '@ui/category-icon';
import { TipoDeImporte } from '@ui/fila-movimiento';
import { IconComponent } from '@ui/icon/icon';
import { ClaseDeMovimiento, presentacionDeClase } from './movimiento-presentacion';

const SIGNO: Readonly<Record<TipoDeImporte, string>> = { ingreso: '+', gasto: '−', neutro: '' };
const SIGNO_ACCESIBLE: Readonly<Record<TipoDeImporte, string>> = { ingreso: '+', gasto: '-', neutro: '' };
const COLOR: Readonly<Record<TipoDeImporte, string>> = {
  ingreso: 'text-success',
  gasto: 'text-destructive',
  neutro: 'text-foreground',
};

@Component({
  selector: 'fin-fila-clasificada',
  imports: [CategoryIconComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'data-slot': 'fila-clasificada', class: 'flex min-h-14 min-w-0 items-center gap-3 py-2' },
  template: `
    @if (iconoDeCategoria(); as icono) {
      <span
        class="grid size-10 shrink-0 place-items-center text-lg"
        [class]="formaIcono()"
        [attr.data-clase]="clase()"
        [style.background]="fondo()"
        [style.color]="color()"
      >
        <fin-category-icon [icon]="icono" />
      </span>
    } @else {
      <span
        class="grid size-10 shrink-0 place-items-center text-lg"
        [attr.data-clase]="clase()"
        [class]="formaIcono() + ' ' + presentacion().tono"
      >
        <fin-icon [name]="presentacion().icono" />
      </span>
    }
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
  readonly icono = input<string | null>(null);
  readonly color = input<string | null>(null);
  readonly compacta = input(false);

  protected readonly iconoDeCategoria = computed(() =>
    this.clase() === 'ingreso' || this.clase() === 'gasto' ? this.icono() : null,
  );
  protected readonly formaIcono = computed(() => (this.compacta() ? 'rounded-xl' : 'rounded-full'));
  protected readonly claseDescripcion = computed(() => (this.compacta() ? 'truncate' : 'line-clamp-2 break-words'));
  protected readonly presentacion = computed(() => presentacionDeClase(this.clase()));
  protected readonly signo = computed(() => SIGNO[this.tipo()]);
  protected readonly signoAccesible = computed(() => SIGNO_ACCESIBLE[this.tipo()]);
  protected readonly colorDelImporte = computed(() => COLOR[this.tipo()]);
  protected readonly fondo = computed(() => {
    const color = this.color();
    return color ? `color-mix(in srgb, ${color} 16%, var(--surface))` : null;
  });
}
