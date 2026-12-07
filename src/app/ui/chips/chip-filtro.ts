import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'fin-chip-filtro',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex' },
  template: `
    <button
      type="button"
      data-slot="chip-filtro"
      class="inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3.5 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      [class]="
        activo()
          ? 'border-primary bg-accent text-foreground'
          : 'border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted'
      "
      [attr.aria-pressed]="activo()"
      [disabled]="deshabilitado()"
      (click)="pulsado.emit()"
    >
      <ng-content />
    </button>
  `,
})
export class ChipFiltroComponent {
  readonly activo = input(false);
  readonly deshabilitado = input(false);
  readonly pulsado = output<void>();
}
