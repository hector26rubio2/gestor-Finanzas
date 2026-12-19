import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { ChipFiltroComponent } from '@ui/chips';
import { HojaComponent } from '@ui/hoja';
import { SegmentedComponent } from '@ui/segmented/segmented';
import { UiSelectComponent } from '@ui/select';
import { UiSelectOrCreateComponent } from '@ui/select-or-create';
import { MovementsFachada } from '../../../movements.fachada';

@Component({
  selector: 'app-movimientos-hoja-filtros',
  imports: [
    FormsModule,
    HlmButton,
    ChipFiltroComponent,
    HojaComponent,
    SegmentedComponent,
    UiSelectComponent,
    UiSelectOrCreateComponent,
  ],
  template: `
    <fin-hoja [titulo]="f.i18n.t('movements.filters.title')" [(abierta)]="f.filtrosAbiertos">
      <div class="grid gap-5" data-slot="hoja-filtros">
        <section class="grid gap-2" [attr.aria-label]="f.i18n.t('movements.filters.type')">
          <h3 class="text-xs font-semibold text-muted-foreground">{{ f.i18n.t('movements.filters.type') }}</h3>
          <fin-segmented
            [value]="f.tipoElegido()"
            [options]="f.opcionesDeTipo()"
            [ariaLabel]="f.i18n.t('movements.filters.type')"
            (valueChange)="f.elegirTipo($event)"
          />
        </section>
        <section class="grid gap-2" role="group" [attr.aria-label]="f.i18n.t('movements.filters.account')">
          <h3 class="text-xs font-semibold text-muted-foreground">{{ f.i18n.t('movements.filters.account') }}</h3>
          <fin-select
            data-slot="select-de-cuenta"
            [ngModel]="f.cuentaFiltrada()"
            (ngModelChange)="f.elegirCuenta($event)"
            [options]="f.opcionesDeCuentaEnHoja()"
            [ariaLabel]="f.i18n.t('movements.filters.account')"
          />
        </section>
        <section class="grid gap-2" role="group" [attr.aria-label]="f.i18n.t('movements.filters.category')">
          <h3 class="text-xs font-semibold text-muted-foreground">{{ f.i18n.t('movements.filters.category') }}</h3>
          @if (f.categoriasDeLaHojaEnLista()) {
            <fin-select
              data-slot="select-de-categoria"
              [ngModel]="f.categoriaElegida() ?? 'all'"
              (ngModelChange)="f.elegirCategoriaDeLista($event)"
              [options]="f.opcionesDeCategoriaEnHoja()"
              [ariaLabel]="f.i18n.t('movements.filters.category')"
            />
          } @else {
            <div class="flex flex-wrap gap-2" data-slot="chips-de-categoria-en-hoja">
              <fin-chip-filtro [activo]="f.categoriaElegida() === null" (pulsado)="f.elegirCategoria(null)">{{
                f.i18n.t('movements.chips.category.all')
              }}</fin-chip-filtro>
              @for (categoria of f.categoriasDeLaHoja(); track categoria) {
                <fin-chip-filtro
                  [activo]="f.categoriaElegida() === categoria"
                  (pulsado)="f.elegirCategoria(categoria)"
                  >{{ categoria }}</fin-chip-filtro
                >
              }
            </div>
          }
        </section>
        @if (f.opcionesDeInversion().length > 1) {
          <section class="grid min-w-0 gap-2" data-slot="filtro-de-inversion">
            <h3 class="text-xs font-semibold text-muted-foreground">{{ f.i18n.t('movements.filters.investment') }}</h3>
            <fin-select-or-create
              [ajustarAncho]="true"
              [options]="f.opcionesDeInversion()"
              [value]="f.inversionElegida() ?? ''"
              [ariaLabel]="f.i18n.t('movements.filters.investment')"
              [placeholder]="f.i18n.t('movements.filters.investmentUnfiltered')"
              (valueChange)="f.elegirInversion($event)"
            />
          </section>
        }
        @if (f.filtrosActivos()) {
          <div class="grid gap-2 border-t border-border pt-4" data-slot="hoja-acciones">
            <button hlmBtn variant="ghost" type="button" class="min-h-11" (click)="f.limpiarFiltros()">
              {{ f.i18n.t('movements.filters.clear') }}
            </button>
          </div>
        }
      </div>
    </fin-hoja>
  `,
})
export class MovimientosHojaFiltrosComponent {
  protected readonly f = inject(MovementsFachada);
}
