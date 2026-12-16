import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { Pantalla } from '@ui/pantalla';
import { SkeletonComponent } from '@ui/skeleton';
import { DashboardFachada } from './dashboard.fachada';
import { InicioEscritorioComponent } from './vistas/escritorio/inicio-escritorio/inicio-escritorio';
import { InicioMovilComponent } from './vistas/movil/inicio-movil/inicio-movil';
import { InicioTabletaComponent } from './vistas/tableta/inicio-tableta/inicio-tableta';
import { InicioUltraComponent } from './vistas/ultra/inicio-ultra/inicio-ultra';
import { DashboardPeriodo } from './periodo/dashboard-periodo';

@Component({
  providers: [DashboardPeriodo, DashboardFachada],
  imports: [
    NgTemplateOutlet,
    SkeletonComponent,
    InicioMovilComponent,
    InicioTabletaComponent,
    InicioEscritorioComponent,
    InicioUltraComponent,
  ],
  host: {
    class: 'block w-full min-w-0',
    'data-page': 'dashboard',
    '[attr.data-columnas-fijas]': 'columnasFijas() ? "" : null',
  },
  template: `
    @if (fachada.periodoParcial()) {
      <p role="status" class="mb-3 rounded-lg border border-border bg-card p-3">
        {{ fachada.i18n.t('dashboard.partialWarning') }}
      </p>
    }
    <ng-template #cargandoInicio>
      <div class="grid gap-3" data-slot="esqueleto-inicio" aria-hidden="true">
        <fin-skeleton tipo="kpi" />
        <fin-skeleton tipo="grafica" />
        <fin-skeleton tipo="lista" />
      </div>
    </ng-template>
    @switch (pantalla.dispositivo()) {
      @case ('movil') {
        @defer (on immediate) {
          <fin-inicio-movil />
        } @placeholder {
          <ng-container [ngTemplateOutlet]="cargandoInicio" />
        }
      }
      @case ('tableta') {
        @defer (on immediate) {
          <fin-inicio-tableta />
        } @placeholder {
          <ng-container [ngTemplateOutlet]="cargandoInicio" />
        }
      }
      @case ('escritorio') {
        @defer (on immediate) {
          <fin-inicio-escritorio />
        } @placeholder {
          <ng-container [ngTemplateOutlet]="cargandoInicio" />
        }
      }
      @case ('ultra') {
        @defer (on immediate) {
          <fin-inicio-ultra />
        } @placeholder {
          <ng-container [ngTemplateOutlet]="cargandoInicio" />
        }
      }
    }
  `,
})
export class DashboardComponent {
  readonly pantalla = inject(Pantalla);
  readonly columnasFijas = computed(() => ['escritorio', 'ultra'].includes(this.pantalla.dispositivo()));
  readonly fachada = inject(DashboardFachada);
}
