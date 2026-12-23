import { Component, inject } from '@angular/core';
import { Pantalla } from '@ui/pantalla';
import { InicioKpisComponent } from '../../../componentes/inicio-kpis/inicio-kpis';
import { InicioPersonalizarComponent } from '../../../componentes/inicio-personalizar/inicio-personalizar';
import { InicioTablaExplorarComponent } from '../../../componentes/inicio-tabla-explorar/inicio-tabla-explorar';
import { InicioTableroGridComponent } from '../../../componentes/inicio-tablero-grid/inicio-tablero-grid';
import { ComparativosComponent } from '../../../comparativos/comparativos';
import { DashboardFachada } from '../../../dashboard.fachada';
import { SelectorDeTablerosComponent } from '../../../tableros/selector-de-tableros';

@Component({
  selector: 'fin-inicio-tableta-explorar',
  imports: [
    ComparativosComponent,
    InicioKpisComponent,
    InicioPersonalizarComponent,
    InicioTablaExplorarComponent,
    InicioTableroGridComponent,
    SelectorDeTablerosComponent,
  ],
  host: { class: 'block min-w-0', 'data-slot': 'explorar-tableta', '[attr.data-orientacion]': 'orientacion()' },
  template: `
    <div class="flex min-w-0 flex-col gap-4">
      <fin-selector-de-tableros
        data-tour="tableros-selector"
        [panelSuperpuesto]="true"
        [puedePersonalizar]="f.puedePersonalizar()"
        [personalizando]="f.customizing()"
        (personalizar)="f.customizing.set(!f.customizing())"
        (elegido)="f.cambiarVista('tablero')"
      />
      @if (f.customizing() && (f.permite(f.P.dashboard.widget.crear) || f.permite(f.P.dashboard.widget.deshabilitar))) {
        <fin-inicio-personalizar
          data-tour="dashboard-panel"
          class="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3"
        />
      }
      <div
        class="min-w-0 [--fin-kpi-nota:12px] [&_[data-slot=carrusel-controles]]:h-6 [&_[data-slot=carrusel-controles]]:items-end [&_[data-slot=carrusel-punto]]:relative [&_[data-slot=carrusel-punto]]:z-10 [&_[data-slot=carrusel-punto]]:size-11 [&_[data-slot=carrusel-punto]]:min-h-11 [&_[data-slot=carrusel-punto]]:min-w-11 [&_[data-slot=carrusel-punto]>span]:absolute [&_[data-slot=carrusel-punto]>span]:bottom-[9px]"
        data-slot="explorar-kpis"
      >
        <fin-inicio-kpis [conCarrusel]="true" />
      </div>
      <div class="min-w-0" data-slot="explorar-widgets"><fin-inicio-tablero-grid /></div>
      <div class="grid min-w-0 gap-4" data-slot="explorar-lateral">
        @if (f.hayComparativos()) {
          <fin-comparativos [datos]="f.datos" />
        }
        <fin-inicio-tabla-explorar />
      </div>
    </div>
  `,
})
export class InicioTabletaExplorarComponent {
  protected readonly f = inject(DashboardFachada);
  protected readonly orientacion = inject(Pantalla).orientacion;
}
