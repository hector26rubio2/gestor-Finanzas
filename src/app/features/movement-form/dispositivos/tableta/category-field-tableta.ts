import { Component } from '@angular/core';
import { ControlContainer, FormsModule, NgForm } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { IconoDeMovimientoComponent } from '@shared/movements';
import { FieldComponent } from '@ui/field/field';
import { BotonDeAltaComponent, CancelarConEscape } from '@ui/select-or-create';
import { MovementCategoryFieldComponent } from '../../category-field/category-field';

@Component({
  selector: 'fin-movement-category-field-tableta',
  imports: [
    BotonDeAltaComponent,
    CancelarConEscape,
    FieldComponent,
    FormsModule,
    HlmButton,
    HlmInput,
    IconoDeMovimientoComponent,
  ],
  host: { class: 'grid min-w-0 content-start gap-3', 'data-slot': 'categorias-tableta' },
  viewProviders: [{ provide: ControlContainer, useExisting: NgForm }],
  template: `
    <div class="flex min-w-0 flex-col gap-2" data-tour="form-categoria">
      <div class="flex items-center justify-between gap-2">
        <span class="text-xs font-medium text-muted-foreground" id="categoria-tableta-etiqueta">{{
          i18n.t('form.movement.field.category')
        }}</span>
        @if (puedeCrear()) {
          <fin-boton-de-alta
            data-tour="form-categoria-nueva"
            [etiqueta]="i18n.t('form.movement.category.add')"
            [abierto]="creando()"
            (alternar)="creando.set(!creando())"
          />
        }
      </div>
      @if (todas().length === 0) {
        <p class="text-sm text-muted-foreground" data-slot="categorias-vacias">
          {{ i18n.t('form.movement.category.none') }}
        </p>
      } @else {
        <div
          role="radiogroup"
          aria-labelledby="categoria-tableta-etiqueta"
          class="grid max-h-72 grid-cols-[repeat(auto-fill,minmax(5.75rem,1fr))] gap-2 overflow-y-auto rounded-xl bg-muted/40 p-2"
          data-slot="rejilla-de-categorias"
          [attr.aria-invalid]="mensaje() ? true : null"
        >
          @for (nombre of todas(); track nombre) {
            @let activa = model['category'] === nombre;
            <button
              type="button"
              role="radio"
              class="flex min-h-[4.75rem] min-w-0 flex-col items-center justify-start gap-1.5 rounded-xl px-1 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              [class]="activa ? 'bg-accent ring-2 ring-primary' : 'bg-card hover:bg-accent/60'"
              [attr.aria-checked]="activa"
              data-slot="categoria-icono"
              (click)="elegir(nombre)"
            >
              <fin-icono-de-movimiento
                [clase]="clase()"
                [icono]="iconoDe(nombre)"
                [color]="colorDe(nombre)"
                [cuadrado]="true"
                [grande]="true"
              />
              <span class="w-full text-center text-sm leading-tight font-medium break-words">{{ nombre }}</span>
            </button>
          }
        </div>
      }
      @if (mensaje()) {
        <p class="text-xs text-destructive" role="alert">{{ mensaje() }}</p>
      }
    </div>
    @if (creando()) {
      <fin-field
        finCancelarConEscape
        (cancelar)="creando.set(false)"
        data-tour="form-categoria-alta"
        [label]="i18n.t('form.movement.category.add')"
      >
        <div class="flex items-center gap-2">
          <input
            hlmInput
            class="min-h-11 min-w-0 flex-1"
            type="text"
            name="nuevaCategoria"
            [ngModel]="nombreNuevo()"
            (ngModelChange)="nombreNuevo.set($event)"
            (keydown.enter)="$event.preventDefault(); agregar()"
          />
          <button
            hlmBtn
            type="button"
            class="min-h-11"
            [disabled]="!nombreNuevo().trim() || guardando()"
            (click)="agregar()"
          >
            {{ i18n.t('form.actions.add') }}
          </button>
        </div>
      </fin-field>
    }
  `,
})
export class MovementCategoryFieldTabletaComponent extends MovementCategoryFieldComponent {
  protected todas(): readonly string[] {
    return this.categoryOptions()
      .map((opcion) => opcion.value)
      .filter((valor) => valor !== '');
  }
}
