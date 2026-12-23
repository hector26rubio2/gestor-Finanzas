import { Component, input, model, output } from '@angular/core';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon';
import type { UiOption } from '@ui/select';

@Component({
  selector: 'app-hoja-de-opciones',
  imports: [HojaComponent, IconComponent],
  host: { class: 'contents' },
  template: `
    <fin-hoja [abierta]="abierta()" (abiertaChange)="abierta.set($event)" [titulo]="titulo()">
      @if (previsualizar()) {
        <fieldset class="grid min-w-0 gap-1">
          <legend class="sr-only">{{ titulo() }}</legend>
          @for (opcion of opciones(); track opcion.value) {
            <label class="relative block">
              <input
                type="radio"
                name="tema-de-acceso"
                class="peer absolute inset-0 h-full w-full cursor-pointer opacity-0"
                [value]="opcion.value"
                [checked]="valor() === opcion.value"
                [attr.tabindex]="valor() === opcion.value ? null : -1"
                (change)="elegida.emit(opcion.value)"
                (click)="cerrarConPuntero($event)"
                (keydown.enter)="abierta.set(false)"
              />
              <span
                class="flex min-h-12 items-center justify-between gap-3 rounded-xl px-3 font-medium peer-hover:bg-accent/60 peer-focus-visible:outline-2 peer-focus-visible:-outline-offset-2 peer-focus-visible:outline-ring"
                [class]="valor() === opcion.value ? 'bg-accent text-primary' : ''"
              >
                {{ opcion.label }}
                @if (valor() === opcion.value) {
                  <fin-icon name="check" aria-hidden="true" class="text-primary" />
                }
              </span>
            </label>
          }
        </fieldset>
      } @else {
        <ul class="flex flex-col gap-1" role="radiogroup" [attr.aria-label]="titulo()">
          @for (opcion of opciones(); track opcion.value) {
            <li>
              <button
                type="button"
                role="radio"
                class="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl px-3 text-start font-medium hover:bg-accent/60 focus-visible:outline-2 focus-visible:outline-ring"
                [class]="valor() === opcion.value ? 'bg-accent text-primary' : ''"
                [attr.aria-checked]="valor() === opcion.value"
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
      }
    </fin-hoja>
  `,
})
export class HojaDeOpcionesComponent {
  readonly abierta = model(false);
  readonly titulo = input.required<string>();
  readonly opciones = input.required<readonly UiOption[]>();
  readonly valor = input('');
  readonly previsualizar = input(false);
  readonly elegida = output<string>();

  protected cerrarConPuntero(evento: MouseEvent): void {
    if (evento.detail > 0) this.abierta.set(false);
  }
}
