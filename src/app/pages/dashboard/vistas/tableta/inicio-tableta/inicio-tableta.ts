import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { NgTemplateOutlet } from '@angular/common';
import { Component, afterNextRender, computed, inject, signal } from '@angular/core';
import { AppStore } from '@core/state';
import { BienvenidaBetaComponent } from '@features/bienvenida-beta';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { CarruselInicioTabletaComponent, DiapositivaInicioDirective } from './carrusel-inicio-tableta';
import { ChartComponent } from '@ui/chart';
import { IconComponent } from '@ui/icon';
import { Pantalla } from '@ui/pantalla';
import { SegmentedComponent } from '@ui/segmented/segmented';
import { SelectorPeriodoComponent } from '@ui/selector-periodo';
import { SkeletonComponent } from '@ui/skeleton';
import { InicioAvisosComponent } from '../../../componentes/inicio-avisos/inicio-avisos';
import { InicioOverlaysComponent } from '../../../componentes/inicio-overlays/inicio-overlays';
import { InicioEstadisticaComponent } from '../../../componentes/inicio-estadistica/inicio-estadistica';
import { DashboardFachada } from '../../../dashboard.fachada';
import { CategoryListComponent } from '../../../widgets/category-list/category-list';
import { ResumenTarjetasComponent } from '../../../componentes/resumen-tarjetas/resumen-tarjetas';
import { InicioFiltrosComponent } from '../../../componentes/inicio-filtros/inicio-filtros';
import { InicioTabletaExplorarComponent } from '../inicio-tableta-explorar/inicio-tableta-explorar';
import { InicioTabletaPersonalizarComponent } from '../inicio-tableta-personalizar/inicio-tableta-personalizar';
import { InicioTabletaIndicadoresComponent } from '../inicio-tableta-indicadores/inicio-tableta-indicadores';
import { ResumenAgendaComponent } from '../../../componentes/resumen-agenda/resumen-agenda';
import { ResumenDeudoresComponent } from '../../../componentes/resumen-deudores/resumen-deudores';
import { InicioTabletaPresupuestosComponent } from '../inicio-tableta-presupuestos/inicio-tableta-presupuestos';
import { InicioTabletaRecientesComponent } from '../inicio-tableta-recientes/inicio-tableta-recientes';
import { InicioTabletaSaldoComponent } from '../inicio-tableta-saldo/inicio-tableta-saldo';

@Component({
  selector: 'fin-inicio-tableta',
  imports: [
    HlmTooltip,
    InicioEstadisticaComponent,
    BienvenidaBetaComponent,
    CategoryListComponent,
    CarruselInicioTabletaComponent,
    DiapositivaInicioDirective,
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
    ResumenDeudoresComponent,
    InicioTabletaPresupuestosComponent,
    ResumenAgendaComponent,
    InicioTabletaRecientesComponent,
    InicioTabletaSaldoComponent,
  ],
  host: { class: 'block min-w-0', 'data-slot': 'inicio-tableta', '(window:resize)': 'medirViewport()' },
  templateUrl: './inicio-tableta.html',
})
export class InicioTabletaComponent {
  readonly f = inject(DashboardFachada);
  readonly orientacion = inject(Pantalla).orientacion;
  private readonly store = inject(AppStore);
  readonly saludoCompleto = computed(() => {
    const name = this.store.user()?.name?.trim();
    return name ? this.f.i18n.t('dashboard.greeting', { name }) : this.f.saludo();
  });
  private readonly altoViewport = signal(1024);
  readonly altoGrafica = computed(() =>
    this.orientacion() === 'horizontal'
      ? 218
      : Math.min(232, Math.max(160, Math.floor(this.altoViewport() * 0.33) - 107)),
  );

  readonly altoEvolucion = computed(() => (this.orientacion() === 'horizontal' ? 260 : this.altoGrafica()));

  constructor() {
    afterNextRender(() => this.medirViewport());
  }
  medirViewport(): void {
    this.altoViewport.set(window.innerHeight);
  }
  readonly cifrasOcultas = signal(false);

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
