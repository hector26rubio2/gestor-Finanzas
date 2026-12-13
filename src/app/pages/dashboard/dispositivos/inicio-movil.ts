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
import { InicioAvisosComponent } from '../bloques/inicio-avisos';
import { InicioCategoriaLocalComponent } from '../bloques/inicio-categoria-local';
import { InicioFiltrosComponent } from '../bloques/inicio-filtros';
import { InicioKpisComponent } from '../bloques/inicio-kpis';
import { InicioOverlaysComponent } from '../bloques/inicio-overlays';
import { InicioPersonalizarComponent } from '../bloques/inicio-personalizar';
import { InicioPresupuestosComponent } from '../bloques/inicio-presupuestos';
import { InicioRecientesListaComponent } from '../bloques/inicio-recientes-lista';
import { InicioWidgetCuerpoComponent } from '../bloques/inicio-widget-cuerpo';
import { ComparativosComponent } from '../comparativos/comparativos';
import { DashboardFachada } from '../dashboard-fachada';
import { CategoryListComponent } from '../widgets/category-list/category-list';
import { ResumenAgendaComponent } from '../resumen/agenda/agenda';
import { ResumenDeudoresComponent } from '../resumen/deudores/deudores';
import { ResumenTarjetasComponent } from '../resumen/tarjetas/tarjetas';
import { SelectorDeTablerosComponent } from '../tableros/selector-de-tableros';

const CATEGORIAS_VISIBLES = 4;
const TIPOS_DE_LISTA: readonly Widget['type'][] = ['categories', 'accounts', 'statusBars', 'card', 'colorScale'];

@Component({
  selector: 'fin-inicio-movil',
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
    textoDelPeriodo(this.f.seleccionDePeriodo(), this.f.store.preferences().locale, (numero) =>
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
      this.f.puedePersonalizar() && !this.f.enResumen() && !this.f.nadaQueMostrar()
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
