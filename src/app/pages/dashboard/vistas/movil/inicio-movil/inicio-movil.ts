import { Component, computed, inject, signal } from '@angular/core';
import { ponerAccionDeCabecera } from '@shared/header-actions.service';
import { BienvenidaBetaComponent } from '@features/bienvenida-beta';
import type { Widget } from '@shared/tablero/dashboard.model';
import { HlmButton } from '@spartan-ng/helm/button';
import { ChartCardComponent, ChartComponent } from '@ui/chart';
import { CarruselPaginasComponent, PaginaDirective } from '@ui/carrusel-paginas';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon';
import { IndicadorComponent } from '@ui/indicador';
import { SelectorPeriodoComponent } from '@ui/selector-periodo';
import { textoDelPeriodo } from '@ui/selector-periodo/periodo';
import { SkeletonComponent } from '@ui/skeleton';
import { TarjetaDestacadaComponent } from '@ui/tarjeta-destacada';
import { InicioAvisosComponent } from '../../../componentes/inicio-avisos/inicio-avisos';
import { InicioCategoriaLocalComponent } from '../../../componentes/inicio-categoria-local/inicio-categoria-local';
import { InicioFiltrosComponent } from '../../../componentes/inicio-filtros/inicio-filtros';
import { InicioKpisComponent } from '../../../componentes/inicio-kpis/inicio-kpis';
import { InicioOverlaysComponent } from '../../../componentes/inicio-overlays/inicio-overlays';
import { InicioPersonalizarComponent } from '../../../componentes/inicio-personalizar/inicio-personalizar';
import { InicioPresupuestosComponent } from '../../../componentes/inicio-presupuestos/inicio-presupuestos';
import { InicioRecientesListaComponent } from '../../../componentes/inicio-recientes-lista/inicio-recientes-lista';
import { InicioWidgetCuerpoComponent } from '../../../componentes/inicio-widget-cuerpo/inicio-widget-cuerpo';
import { ComparativosComponent } from '../../../comparativos/comparativos';
import { InicioEstadisticaComponent } from '../../../componentes/inicio-estadistica/inicio-estadistica';
import { DashboardFachada } from '../../../dashboard.fachada';
import { CategoryListComponent } from '../../../widgets/category-list/category-list';
import { ResumenAgendaComponent } from '../../../componentes/resumen-agenda/resumen-agenda';
import { ResumenDeudoresComponent } from '../../../componentes/resumen-deudores/resumen-deudores';
import { ResumenTarjetasComponent } from '../../../componentes/resumen-tarjetas/resumen-tarjetas';
import { SelectorDeTablerosComponent } from '../../../tableros/selector-de-tableros';

const CATEGORIAS_VISIBLES = 4;
const TIPOS_DE_LISTA: readonly Widget['type'][] = ['categories', 'accounts', 'statusBars', 'card', 'colorScale'];

@Component({
  selector: 'fin-inicio-movil',
  imports: [
    InicioEstadisticaComponent,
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
    InicioWidgetCuerpoComponent,
    PaginaDirective,
    ResumenAgendaComponent,
    ResumenDeudoresComponent,
    ResumenTarjetasComponent,
    SelectorDeTablerosComponent,
    SelectorPeriodoComponent,
    SkeletonComponent,
    TarjetaDestacadaComponent,
  ],
  host: { class: 'block min-w-0', 'data-slot': 'inicio-movil' },
  templateUrl: './inicio-movil.html',
})
export class InicioMovilComponent {
  readonly f = inject(DashboardFachada);
  readonly cifrasOcultas = signal(false);
  readonly categoriasAbiertas = signal(false);
  readonly categoriasVisibles = computed(() => this.f.categoryDistribution().slice(0, CATEGORIAS_VISIBLES));
  readonly hayMasCategorias = computed(() => this.f.categoryDistribution().length > CATEGORIAS_VISIBLES);
  readonly pistaDelPeriodo = computed(() =>
    textoDelPeriodo(this.f.seleccionDePeriodo(), this.f.idioma(), (numero) =>
      this.f.i18n.t('periodSelector.weekLabel', { n: numero }),
    ),
  );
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
  readonly etiquetasDelTablero = computed(() => [
    ...this.widgetsDelTablero().map((widget) => widget.title),
    ...(this.f.hayComparativos() ? [this.f.i18n.t('summary.variation.title')] : []),
  ]);

  constructor() {
    ponerAccionDeCabecera(() =>
      this.f.puedePersonalizar() && this.f.vista() === 'tablero' && !this.f.nadaQueMostrar()
        ? {
            icono: 'settings',
            etiqueta: this.f.customizing()
              ? this.f.i18n.t('dashboard.actions.finish')
              : this.f.i18n.t('dashboard.actions.customize'),
            ejecutar: () => this.alternarPersonalizacion(),
            tour: 'dashboard-personalizar',
            presionada: this.f.customizing(),
          }
        : null,
    );
  }

  esLista(widget: Widget): boolean {
    return TIPOS_DE_LISTA.includes(widget.type);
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
