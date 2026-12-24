import { Component, computed, inject } from '@angular/core';
import { BienvenidaBetaComponent } from '@features/bienvenida-beta';
import { Pantalla } from '@ui/pantalla';
import { InicioAvisosComponent } from '../../../componentes/inicio-avisos/inicio-avisos';
import { InicioBarraComponent } from '../../../componentes/inicio-barra/inicio-barra';
import { InicioCifrasComponent } from '../../../componentes/inicio-cifras/inicio-cifras';
import { InicioEstadisticaComponent } from '../../../componentes/inicio-estadistica/inicio-estadistica';
import { InicioGraficaComponent } from '../../../componentes/inicio-grafica/inicio-grafica';
import { InicioOverlaysComponent } from '../../../componentes/inicio-overlays/inicio-overlays';
import { InicioPresupuestosComponent } from '../../../componentes/inicio-presupuestos/inicio-presupuestos';
import { InicioRecientesListaComponent } from '../../../componentes/inicio-recientes-lista/inicio-recientes-lista';
import { InicioRecientesTablaComponent } from '../../../componentes/inicio-recientes-tabla/inicio-recientes-tabla';
import { InicioSaldoComponent } from '../../../componentes/inicio-saldo/inicio-saldo';
import { ResumenAgendaComponent } from '../../../componentes/resumen-agenda/resumen-agenda';
import { ResumenDeudoresComponent } from '../../../componentes/resumen-deudores/resumen-deudores';
import { ResumenTarjetasComponent } from '../../../componentes/resumen-tarjetas/resumen-tarjetas';
import { DashboardFachada } from '../../../dashboard.fachada';
import { InicioTabletaExplorarComponent } from '../inicio-tableta-explorar/inicio-tableta-explorar';
import { InicioTabletaPersonalizarComponent } from '../inicio-tableta-personalizar/inicio-tableta-personalizar';

@Component({
  selector: 'fin-inicio-tableta',
  imports: [
    BienvenidaBetaComponent,
    InicioAvisosComponent,
    InicioBarraComponent,
    InicioCifrasComponent,
    InicioEstadisticaComponent,
    InicioGraficaComponent,
    InicioOverlaysComponent,
    InicioPresupuestosComponent,
    InicioRecientesListaComponent,
    InicioRecientesTablaComponent,
    InicioSaldoComponent,
    InicioTabletaExplorarComponent,
    InicioTabletaPersonalizarComponent,
    ResumenAgendaComponent,
    ResumenDeudoresComponent,
    ResumenTarjetasComponent,
  ],
  host: { class: 'block min-w-0', 'data-slot': 'inicio-tableta' },
  templateUrl: './inicio-tableta.html',
})
export class InicioTabletaComponent {
  readonly f = inject(DashboardFachada);
  readonly orientacion = inject(Pantalla).orientacion;
  protected readonly hayLateral = computed(() => {
    const visuales = this.f.visuales();
    return visuales.tarjetas || visuales.presupuestos || visuales.deudores || visuales.categorias || visuales.agenda;
  });

  terminarPersonalizacion(): void {
    this.f.customizing.set(false);
    this.f.cerrarHoja();
  }
}
