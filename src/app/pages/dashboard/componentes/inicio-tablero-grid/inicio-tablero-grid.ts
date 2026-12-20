import { CdkDropList } from '@angular/cdk/drag-drop';
import { Component, computed, inject } from '@angular/core';
import { P } from '@core/modelo';
import { SkeletonComponent } from '@ui/skeleton';
import { DashboardFachada } from '../../dashboard.fachada';
import { FlowItemComponent } from '../../layout/flow-item/flow-item';
import { WidgetCardComponent } from '../../widgets/widget-card/widget-card';
import { InicioCategoriaLocalComponent } from '../inicio-categoria-local/inicio-categoria-local';
import { InicioWidgetControlesComponent } from '../inicio-widget-controles/inicio-widget-controles';
import { InicioWidgetCuerpoComponent } from '../inicio-widget-cuerpo/inicio-widget-cuerpo';

@Component({
  selector: 'fin-inicio-tablero-grid',
  imports: [
    CdkDropList,
    FlowItemComponent,
    InicioCategoriaLocalComponent,
    InicioWidgetControlesComponent,
    InicioWidgetCuerpoComponent,
    SkeletonComponent,
    WidgetCardComponent,
  ],
  host: { class: 'block min-w-0', 'data-slot': 'tablero-grid' },
  template: `
    <section
      cdkDropList
      cdkDropListOrientation="mixed"
      class="grid min-w-0 grid-cols-12 auto-rows-[10px] gap-x-5 [grid-auto-flow:row_dense]"
      (cdkDropListDropped)="f.layout.reordenarWidgetsVisibles(idsVisibles(), $event.previousIndex, $event.currentIndex)"
    >
      @for (item of itemsVisibles(); track item.id) {
        @if (f.widgetById(item.id); as widget) {
          <fin-flow-item
            [item]="item"
            [editable]="f.customizing() && f.permite(P.dashboard.widget.orden.editar)"
            [minCols]="f.widgetMinCols"
            [columnasMinimasEnPantallaMedia]="12"
            (resized)="f.layout.resizeWidget(item.id, $event)"
            (moved)="mover(item.id, $event)"
          >
            <fin-widget-card [fill]="true" [kicker]="widget.kicker" [title]="widget.title">
              @if (widget.type === 'categories' && !f.customizing()) {
                <fin-inicio-categoria-local headerExtra />
              }
              @if (f.customizing()) {
                <div class="flex flex-wrap items-center justify-end gap-x-[5px] gap-y-2" actions>
                  <fin-inicio-widget-controles [widget]="widget" />
                </div>
              }
              @defer (on viewport) {
                <fin-inicio-widget-cuerpo [widget]="widget" />
              } @placeholder (minimum 300ms) {
                <fin-skeleton tipo="grafica" class="h-full" />
              }
            </fin-widget-card>
          </fin-flow-item>
        }
      }
    </section>
  `,
})
export class InicioTableroGridComponent {
  readonly f = inject(DashboardFachada);
  readonly P = P;
  protected readonly itemsVisibles = computed(() =>
    this.f.layout.widgetFlow().filter((item) => !!this.f.widgetById(item.id)),
  );
  protected readonly idsVisibles = computed(() => this.itemsVisibles().map((item) => item.id));
  protected mover(id: string, delta: number): void {
    const ids = this.idsVisibles();
    const destino = ids[ids.indexOf(id) + delta];
    if (destino) this.f.layout.intercambiarWidgets(id, destino);
  }
}
