import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type TonoDeEstado = 'exito' | 'aviso' | 'peligro' | 'info' | 'neutro';

const CLASES: Readonly<Record<TonoDeEstado, string>> = {
  exito: 'bg-success-soft text-foreground ring-1 ring-inset ring-success/35',
  aviso: 'bg-warning-soft text-warning',
  peligro: 'bg-danger-soft text-destructive',
  info: 'bg-info-soft text-primary',
  neutro: 'bg-muted text-muted-foreground',
};

@Component({
  selector: 'fin-chip-estado',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex' },
  template: `<span
    data-slot="chip-estado"
    class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap"
    [class]="clase()"
    ><ng-content
  /></span>`,
})
export class ChipEstadoComponent {
  readonly tono = input<TonoDeEstado>('neutro');
  readonly clase = computed(() => CLASES[this.tono()]);
}
