import { Component, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { ChipFiltroComponent } from '@ui/chips';
import { HojaComponent } from '@ui/hoja';
import { SegmentedComponent } from '@ui/segmented/segmented';
import { UiSelectComponent } from '@ui/select';
import { UiSelectOrCreateComponent } from '@ui/select-or-create';
import { SelectorPeriodoComponent } from '@ui/selector-periodo';
import { MovementsFachada } from '../../movements.fachada';

@Component({
  selector: 'app-movimientos-hoja-filtros',
  imports: [
    FormsModule,
    HlmButton,
    ChipFiltroComponent,
    HojaComponent,
    SegmentedComponent,
    SelectorPeriodoComponent,
    UiSelectComponent,
    UiSelectOrCreateComponent,
  ],
  template: `
    <fin-hoja [titulo]="f.i18n.t('movements.filters.title')" [(abierta)]="f.filtrosAbiertos">
      <div class="grid gap-5" data-slot="hoja-filtros">
        @if (conPeriodo()) {
          <section class="grid justify-items-start gap-2" [attr.aria-label]="f.i18n.t('movements.chips.periodLabel')">
            <h2 class="text-xs font-semibold text-muted-foreground">{{ f.i18n.t('movements.chips.periodLabel') }}</h2>
            <fin-selector-periodo
              [conFlechas]="false"
              [sinPeriodo]="f.sinPeriodo()"
              [seleccion]="f.seleccion()"
              (seleccionChange)="f.elegirSeleccion($event)"
            />
          </section>
        }
        <section class="grid gap-2" [attr.aria-label]="f.i18n.t('movements.filters.type')">
          <h2 class="text-xs font-semibold text-muted-foreground">{{ f.i18n.t('movements.filters.type') }}</h2>
          <fin-segmented
            [anchoCompleto]="true"
            [value]="f.tipoElegido()"
            [options]="f.opcionesDeTipo()"
            [ariaLabel]="f.i18n.t('movements.filters.type')"
            (valueChange)="f.elegirTipo($event)"
          />
        </section>
        <section class="grid gap-2" role="group" [attr.aria-label]="f.i18n.t('movements.filters.account')">
          <h2 class="text-xs font-semibold text-muted-foreground">{{ f.i18n.t('movements.filters.account') }}</h2>
          <fin-select
            data-slot="select-de-cuenta"
            [ngModel]="f.cuentaFiltrada()"
            (ngModelChange)="f.elegirCuenta($event)"
            [options]="f.opcionesDeCuentaEnHoja()"
            [ariaLabel]="f.i18n.t('movements.filters.account')"
          />
        </section>
        <section class="grid gap-2" role="group" [attr.aria-label]="f.i18n.t('movements.filters.category')">
          <h2 class="text-xs font-semibold text-muted-foreground">{{ f.i18n.t('movements.filters.category') }}</h2>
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
        @if (f.opcionesDeContraparte().length > 1) {
          <section class="grid min-w-0 gap-2" data-slot="filtro-de-contraparte">
            <h2 class="text-xs font-semibold text-muted-foreground">
              {{ f.i18n.t('movements.filters.counterparty') }}
            </h2>
            <fin-select-or-create
              [ajustarAncho]="true"
              [options]="f.opcionesDeContraparte()"
              [value]="f.contraparteElegida() ?? ''"
              [ariaLabel]="f.i18n.t('movements.filters.counterparty')"
              [placeholder]="f.i18n.t('movements.filters.counterpartyAll')"
              (valueChange)="f.elegirContraparte($event)"
            />
          </section>
        }
        @if (f.opcionesDePrestamo().length > 1 || f.prestamoElegido()) {
          <section class="grid min-w-0 gap-2" data-slot="filtro-de-prestamo">
            <h2 class="text-xs font-semibold text-muted-foreground">{{ f.i18n.t('movements.filters.loan') }}</h2>
            <fin-select-or-create
              [ajustarAncho]="true"
              [options]="f.opcionesDePrestamo()"
              [value]="f.prestamoElegido() ?? ''"
              [ariaLabel]="f.i18n.t('movements.filters.loan')"
              [placeholder]="f.i18n.t('movements.filters.loanAll')"
              (valueChange)="f.elegirPrestamo($event)"
            />
          </section>
        }
        @if (f.opcionesDeInversion().length > 1) {
          <section class="grid min-w-0 gap-2" data-slot="filtro-de-inversion">
            <h2 class="text-xs font-semibold text-muted-foreground">{{ f.i18n.t('movements.filters.investment') }}</h2>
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
      </div>
      <div hojaPie class="flex gap-3" data-slot="hoja-acciones">
        @if (f.filtrosActivos()) {
          <button
            hlmBtn
            variant="secondary"
            type="button"
            class="min-h-11 rounded-xl px-4 font-semibold"
            (click)="f.limpiarFiltros()"
          >
            {{ f.i18n.t('movements.filters.clear') }}
          </button>
        }
        <button
          hlmBtn
          type="button"
          class="min-h-11 flex-1 rounded-xl font-semibold"
          data-slot="aplicar-filtros"
          (click)="f.filtrosAbiertos.set(false)"
        >
          {{ f.i18n.t('periodSelector.apply') }}
        </button>
      </div>
    </fin-hoja>
  `,
})
export class MovimientosHojaFiltrosComponent {
  protected readonly f = inject(MovementsFachada);
  readonly conPeriodo = input(false);
}
