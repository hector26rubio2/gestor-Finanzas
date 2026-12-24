import { Component, input, output } from '@angular/core';
import { IconComponent, type IconName } from '@ui/icon';

let siguienteId = 0;

@Component({
  selector: 'app-fila-de-ajuste',
  imports: [IconComponent],
  host: { class: 'block min-w-0', 'data-slot': 'fila-de-ajuste' },
  template: `
    <button
      type="button"
      class="flex min-h-14 w-full items-center gap-3 px-4 text-start hover:bg-accent/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      [attr.aria-labelledby]="valor() ? etiquetaId + ' ' + valorId : etiquetaId"
      (click)="pulsada.emit()"
    >
      <span class="grid size-9 shrink-0 place-items-center rounded-xl bg-accent text-primary" aria-hidden="true">
        <fin-icon [name]="icono()" class="[--icon-size:20px]" />
      </span>
      <span class="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3 py-1">
        <span data-slot="etiqueta-ajuste" [id]="etiquetaId" class="font-semibold leading-tight wrap-anywhere">{{
          etiqueta() + ' '
        }}</span>
        @if (valor()) {
          <span
            data-slot="valor-ajuste"
            [id]="valorId"
            class="text-sm leading-tight text-muted-foreground wrap-anywhere"
            >{{ valor() }}</span
          >
        }
      </span>
      <fin-icon name="next" class="shrink-0 text-muted-foreground" aria-hidden="true" />
    </button>
  `,
})
export class FilaDeAjusteComponent {
  private readonly id = `ajuste-${siguienteId++}`;
  protected readonly etiquetaId = `${this.id}-etiqueta`;
  protected readonly valorId = `${this.id}-valor`;
  readonly icono = input.required<IconName>();
  readonly etiqueta = input.required<string>();
  readonly valor = input('');
  readonly pulsada = output<void>();
}
