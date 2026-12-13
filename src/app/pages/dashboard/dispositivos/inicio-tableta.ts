import { Component, computed, inject, signal } from '@angular/core';
import { BienvenidaBetaComponent } from '@features/bienvenida-beta';
import { HlmButton } from '@spartan-ng/helm/button';
import { ChartCardComponent, ChartComponent } from '@ui/chart';
import { CarruselPaginasComponent, PaginaDirective } from '@ui/carrusel-paginas';
import { compactMoney } from '@shared/utils';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon';
import { IndicadorComponent } from '@ui/indicador';
import { SegmentedComponent } from '@ui/segmented/segmented';
import { SelectorPeriodoComponent } from '@ui/selector-periodo';
import { SkeletonComponent } from '@ui/skeleton';
import { TarjetaDestacadaComponent } from '@ui/tarjeta-destacada';
import { InicioAvisosComponent } from '../bloques/inicio-avisos';
import { InicioCategoriaLocalComponent } from '../bloques/inicio-categoria-local';
import { InicioFiltrosComponent } from '../bloques/inicio-filtros';
import { InicioKpisComponent } from '../bloques/inicio-kpis';
import { InicioOverlaysComponent } from '../bloques/inicio-overlays';
import { InicioPersonalizarComponent } from '../bloques/inicio-personalizar';
import { InicioPresupuestosComponent } from '../bloques/inicio-presupuestos';
import { InicioRecientesListaComponent } from '../bloques/inicio-recientes-lista';
import { InicioWidgetControlesComponent } from '../bloques/inicio-widget-controles';
import { InicioWidgetCuerpoComponent } from '../bloques/inicio-widget-cuerpo';
import { ComparativosComponent } from '../comparativos/comparativos';
import { DashboardFachada } from '../dashboard-fachada';
import { CategoryListComponent } from '../widgets/category-list/category-list';
import { ResumenAgendaComponent } from '../resumen/agenda/agenda';
import { ResumenDeudoresComponent } from '../resumen/deudores/deudores';
import { ResumenTarjetasComponent } from '../resumen/tarjetas/tarjetas';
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
    IndicadorComponent,
    InicioAvisosComponent,
    InicioCategoriaLocalComponent,
    InicioFiltrosComponent,
    InicioKpisComponent,
    InicioOverlaysComponent,
    InicioPersonalizarComponent,
    InicioPresupuestosComponent,
    InicioRecientesListaComponent,
    InicioWidgetControlesComponent,
    InicioWidgetCuerpoComponent,
    PaginaDirective,
    ResumenAgendaComponent,
    ResumenDeudoresComponent,
    ResumenTarjetasComponent,
    SegmentedComponent,
    SelectorDeTablerosComponent,
    SelectorPeriodoComponent,
    SkeletonComponent,
    TarjetaDestacadaComponent,
  ],
  host: { class: 'block min-w-0', 'data-slot': 'inicio-tableta' },
  templateUrl: './inicio-tableta.html',
})
export class InicioTabletaComponent {
  readonly f = inject(DashboardFachada);
  readonly cifrasOcultas = signal(false);
  readonly paginasDeResumen = computed(() => {
    const visuales = this.f.visuales();
    return [
      ...(visuales.flujo ? [this.f.i18n.t('summary.flow.titleDirect')] : []),
      ...(visuales.categorias ? [this.f.i18n.t('summary.categories.title')] : []),
      ...(this.f.puedeVerTendencia() ? [this.f.i18n.t('dashboard.widget.trend.title')] : []),
    ];
  });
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
