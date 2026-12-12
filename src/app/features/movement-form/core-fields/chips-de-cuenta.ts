import { Component, computed, inject, input, output } from '@angular/core';
import { ErroresDeFormulario } from '@ui/field';
import { UiOption } from '@ui/select/select';
import { TiraDePestanasDirective } from '@ui/tira-de-pestanas';

let contador = 0;

@Component({
  selector: 'fin-chips-de-cuenta',
  imports: [TiraDePestanasDirective],
  host: { class: 'flex min-w-0 flex-col gap-2' },
  template: `
    <div class="flex items-center justify-between gap-2">
      <span class="text-xs font-medium text-muted-foreground" [id]="idEtiqueta">{{ etiqueta() }}</span>
      <span class="flex items-center gap-2 [&_button]:size-11"><ng-content /></span>
    </div>
    <div
      finTiraDePestanas
      role="radiogroup"
      data-slot="chips-de-cuenta"
      class="no-scrollbar -mx-3 flex gap-2 overflow-x-auto px-3 py-1"
      [attr.aria-labelledby]="idEtiqueta"
      [attr.aria-invalid]="mensaje() ? true : null"
      [attr.aria-describedby]="mensaje() ? idError : null"
    >
      @for (opcion of opciones(); track opcion.value) {
        @let activa = opcion.value === valor();
        <button
          type="button"
          role="radio"
          class="inline-flex min-h-11 shrink-0 items-center rounded-full border px-3.5 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          [class]="
            activa
              ? 'border-primary bg-accent text-primary'
              : 'border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground'
          "
          [attr.aria-checked]="activa"
          [attr.data-active]="activa ? 'true' : null"
          (click)="elegir(opcion.value)"
        >
          {{ opcion.label }}
        </button>
      }
    </div>
    @if (mensaje()) {
      <p class="text-xs text-destructive" role="alert" [id]="idError">{{ mensaje() }}</p>
    }
  `,
})
export class ChipsDeCuentaComponent {
  private readonly errores = inject(ErroresDeFormulario, { optional: true });
  readonly etiqueta = input.required<string>();
  readonly opciones = input.required<readonly UiOption[]>();
  readonly valor = input('');
  readonly campo = input('');
  readonly elegida = output<string>();

  private readonly id = ++contador;
  readonly idEtiqueta = `fin-chips-cuenta-${this.id}`;
  readonly idError = `fin-chips-cuenta-error-${this.id}`;
  elegir(valor: string): void {
    if (this.campo()) this.errores?.limpiar(this.campo());
    this.elegida.emit(valor);
  }

  readonly mensaje = computed(() => (this.campo() ? (this.errores?.de(this.campo()) ?? '') : ''));
}
