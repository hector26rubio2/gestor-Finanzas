import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { BienvenidaBetaComponent } from '@features/bienvenida-beta';
import { HlmButton } from '@spartan-ng/helm/button';
import { ChartCardComponent, ChartComponent } from '@ui/chart';
import { CarruselPaginasComponent, PaginaDirective } from '@ui/carrusel-paginas';
import { compactMoney } from '@shared/utils';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon';
import { Pantalla } from '@ui/pantalla';
import { SegmentedComponent } from '@ui/segmented/segmented';
import { SelectorPeriodoComponent } from '@ui/selector-periodo';
import { SkeletonComponent } from '@ui/skeleton';
import { InicioAvisosComponent } from '../bloques/inicio-avisos';
import { InicioCategoriaLocalComponent } from '../bloques/inicio-categoria-local';
import { InicioFiltrosComponent } from '../bloques/inicio-filtros';
import { InicioKpisComponent } from '../bloques/inicio-kpis';
import { InicioOverlaysComponent } from '../bloques/inicio-overlays';
import { InicioPersonalizarComponent } from '../bloques/inicio-personalizar';
import { InicioWidgetControlesComponent } from '../bloques/inicio-widget-controles';
import { InicioWidgetCuerpoComponent } from '../bloques/inicio-widget-cuerpo';
import { ComparativosComponent } from '../comparativos/comparativos';
import { DashboardFachada } from '../dashboard-fachada';
import { CategoryListComponent } from '../widgets/category-list/category-list';
import { ResumenTarjetasComponent } from '../resumen/tarjetas/tarjetas';
import { InicioRecientesListaComponent } from '../bloques/inicio-recientes-lista';
import { InicioTabletaIndicadoresComponent } from './tableta/inicio-tableta-indicadores';
import { InicioTabletaPersonasComponent } from './tableta/inicio-tableta-personas';
import { InicioTabletaPresupuestosComponent } from './tableta/inicio-tableta-presupuestos';
import { InicioTabletaProximosComponent } from './tableta/inicio-tableta-proximos';
import { InicioTabletaRecientesComponent } from './tableta/inicio-tableta-recientes';
import { InicioTabletaSaldoComponent } from './tableta/inicio-tableta-saldo';
import { SelectorDeTablerosComponent } from '../tableros/selector-de-tableros';

@Component({
  selector: 'fin-inicio-tableta',
  imports: [
    BienvenidaBetaComponent,
    CarruselPaginasComponent,
    CategoryListComponent,
    ChartCardComponent,
    ChartComponent,
    ComparativosComponent,
    HlmButton,
    HojaComponent,
    IconComponent,
    InicioAvisosComponent,
    InicioCategoriaLocalComponent,
    InicioFiltrosComponent,
    InicioKpisComponent,
    InicioOverlaysComponent,
    InicioPersonalizarComponent,
    InicioRecientesListaComponent,
    InicioWidgetControlesComponent,
    InicioWidgetCuerpoComponent,
    PaginaDirective,
    ResumenTarjetasComponent,
    SegmentedComponent,
    SelectorDeTablerosComponent,
    SelectorPeriodoComponent,
    SkeletonComponent,
    NgTemplateOutlet,
    InicioTabletaIndicadoresComponent,
    InicioTabletaPersonasComponent,
    InicioTabletaPresupuestosComponent,
    InicioTabletaProximosComponent,
    InicioTabletaRecientesComponent,
    InicioTabletaSaldoComponent,
  ],
  host: { class: 'block min-w-0', 'data-slot': 'inicio-tableta' },
  templateUrl: './inicio-tableta.html',
})
export class InicioTabletaComponent {
  readonly f = inject(DashboardFachada);
  readonly orientacion = inject(Pantalla).orientacion;
  readonly cifrasOcultas = signal(false);
  readonly widgetsDelTablero = computed(() =>
    this.f.layout
      .widgetFlow()
      .map((item) => this.f.widgetById(item.id))
      .filter((widget) => !!widget),
  );
  readonly etiquetasDelTablero = computed(() => this.widgetsDelTablero().map((widget) => widget.title));

  cifra(valor: number, umbral = 1_000_000): string {
    return Math.abs(valor) >= umbral ? compactMoney(valor, this.f.store.preferences().locale) : this.f.dinero(valor);
  }

  alternarPersonalizacion(): void {
    const activa = !this.f.customizing();
    this.f.customizing.set(activa);
    if (activa) this.f.abrirHoja('personalizar');
    else this.f.cerrarHoja();
  }

  alCambiarHoja(abierta: boolean, hoja: 'filtros' | 'personalizar' | 'mas'): void {
    if (abierta) this.f.abrirHoja(hoja);
    else if (this.f.hoja() === hoja) this.f.cerrarHoja();
  }
}
