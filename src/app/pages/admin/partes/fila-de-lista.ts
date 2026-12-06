import { Component, input, output } from '@angular/core';
import { IconComponent, IconName } from '@ui/icon';

@Component({
  selector: 'app-fila-de-lista',
  imports: [IconComponent],
  host: { class: 'block min-w-0', 'data-slot': 'fila-de-lista' },
  template: `
    <button
      type="button"
      class="flex min-h-[4.5rem] w-full min-w-0 items-center gap-3 rounded-xl px-3 py-2 text-start transition-colors hover:bg-accent/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      (click)="abierta.emit()"
    >
      <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-primary">
        <fin-icon [name]="icono()" />
      </span>
      <span class="grid min-w-0 flex-1">
        <strong class="truncate text-sm" [attr.title]="titulo()">{{ titulo() }}</strong>
        <small class="line-clamp-2 text-xs text-muted-foreground [overflow-wrap:anywhere]">{{ detalle() }}</small>
      </span>
      <span class="flex min-w-0 shrink-0 flex-col items-end gap-1">
        <ng-content />
      </span>
      <fin-icon name="next" class="shrink-0 text-muted-foreground" />
    </button>
  `,
})
export class FilaDeListaComponent {
  readonly titulo = input.required<string>();
  readonly detalle = input('');
  readonly icono = input.required<IconName>();
  readonly abierta = output<void>();
}
