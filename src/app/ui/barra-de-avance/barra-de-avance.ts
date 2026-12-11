import { Component, computed, input } from '@angular/core';

export type NivelDeAvance = 'ok' | 'alerta' | 'excedido' | 'acento';

const COLOR_POR_NIVEL: Readonly<Record<NivelDeAvance, string>> = {
  ok: 'bg-success',
  acento: 'bg-primary',
  alerta: 'bg-warning',
  excedido: 'bg-destructive',
};

@Component({
  selector: 'fin-barra-de-avance',
  host: { class: 'block' },
  template: `
    <div
      class="overflow-hidden rounded-full bg-muted"
      [class]="grosor() === 'fina' ? 'h-2' : 'h-2.5'"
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
  readonly grosor = input<'normal' | 'fina'>('normal');
  readonly ancho = computed(() => Math.min(100, Math.max(0, this.porcentaje())));
  readonly color = input<string | null>(null);
  readonly clasePorNivel = computed(() => COLOR_POR_NIVEL[this.nivel()]);
}
