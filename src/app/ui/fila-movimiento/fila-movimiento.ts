import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CategoryIconComponent } from '@ui/category-icon';

export type TipoDeImporte = 'ingreso' | 'gasto' | 'neutro';

const SIGNO: Readonly<Record<TipoDeImporte, string>> = { ingreso: '+', gasto: '−', neutro: '' };
const COLOR: Readonly<Record<TipoDeImporte, string>> = {
  ingreso: 'text-success',
  gasto: 'text-destructive',
  neutro: 'text-foreground',
};

@Component({
  selector: 'fin-fila-movimiento',
  imports: [CategoryIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'data-slot': 'fila-movimiento', class: 'flex min-h-14 min-w-0 items-center gap-3 py-2' },
  template: `
    <span
      class="grid size-10 shrink-0 place-items-center rounded-full text-lg"
      [class.bg-accent]="!color()"
      [class.text-primary]="!color()"
      [style.background]="fondo()"
      [style.color]="color() || null"
    >
      <fin-category-icon [icon]="icono()" />
    </span>
    <span class="grid min-w-0 flex-1">
      <span class="line-clamp-2 text-sm font-semibold break-words">{{ descripcion() }}</span>
      <span class="truncate text-xs text-muted-foreground">{{ categoria() }}</span>
    </span>
    <span class="flex-none text-end text-sm font-bold whitespace-nowrap tabular-nums" [class]="colorDelImporte()">
      <span class="sr-only">{{ tipo() === 'ingreso' ? '+' : tipo() === 'gasto' ? '-' : '' }}</span>
      <span aria-hidden="true">{{ signo() }}</span> {{ importe() }}
    </span>
  `,
})
export class FilaMovimientoComponent {
  readonly descripcion = input.required<string>();
  readonly categoria = input('');
  readonly icono = input<string | null>('');
  readonly color = input<string | null>(null);
  readonly importe = input.required<string>();
  readonly tipo = input<TipoDeImporte>('neutro');
  readonly signo = computed(() => SIGNO[this.tipo()]);
  readonly colorDelImporte = computed(() => COLOR[this.tipo()]);
  readonly fondo = computed(() => {
    const color = this.color();
    return color ? `color-mix(in srgb, ${color} 16%, var(--surface))` : null;
  });
}
