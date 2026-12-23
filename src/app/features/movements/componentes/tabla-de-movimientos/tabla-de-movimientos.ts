import { Component, ElementRef, computed, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { CeldaDescripcionComponent, CeldaImporteComponent } from '@shared/movements';
import { ChipEstadoComponent } from '@ui/chips';
import { DataTableComponent, FinTableCellDirective } from '@ui/data-table';
import { SelectorPeriodoComponent } from '@ui/selector-periodo';
import { SkeletonComponent } from '@ui/skeleton';
import { UiSelectComponent } from '@ui/select';
import { TableZoneComponent } from '@ui/table-zone';
import { filtrarPorTexto } from '../../dominio/filtros-de-lista';
import { MovementsFachada } from '../../movements.fachada';
import { AgruparMovimientosComponent } from '../agrupar-movimientos';

@Component({
  selector: 'app-movimientos-tabla',
  imports: [
    FormsModule,
    AgruparMovimientosComponent,
    HlmTooltip,
    CeldaDescripcionComponent,
    CeldaImporteComponent,
    ChipEstadoComponent,
    DataTableComponent,
    FinTableCellDirective,
    SelectorPeriodoComponent,
    SkeletonComponent,
    UiSelectComponent,
    TableZoneComponent,
  ],
  templateUrl: './tabla-de-movimientos.html',
  host: { class: 'flex min-h-0 min-w-0 flex-1 flex-col', 'data-slot': 'movimientos-tabla' },
})
export class MovimientosTablaComponent {
  protected readonly f = inject(MovementsFachada);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly enTableta = input(false);
  readonly agruparEnPie = input(false);

  protected cambiarPagina(pagina: number): void {
    this.subirFilas();
    this.f.loadMovementPage(pagina);
  }

  protected cambiarTamano(tamano: number): void {
    this.subirFilas();
    this.f.changeMovementPageSize(tamano);
  }

  private subirFilas(): void {
    if (!this.enTableta()) return;
    const filas = this.elemento.nativeElement.querySelector<HTMLElement>('[data-testid=table-scroll]');
    if (filas) filas.scrollTop = 0;
  }

  protected readonly filasTableta = computed(() => filtrarPorTexto(this.f.filasVisibles(), this.f.busqueda()));
  protected readonly columnasTableta = computed(() =>
    this.f.columnasDeLaTabla().map((columna) => ({
      ...columna,
      prioridad: 1 as const,
      visibleEn: undefined,
      hideable: columna.key === 'description' ? false : columna.hideable,
      hidden: !['date', 'description', 'account', 'status', 'amount'].includes(columna.key),
    })),
  );
  readonly conFiltros = input(true);
  readonly compactarEscritorio = input(false);
}
