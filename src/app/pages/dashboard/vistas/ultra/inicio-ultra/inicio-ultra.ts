import { Component, inject } from '@angular/core';
import { BienvenidaBetaComponent } from '@features/bienvenida-beta';
import { ChartCardComponent, ChartComponent } from '@ui/chart';
import { IndicadorComponent } from '@ui/indicador';
import { PanelDerechoComponent } from '@ui/panel-derecho';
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
import { ResumenAgendaComponent } from '../../../componentes/resumen-agenda/resumen-agenda';
import { ResumenCuentasComponent } from '../../../componentes/resumen-cuentas/resumen-cuentas';
import { ResumenDeudoresComponent } from '../../../componentes/resumen-deudores/resumen-deudores';
import { ResumenTarjetasComponent } from '../../../componentes/resumen-tarjetas/resumen-tarjetas';
import { SelectorDeTablerosComponent } from '../../../tableros/selector-de-tableros';
import { CategoryListComponent } from '../../../widgets/category-list/category-list';

@Component({
  selector: 'fin-inicio-ultra',
  imports: [
    InicioEstadisticaComponent,
    BienvenidaBetaComponent,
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
    PanelDerechoComponent,
    ResumenAgendaComponent,
    ResumenCuentasComponent,
    ResumenDeudoresComponent,
    ResumenTarjetasComponent,
    SegmentedComponent,
    SelectorDeTablerosComponent,
    SelectorPeriodoComponent,
    SkeletonComponent,
  ],
  host: { class: 'block h-full min-h-0 min-w-0', 'data-slot': 'inicio-ultra' },
  templateUrl: './inicio-ultra.html',
})
export class InicioUltraComponent {
  readonly f = inject(DashboardFachada);
}
