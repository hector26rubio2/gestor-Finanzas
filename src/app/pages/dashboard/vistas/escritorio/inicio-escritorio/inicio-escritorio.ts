import { Component, ElementRef, afterRenderEffect, computed, inject, signal, viewChild } from '@angular/core';
import { BienvenidaBetaComponent } from '@features/bienvenida-beta';
import { CarruselPaginasComponent, PaginaDirective } from '@ui/carrusel-paginas';
import { PanelDerechoComponent } from '@ui/panel-derecho';
import { ChartCardComponent, ChartComponent } from '@ui/chart';
import { IndicadorComponent } from '@ui/indicador';
import { SegmentedComponent } from '@ui/segmented/segmented';
import { SelectorPeriodoComponent } from '@ui/selector-periodo';
import { SkeletonComponent } from '@ui/skeleton';
import { InicioAvisosComponent } from '../../../componentes/inicio-avisos/inicio-avisos';
import { InicioFiltrosComponent } from '../../../componentes/inicio-filtros/inicio-filtros';
import { InicioKpisComponent } from '../../../componentes/inicio-kpis/inicio-kpis';
import { InicioOverlaysComponent } from '../../../componentes/inicio-overlays/inicio-overlays';
import { InicioPersonalizarComponent } from '../../../componentes/inicio-personalizar/inicio-personalizar';
import { InicioPresupuestosComponent } from '../../../componentes/inicio-presupuestos/inicio-presupuestos';
import { InicioRecientesTablaComponent } from '../../../componentes/inicio-recientes-tabla/inicio-recientes-tabla';
import { InicioTableroGridComponent } from '../../../componentes/inicio-tablero-grid/inicio-tablero-grid';
import { InicioTablaExplorarComponent } from '../../../componentes/inicio-tabla-explorar/inicio-tabla-explorar';
import { ComparativosComponent } from '../../../comparativos/comparativos';
import { InicioEstadisticaComponent } from '../../../componentes/inicio-estadistica/inicio-estadistica';
import { DashboardFachada } from '../../../dashboard.fachada';
import { ResumenCuentasComponent } from '../../../componentes/resumen-cuentas/resumen-cuentas';
import { ResumenAgendaComponent } from '../../../componentes/resumen-agenda/resumen-agenda';
import { ResumenDeudoresComponent } from '../../../componentes/resumen-deudores/resumen-deudores';
import { ResumenTarjetasComponent } from '../../../componentes/resumen-tarjetas/resumen-tarjetas';
import { SelectorDeTablerosComponent } from '../../../tableros/selector-de-tableros';
import { CategoryListComponent } from '../../../widgets/category-list/category-list';

@Component({
  selector: 'fin-inicio-escritorio',
  imports: [
    InicioEstadisticaComponent,
    BienvenidaBetaComponent,
    CarruselPaginasComponent,
    PaginaDirective,
    PanelDerechoComponent,
    CategoryListComponent,
    ChartCardComponent,
    ChartComponent,
    ComparativosComponent,
    IndicadorComponent,
    InicioAvisosComponent,
    InicioFiltrosComponent,
    InicioKpisComponent,
    InicioOverlaysComponent,
    InicioPersonalizarComponent,
    InicioPresupuestosComponent,
    InicioRecientesTablaComponent,
    InicioTableroGridComponent,
    InicioTablaExplorarComponent,
    ResumenAgendaComponent,
    ResumenCuentasComponent,
    ResumenDeudoresComponent,
    ResumenTarjetasComponent,
    SegmentedComponent,
    SelectorDeTablerosComponent,
    SelectorPeriodoComponent,
    SkeletonComponent,
  ],
  host: { class: 'block h-full min-h-0 min-w-0', 'data-slot': 'inicio-escritorio' },
  templateUrl: './inicio-escritorio.html',
  styleUrl: './inicio-escritorio.css',
})
export class InicioEscritorioComponent {
  readonly f = inject(DashboardFachada);
  protected readonly hayPanelDerecho = computed(() => {
    const visuales = this.f.visuales();
    return (
      this.f.cuentasYTarjetas.visible() ||
      visuales.tarjetas ||
      visuales.agenda ||
      visuales.presupuestos ||
      visuales.deudores
    );
  });
  protected readonly cantidadDeKpis = computed(() => {
    const kpis = this.f.verKpis();
    return (kpis.balance ? 3 : 0) + Number(kpis.ingresos) + Number(kpis.gastos);
  });
  private readonly rielIndicadores = viewChild<ElementRef<HTMLElement>>('rielIndicadores');
  private readonly anchoIndicadores = signal(0);
  protected readonly kpisPorVista = computed(() => {
    const cantidad = this.cantidadDeKpis();
    const ancho = this.anchoIndicadores();
    const anchoMinimo = 145;
    const gap = 12;
    const flechas = 72;
    if (ancho >= cantidad * anchoMinimo + (cantidad - 1) * gap) return Math.max(1, cantidad);
    return Math.max(1, Math.min(cantidad, Math.floor((ancho - flechas + gap) / (anchoMinimo + gap))));
  });

  constructor() {
    afterRenderEffect((limpiar) => {
      const riel = this.rielIndicadores()?.nativeElement;
      if (!riel) return;
      const medir = () => this.anchoIndicadores.set(riel.clientWidth);
      medir();
      if (typeof ResizeObserver === 'undefined') return;
      const observer = new ResizeObserver(medir);
      observer.observe(riel);
      limpiar(() => observer.disconnect());
    });
  }
}
