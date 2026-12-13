import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { BienvenidaBetaComponent } from '@features/bienvenida-beta';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { ChartCardComponent, ChartComponent } from '@ui/chart';
import { compactMoney } from '@shared/utils';
import { IconComponent } from '@ui/icon';
import { Pantalla } from '@ui/pantalla';
import { SegmentedComponent } from '@ui/segmented/segmented';
import { SelectorPeriodoComponent } from '@ui/selector-periodo';
import { SkeletonComponent } from '@ui/skeleton';
import { InicioAvisosComponent } from '../bloques/inicio-avisos';
import { InicioOverlaysComponent } from '../bloques/inicio-overlays';
import { DashboardFachada } from '../dashboard-fachada';
import { CategoryListComponent } from '../widgets/category-list/category-list';
import { ResumenTarjetasComponent } from '../resumen/tarjetas/tarjetas';
import { InicioFiltrosComponent } from '../bloques/inicio-filtros';
import { InicioTabletaExplorarComponent } from './tableta/inicio-tableta-explorar';
import { InicioTabletaPersonalizarComponent } from './tableta/inicio-tableta-personalizar';
import { InicioTabletaIndicadoresComponent } from './tableta/inicio-tableta-indicadores';
import { InicioTabletaPersonasComponent } from './tableta/inicio-tableta-personas';
import { InicioTabletaPresupuestosComponent } from './tableta/inicio-tableta-presupuestos';
import { InicioTabletaProximosComponent } from './tableta/inicio-tableta-proximos';
import { InicioTabletaRecientesComponent } from './tableta/inicio-tableta-recientes';
import { InicioTabletaSaldoComponent } from './tableta/inicio-tableta-saldo';

@Component({
  selector: 'fin-inicio-tableta',
  imports: [
    BienvenidaBetaComponent,
    CategoryListComponent,
    ChartCardComponent,
    ChartComponent,
    HlmButton,
    HlmPopoverImports,
    InicioFiltrosComponent,
    InicioTabletaExplorarComponent,
    InicioTabletaPersonalizarComponent,
    IconComponent,
    InicioAvisosComponent,
    InicioOverlaysComponent,
    ResumenTarjetasComponent,
    SegmentedComponent,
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
  readonly panelEnFlujo = computed(() => this.f.hoja() === 'personalizar' && this.orientacion() === 'horizontal');

  cifra(valor: number, umbral = 1_000_000): string {
    return Math.abs(valor) >= umbral ? compactMoney(valor, this.f.store.preferences().locale) : this.f.dinero(valor);
  }

  alternarPersonalizacion(): void {
    const activa = !this.f.customizing();
    this.f.customizing.set(activa);
    if (activa) this.f.abrirHoja('personalizar');
    else this.f.cerrarHoja();
  }

  terminarPersonalizacion(): void {
    this.f.customizing.set(false);
    this.f.cerrarHoja();
  }
}
