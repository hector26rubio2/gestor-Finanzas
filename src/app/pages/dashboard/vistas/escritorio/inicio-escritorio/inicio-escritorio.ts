import { Component, computed, inject } from '@angular/core';
import { BienvenidaBetaComponent } from '@features/bienvenida-beta';
import { PanelDerechoComponent } from '@ui/panel-derecho';
import { InicioAvisosComponent } from '../../../componentes/inicio-avisos/inicio-avisos';
import { InicioBarraComponent } from '../../../componentes/inicio-barra/inicio-barra';
import { InicioCifrasComponent } from '../../../componentes/inicio-cifras/inicio-cifras';
import { InicioEstadisticaComponent } from '../../../componentes/inicio-estadistica/inicio-estadistica';
import { InicioGraficaComponent } from '../../../componentes/inicio-grafica/inicio-grafica';
import { InicioKpisComponent } from '../../../componentes/inicio-kpis/inicio-kpis';
import { InicioOverlaysComponent } from '../../../componentes/inicio-overlays/inicio-overlays';
import { InicioPersonalizarComponent } from '../../../componentes/inicio-personalizar/inicio-personalizar';
import { InicioPresupuestosComponent } from '../../../componentes/inicio-presupuestos/inicio-presupuestos';
import { InicioRecientesTablaComponent } from '../../../componentes/inicio-recientes-tabla/inicio-recientes-tabla';
import { InicioSaldoComponent } from '../../../componentes/inicio-saldo/inicio-saldo';
import { InicioTablaExplorarComponent } from '../../../componentes/inicio-tabla-explorar/inicio-tabla-explorar';
import { InicioTableroGridComponent } from '../../../componentes/inicio-tablero-grid/inicio-tablero-grid';
import { ResumenAgendaComponent } from '../../../componentes/resumen-agenda/resumen-agenda';
import { ResumenCuentasComponent } from '../../../componentes/resumen-cuentas/resumen-cuentas';
import { ResumenDeudoresComponent } from '../../../componentes/resumen-deudores/resumen-deudores';
import { ResumenTarjetasComponent } from '../../../componentes/resumen-tarjetas/resumen-tarjetas';
import { ComparativosComponent } from '../../../comparativos/comparativos';
import { DashboardFachada } from '../../../dashboard.fachada';
import { SelectorDeTablerosComponent } from '../../../tableros/selector-de-tableros';

@Component({
  selector: 'fin-inicio-escritorio',
  imports: [
    BienvenidaBetaComponent,
    ComparativosComponent,
    InicioAvisosComponent,
    InicioBarraComponent,
    InicioCifrasComponent,
    InicioEstadisticaComponent,
    InicioGraficaComponent,
    InicioKpisComponent,
    InicioOverlaysComponent,
    InicioPersonalizarComponent,
    InicioPresupuestosComponent,
    InicioRecientesTablaComponent,
    InicioSaldoComponent,
    InicioTablaExplorarComponent,
    InicioTableroGridComponent,
    PanelDerechoComponent,
    ResumenAgendaComponent,
    ResumenCuentasComponent,
    ResumenDeudoresComponent,
    ResumenTarjetasComponent,
    SelectorDeTablerosComponent,
  ],
  host: { class: 'block h-full min-h-0 min-w-0', 'data-slot': 'inicio-escritorio' },
  templateUrl: './inicio-escritorio.html',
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
}
