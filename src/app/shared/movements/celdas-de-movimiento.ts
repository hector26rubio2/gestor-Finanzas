import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CategoryIconComponent } from '@ui/category-icon';

export type TipoDeCelda = 'ingreso' | 'gasto' | 'neutro';

@Component({
  selector: 'fin-celda-descripcion',
  imports: [HlmTooltip, CategoryIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-w-0 items-center gap-2.5', 'data-slot': 'celda-descripcion' },
  template: `
    <span
      class="grid size-8 shrink-0 place-items-center rounded-full bg-accent text-primary"
      [style.background]="fondo()"
      [style.color]="color()"
      ><fin-category-icon [icon]="icono()"
    /></span>
    <span class="grid min-w-0">
      <span class="truncate font-medium text-foreground" data-slot="texto-de-movimiento" [hlmTooltip]="descripcion()">{{
        descripcion()
      }}</span>
      @if (categoria()) {
        <span class="truncate text-xs text-muted-foreground" [hlmTooltip]="categoria()">{{ categoria() }}</span>
      }
    </span>
  `,
})
export class CeldaDescripcionComponent {
  readonly descripcion = input.required<string>();
  readonly categoria = input<string>('');
  readonly icono = input<string>('tag');
  readonly color = input<string | null>(null);
  protected readonly fondo = computed(() =>
    this.color() ? `color-mix(in srgb, ${this.color()} 16%, var(--surface))` : null,
  );
}

@Component({
  selector: 'fin-celda-importe',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block text-end font-semibold whitespace-nowrap tabular-nums',
    'data-slot': 'celda-importe',
    '[class.text-success]': "tipo() === 'ingreso'",
    '[class.text-destructive]': "tipo() === 'gasto'",
  },
  template: `
    @if (tipo() === 'neutro') {
      {{ texto() }}
    } @else {
      <span class="sr-only">{{ tipo() === 'ingreso' ? '+' : '-' }}</span>
      <span aria-hidden="true">{{ tipo() === 'ingreso' ? '+' : '−' }}</span>
      {{ texto() }}
    }
  `,
})
export class CeldaImporteComponent {
  readonly texto = input.required<string>();
  readonly tipo = input<TipoDeCelda>('neutro');
}
