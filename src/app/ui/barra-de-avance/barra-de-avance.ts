import { Component, computed, input } from '@angular/core';

export type NivelDeAvance = 'ok' | 'alerta' | 'excedido' | 'acento';

const COLOR_POR_NIVEL: Readonly<Record<NivelDeAvance, string>> = {
  ok: 'bg-success',
  acento: 'bg-primary',
  alerta: 'bg-warning',
  excedido: 'bg-destructive',
};

const ALTURA_POR_GROSOR = { fina: 'h-2', normal: 'h-2.5', gruesa: 'h-3' } as const;

@Component({
  selector: 'fin-barra-de-avance',
  host: { class: 'block' },
  template: `
    <div
      class="overflow-hidden rounded-full bg-muted"
      [class]="altura()"
      role="progressbar"
      aria-valuemin="0"
      aria-valuemax="100"
      [attr.aria-valuenow]="ancho()"
      [attr.aria-label]="etiqueta()"
    >
      <i
        class="block h-full rounded-full"
        [class]="color() ? '' : clasePorNivel()"
        [style.background-color]="color()"
        [style.width.%]="ancho()"
      ></i>
    </div>
  `,
})
export class BarraDeAvanceComponent {
  readonly porcentaje = input.required<number>();
  readonly nivel = input<NivelDeAvance>('acento');
  readonly etiqueta = input.required<string>();
  readonly grosor = input<'normal' | 'fina' | 'gruesa'>('normal');
  protected readonly altura = computed(() => ALTURA_POR_GROSOR[this.grosor()]);
  readonly ancho = computed(() => Math.min(100, Math.max(0, this.porcentaje())));
  readonly color = input<string | null>(null);
  readonly clasePorNivel = computed(() => COLOR_POR_NIVEL[this.nivel()]);
}
