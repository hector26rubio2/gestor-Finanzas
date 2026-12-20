import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { Pantalla } from '@ui/pantalla';
import { SkeletonComponent } from '@ui/skeleton';
import { InicioCategoriaLocalComponent } from '../../../componentes/inicio-categoria-local/inicio-categoria-local';
import { InicioKpisComponent } from '../../../componentes/inicio-kpis/inicio-kpis';
import { InicioWidgetControlesComponent } from '../../../componentes/inicio-widget-controles/inicio-widget-controles';
import { InicioWidgetCuerpoComponent } from '../../../componentes/inicio-widget-cuerpo/inicio-widget-cuerpo';
import { ComparativosComponent } from '../../../comparativos/comparativos';
import { DashboardFachada } from '../../../dashboard.fachada';
import { SelectorDeTablerosComponent } from '../../../tableros/selector-de-tableros';
import { InicioTabletaRecientesComponent } from '../inicio-tableta-recientes/inicio-tableta-recientes';

@Component({
  selector: 'fin-inicio-tableta-explorar',
  imports: [
    ComparativosComponent,
    InicioCategoriaLocalComponent,
    InicioKpisComponent,
    InicioTabletaRecientesComponent,
    InicioWidgetControlesComponent,
    InicioWidgetCuerpoComponent,
    NgTemplateOutlet,
    SelectorDeTablerosComponent,
    SkeletonComponent,
  ],
  host: { class: 'block min-w-0', 'data-slot': 'explorar-tableta', '[attr.data-orientacion]': 'orientacion()' },
  template: `
    <div class="grid min-w-0 gap-5">
      <fin-selector-de-tableros
        class="[&_fin-select]:w-56! [&_[role=group]]:flex-nowrap [&_[role=group]]:overflow-x-auto"
        data-tour="tableros-selector"
        [puedePersonalizar]="f.puedePersonalizar()"
        [personalizando]="f.customizing()"
        (personalizar)="f.customizing.set(!f.customizing())"
        (elegido)="f.cambiarVista('tablero')"
      />
      <div
        class="min-w-0"
        [class]="f.customizing() ? '' : orientacion() === 'horizontal' ? kpisHorizontal : kpisVertical"
        data-slot="explorar-kpis"
      >
        <fin-inicio-kpis />
      </div>
      @if (orientacion() === 'horizontal') {
        <ng-container [ngTemplateOutlet]="lateral" />
        <ng-container [ngTemplateOutlet]="widgetsTpl" />
      } @else {
        <ng-container [ngTemplateOutlet]="widgetsTpl" />
        <ng-container [ngTemplateOutlet]="lateral" />
      }
    </div>
    <ng-template #widgetsTpl>
      <div
        class="grid min-w-0 grid-cols-[minmax(0,1fr)] items-stretch gap-5 min-[600px]:grid-cols-[repeat(2,minmax(0,1fr))]"
        [class]="orientacion() === 'horizontal' ? 'min-[1024px]:grid-cols-[repeat(3,minmax(0,1fr))]' : ''"
        data-slot="explorar-widgets"
      >
        @for (widget of widgets(); track widget.id) {
          <section
            class="grid min-h-80 min-w-0 content-start gap-3 rounded-card bg-card p-5 shadow-card"
            data-slot="explorar-widget"
            [attr.aria-label]="widget.title"
          >
            <header class="flex flex-wrap items-baseline justify-between gap-2">
              <h2 class="min-w-0 text-base font-bold break-words" [attr.title]="widget.title">{{ widget.title }}</h2>
              @if (f.customizing()) {
                <div class="flex flex-wrap items-center gap-2">
                  <fin-inicio-widget-controles [widget]="widget" />
                </div>
              }
            </header>
            @if (widget.type === 'categories' && !f.customizing()) {
              <fin-inicio-categoria-local />
            }
            @defer (on idle) {
              <div class="flex h-80 min-h-0 flex-col overflow-auto">
                <fin-inicio-widget-cuerpo [widget]="widget" />
              </div>
            } @placeholder {
              <fin-skeleton tipo="grafica" />
            }
          </section>
        }
      </div>
    </ng-template>
    <ng-template #lateral>
      <div
        class="grid min-w-0 grid-cols-[minmax(0,1fr)] items-start gap-5 min-[700px]:grid-cols-[repeat(2,minmax(0,1fr))]"
        data-slot="explorar-lateral"
      >
        <div class="grid min-w-0 content-start gap-5">
          @if (f.hayComparativos()) {
            <fin-comparativos [datos]="f.datos" />
          }
        </div>
        <fin-inicio-tableta-recientes [cantidad]="5" [completa]="false" />
      </div>
    </ng-template>
  `,
})
export class InicioTabletaExplorarComponent {
  protected readonly kpisHorizontal = '[&_fin-flow-item]:min-[600px]:[grid-column:span_3]!';
  protected readonly kpisVertical = '[&_fin-flow-item]:min-[600px]:[grid-column:span_4]!';
  protected readonly f = inject(DashboardFachada);
  protected readonly orientacion = inject(Pantalla).orientacion;
  protected readonly widgets = computed(() =>
    this.f.layout
      .widgetFlow()
      .map((item) => this.f.widgetById(item.id))
      .filter((widget) => !!widget),
  );
}
