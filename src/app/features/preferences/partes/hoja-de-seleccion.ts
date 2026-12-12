import { Component, input, model, output } from '@angular/core';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon';
import type { UiOption } from '@ui/select';

@Component({
  selector: 'app-hoja-de-seleccion',
  imports: [HojaComponent, IconComponent],
  host: { class: 'contents' },
  template: `
    <fin-hoja [abierta]="abierta()" (abiertaChange)="abierta.set($event)" [titulo]="titulo()" [subtitulo]="subtitulo()">
      <ul class="flex flex-col gap-1" role="radiogroup" [attr.aria-label]="titulo()" data-slot="opciones-de-seleccion">
        @for (opcion of opciones(); track opcion.value) {
          <li>
            <button
              type="button"
              role="radio"
              class="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl px-3 text-start font-medium hover:bg-accent/60 focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50"
              [class]="valor() === opcion.value ? 'bg-accent text-primary' : ''"
              [attr.aria-checked]="valor() === opcion.value"
              [disabled]="deshabilitado()"
              (click)="elegida.emit(opcion.value)"
            >
              {{ opcion.label }}
              @if (valor() === opcion.value) {
                <fin-icon name="check" class="text-primary" />
              }
            </button>
          </li>
        }
      </ul>
      @if (nota()) {
        <p class="mt-3 text-xs text-muted-foreground" data-slot="nota-de-seleccion">{{ nota() }}</p>
      }
    </fin-hoja>
  `,
})
export class HojaDeSeleccionComponent {
  readonly abierta = model(false);
  readonly titulo = input.required<string>();
  readonly subtitulo = input('');
  readonly opciones = input.required<readonly UiOption[]>();
  readonly valor = input('');
  readonly deshabilitado = input(false);
  readonly nota = input('');
  readonly elegida = output<string>();
}
