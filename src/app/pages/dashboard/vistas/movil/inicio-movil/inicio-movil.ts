import { Component, computed, inject } from '@angular/core';
import { ponerAccionDeCabecera } from '@shared/header-actions.service';
import { BienvenidaBetaComponent } from '@features/bienvenida-beta';
import type { Widget } from '@shared/tablero/dashboard.model';
import { HlmButton } from '@spartan-ng/helm/button';
import { CarruselPaginasComponent, PaginaDirective } from '@ui/carrusel-paginas';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon';
import { SelectorPeriodoComponent } from '@ui/selector-periodo';
import { SkeletonComponent } from '@ui/skeleton';
import { SegmentedComponent } from '@ui/segmented/segmented';
import { InicioCifrasComponent } from '../../../componentes/inicio-cifras/inicio-cifras';
import { InicioGraficaComponent } from '../../../componentes/inicio-grafica/inicio-grafica';
import { InicioSaldoComponent } from '../../../componentes/inicio-saldo/inicio-saldo';
import { ResumenCuentasComponent } from '../../../componentes/resumen-cuentas/resumen-cuentas';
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
import { ResumenAgendaComponent } from '../../../componentes/resumen-agenda/resumen-agenda';
import { ResumenDeudoresComponent } from '../../../componentes/resumen-deudores/resumen-deudores';
import { ResumenTarjetasComponent } from '../../../componentes/resumen-tarjetas/resumen-tarjetas';
import { SelectorDeTablerosComponent } from '../../../tableros/selector-de-tableros';

const TIPOS_DE_LISTA: readonly Widget['type'][] = ['categories', 'accounts', 'statusBars', 'card', 'colorScale'];

@Component({
  selector: 'fin-inicio-movil',
  imports: [
    InicioEstadisticaComponent,
    BienvenidaBetaComponent,
    CarruselPaginasComponent,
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
    SegmentedComponent,
    InicioCifrasComponent,
    InicioGraficaComponent,
    InicioSaldoComponent,
    ResumenCuentasComponent,
  ],
  host: { class: 'block min-w-0', 'data-slot': 'inicio-movil' },
  templateUrl: './inicio-movil.html',
})
export class InicioMovilComponent {
  readonly f = inject(DashboardFachada);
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
