import { NgTemplateOutlet } from '@angular/common';
import { AfterViewInit, Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { ponerAccionDeCabecera } from '@shared/header-actions.service';
import { IconComponent } from '@ui/icon/icon';
import { Pantalla } from '@ui/pantalla';
import { SearchFieldComponent } from '@ui/search-field';
import { SegmentedComponent } from '@ui/segmented/segmented';
import { MovimientosFachada, enfocarBusquedaSiPiden } from '../movimientos-fachada';
import { MovimientosTabletaDetalleComponent } from './movimientos-tableta-detalle';
import { MovimientosTabletaFiltrosComponent } from './movimientos-tableta-filtros';
import { MovimientosTabletaListaComponent } from './movimientos-tableta-lista';
import { MovimientosTabletaRielComponent } from './movimientos-tableta-riel';
import { MovimientosTabletaResumenComponent } from './movimientos-tableta-resumen';
import { idVigente } from './movimientos-tableta-seleccion';

@Component({
  selector: 'app-movimientos-tableta',
  imports: [
    HlmButton,
    NgTemplateOutlet,
    HlmPopoverImports,
    IconComponent,
    SearchFieldComponent,
    SegmentedComponent,
    MovimientosTabletaDetalleComponent,
    MovimientosTabletaFiltrosComponent,
    MovimientosTabletaListaComponent,
    MovimientosTabletaResumenComponent,
    MovimientosTabletaRielComponent,
  ],
  templateUrl: './movimientos-tableta.html',
  host: { class: 'block min-w-0', 'data-slot': 'movimientos-tableta', '[attr.data-orientacion]': 'orientacion()' },
})
export class MovimientosTabletaComponent implements AfterViewInit {
  protected readonly f = inject(MovimientosFachada);
  protected readonly pantalla = inject(Pantalla);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panelLateral');

  protected readonly orientacion = this.pantalla.orientacion;
  private readonly elegido = signal<string | null>(null);
  protected readonly seleccionado = computed(() =>
    idVigente(
      this.f.movimientosVisibles().map((movimiento) => movimiento.id),
      this.elegido(),
    ),
  );
  protected readonly movimientoElegido = computed(
    () => this.f.movimientosVisibles().find((movimiento) => movimiento.id === this.seleccionado()) ?? null,
  );
  protected readonly periodosRapidos = computed(() =>
    this.f.periodosDeChips().map((periodo) => ({ value: periodo.periodo, label: periodo.label })),
  );

  constructor() {
    ponerAccionDeCabecera(() => this.f.accionDeCabecera());
    effect(() => {
      if (this.orientacion() === 'vertical' && this.movimientoElegido()) {
        queueMicrotask(() => this.panel()?.nativeElement.focus({ preventScroll: true }));
      }
    });
  }

  ngAfterViewInit(): void {
    enfocarBusquedaSiPiden(this.host.nativeElement, this.f);
  }

  protected elegir(id: string | null): void {
    this.elegido.set(id);
  }

  protected cerrarPanel(): void {
    this.elegido.set(null);
    queueMicrotask(() => this.host.nativeElement.querySelector<HTMLElement>('[role=listbox]')?.focus());
  }
}
