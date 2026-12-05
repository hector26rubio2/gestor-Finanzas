import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { P } from '@core/session';
import { ChipFiltroComponent } from '@ui/chips';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon/icon';
import { SegmentedComponent } from '@ui/segmented/segmented';
import { MovimientosFachada } from '../movimientos-fachada';

@Component({
  selector: 'app-movimientos-hoja-filtros',
  imports: [HlmButton, ChipFiltroComponent, HojaComponent, IconComponent, SegmentedComponent],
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
          <div class="flex flex-wrap gap-2">
            @for (opcion of f.opcionesDeCuenta(); track opcion.value) {
              <fin-chip-filtro
                [activo]="f.store.accountFilter() === opcion.value"
                (pulsado)="f.elegirCuenta(opcion.value)"
                >{{ opcion.label }}</fin-chip-filtro
              >
            }
          </div>
        </section>
        <section class="grid gap-2" role="group" [attr.aria-label]="f.i18n.t('movements.filters.category')">
          <h3 class="text-xs font-semibold text-muted-foreground">{{ f.i18n.t('movements.filters.category') }}</h3>
          <div class="flex flex-wrap gap-2">
            <fin-chip-filtro [activo]="f.categoriaElegida() === null" (pulsado)="f.elegirCategoria(null)">{{
              f.i18n.t('movements.chips.category.all')
            }}</fin-chip-filtro>
            @for (categoria of f.categoriasDeChips(); track categoria) {
              <fin-chip-filtro [activo]="f.categoriaElegida() === categoria" (pulsado)="f.elegirCategoria(categoria)">{{
                categoria
              }}</fin-chip-filtro>
            }
          </div>
        </section>
        <div class="grid gap-2 border-t border-border pt-4" data-slot="hoja-acciones">
          @if (f.filtrosActivos()) {
            <button hlmBtn variant="ghost" type="button" class="min-h-11" (click)="f.limpiarFiltros()">
              {{ f.i18n.t('movements.filters.clear') }}
            </button>
          }
          @if (f.can(P.movimientos.crear)) {
            <button hlmBtn variant="outline" type="button" class="min-h-11 justify-start" (click)="importar()">
              <fin-icon name="upload" /> {{ f.i18n.t('workspace.actions.importCsv') }}
            </button>
          }
          @if (f.can(P.movimientos.exportar)) {
            <button hlmBtn variant="outline" type="button" class="min-h-11 justify-start" (click)="exportar()">
              <fin-icon name="download" /> {{ f.i18n.t('workspace.actions.exportCsv') }}
            </button>
          }
          @if (f.can(P.cuentas.categorias.crear)) {
            <button hlmBtn variant="outline" type="button" class="min-h-11 justify-start" (click)="nuevaCategoria()">
              <fin-icon name="plus" /> {{ f.i18n.t('workspace.actions.newCategory') }}
            </button>
          }
        </div>
      </div>
    </fin-hoja>
  `,
})
export class MovimientosHojaFiltrosComponent {
  protected readonly f = inject(MovimientosFachada);
  protected readonly P = P;

  protected importar(): void {
    this.f.filtrosAbiertos.set(false);
    this.f.abrirImportar();
  }
  protected exportar(): void {
    this.f.filtrosAbiertos.set(false);
    this.f.exportMovements();
  }
  protected nuevaCategoria(): void {
    this.f.filtrosAbiertos.set(false);
    this.f.store.form.set({ kind: 'category' });
  }
}
