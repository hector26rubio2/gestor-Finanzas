import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { VistasGuardadasComponent } from '@shared/vistas-guardadas';
import { ChartComponent, GraficaFantasmaComponent, tipoFantasmaDe } from '@ui/chart';
import { DateFieldComponent } from '@ui/date-field';
import { FieldComponent } from '@ui/field';
import { IconComponent } from '@ui/icon';
import { Pantalla } from '@ui/pantalla';
import { UiSelectComponent } from '@ui/select';
import { EXPLORADOR } from '../../explorador/explorador-contexto';
import { tablaDeVista } from './tabla-de-vista';

@Component({
  selector: 'app-explorador-tableta',
  imports: [
    ChartComponent,
    DateFieldComponent,
    FieldComponent,
    FormsModule,
    GraficaFantasmaComponent,
    HlmButton,
    HlmPopoverImports,
    IconComponent,
    NgTemplateOutlet,
    UiSelectComponent,
    VistasGuardadasComponent,
  ],
  host: { class: 'block min-w-0', 'data-slot': 'explorador-tableta', '[attr.data-orientacion]': 'orientacion()' },
  template: `
    <div
      class="grid min-w-0 items-start gap-5"
      [class]="
        horizontal() ? 'grid-cols-[15rem_minmax(0,1fr)] min-[1180px]:grid-cols-[17rem_minmax(0,1fr)]' : 'grid-cols-1'
      "
    >
      @if (horizontal()) {
        <aside
          class="sticky top-4 grid max-h-[calc(100dvh-2rem)] min-w-0 content-start gap-4 overflow-y-auto rounded-card bg-card p-4 shadow-card"
          data-slot="filtros-laterales"
          [attr.aria-label]="e.i18n.t('reports.explorer.filtersAriaLabel')"
        >
          <ng-container [ngTemplateOutlet]="filtros" />
        </aside>
      }
      <div class="grid min-w-0 content-start gap-5">
        <div class="flex flex-wrap items-center gap-3" data-slot="barra-del-explorador">
          @if (!horizontal()) {
            <hlm-popover align="start">
              <button
                hlmPopoverTrigger
                hlmBtn
                variant="outline"
                type="button"
                data-slot="abrir-filtros"
                class="h-11 shrink-0 gap-2 rounded-lg px-4"
                aria-haspopup="dialog"
              >
                <fin-icon name="filter" /><span>{{ e.i18n.t('movements.filters.title') }}</span>
              </button>
              <div
                *hlmPopoverPortal="let ctx"
                hlmPopoverContent
                class="max-h-[min(36rem,calc(100dvh-8rem))] w-[min(22rem,calc(100vw-1.5rem))] overflow-y-auto p-4"
                [attr.aria-label]="e.i18n.t('reports.explorer.filtersAriaLabel')"
              >
                <div class="grid gap-4"><ng-container [ngTemplateOutlet]="filtros" /></div>
              </div>
            </hlm-popover>
          }
          <span class="min-w-48 flex-1 text-sm text-muted-foreground" role="status">
            {{
              e.cargando()
                ? e.i18n.t('reports.explorer.loading')
                : e.i18n.t('reports.explorer.count', { count: e.movimientos().length })
            }}
            @if (!e.completos()) {
              · {{ e.i18n.t('reports.explorer.partial') }}
            }
          </span>
          <fin-vistas-guardadas
            data-tour="explorador-guardado"
            tipo="reporte"
            [estado]="e.estado()"
            [etiqueta]="e.i18n.t('reports.saved.label')"
            [vacia]="e.i18n.t('reports.saved.none')"
            [plantillas]="e.plantillas()"
            (cargar)="e.cargarReporte($event.json)"
          />
        </div>
        <section
          class="grid min-w-0 items-start gap-5"
          [class]="horizontal() ? 'grid-cols-[repeat(2,minmax(0,1fr))]' : 'grid-cols-1'"
          data-slot="vistas-del-explorador"
        >
          @for (vista of e.vistas(); track vista.id; let primero = $first, ultimo = $last) {
            @let opcion = e.opcionDeVista(vista);
            @let tabla = tablaDe(vista.id);
            <article
              class="grid min-w-0 content-start gap-3 rounded-card bg-card p-4 shadow-card"
              data-slot="vista-del-explorador"
              [class.col-span-full]="vista.wide || !horizontal()"
              [attr.aria-label]="vista.title"
            >
              <header class="flex min-w-0 flex-wrap items-center gap-1">
                <h2 class="min-w-40 flex-1 text-base font-bold break-words">{{ vista.title }}</h2>
                <div class="flex flex-none items-center">
                  <button
                    data-tour="explorador-mover"
                    hlmBtn
                    variant="ghost"
                    size="icon"
                    type="button"
                    class="size-11"
                    [disabled]="primero"
                    [attr.aria-label]="e.i18n.t('dashboard.widgetActions.moveUp')"
                    (click)="e.moverVista(vista.id, -1)"
                  >
                    <fin-icon name="chevronUp" />
                  </button>
                  <button
                    hlmBtn
                    variant="ghost"
                    size="icon"
                    type="button"
                    class="size-11"
                    [disabled]="ultimo"
                    [attr.aria-label]="e.i18n.t('dashboard.widgetActions.moveDown')"
                    (click)="e.moverVista(vista.id, 1)"
                  >
                    <fin-icon name="chevronDown" />
                  </button>
                  @if (horizontal()) {
                    <button
                      data-tour="explorador-ancho"
                      hlmBtn
                      variant="ghost"
                      size="icon"
                      type="button"
                      class="size-11"
                      [attr.aria-label]="e.i18n.t('reports.explorer.toggleWidth')"
                      (click)="e.alternarAncho(vista)"
                    >
                      <fin-icon name="columns" />
                    </button>
                  }
                  <button
                    data-tour="explorador-duplicar"
                    hlmBtn
                    variant="ghost"
                    size="icon"
                    type="button"
                    class="size-11"
                    [attr.aria-label]="e.i18n.t('reports.explorer.duplicate')"
                    (click)="e.duplicarVista(vista)"
                  >
                    <fin-icon name="copy" />
                  </button>
                  <button
                    data-tour="explorador-editar"
                    hlmBtn
                    variant="ghost"
                    size="icon"
                    type="button"
                    class="size-11"
                    [attr.aria-label]="e.i18n.t('reports.explorer.editView')"
                    (click)="e.editando.set(vista)"
                  >
                    <fin-icon name="edit" />
                  </button>
                  <button
                    data-tour="explorador-quitar"
                    hlmBtn
                    variant="ghost"
                    size="icon"
                    type="button"
                    class="size-11"
                    [attr.aria-label]="e.i18n.t('reports.explorer.remove')"
                    (click)="e.quitarVista(vista.id)"
                  >
                    <fin-icon name="trash" />
                  </button>
                </div>
              </header>
              @if (e.movimientos().length) {
                <div
                  class="grid min-w-0 items-start gap-4"
                  [class]="
                    tabla && horizontal() && vista.wide ? 'grid-cols-[minmax(0,3fr)_minmax(0,2fr)]' : 'grid-cols-1'
                  "
                >
                  <fin-chart [option]="opcion" [height]="320" [ariaLabel]="vista.title" />
                  @if (tabla; as datos) {
                    <div
                      class="max-h-80 min-w-0 overflow-auto rounded-xl bg-muted/40"
                      tabindex="0"
                      role="region"
                      data-slot="tabla-de-datos"
                      [attr.aria-label]="e.i18n.t('reports.tablet.dataTable', { name: vista.title })"
                    >
                      <table class="w-full text-sm tabular-nums">
                        <caption class="sr-only">
                          {{
                            vista.title
                          }}
                        </caption>
                        <thead>
                          <tr class="text-start text-muted-foreground">
                            @for (columna of datos.columnas; track $index; let primera = $first) {
                              <th
                                scope="col"
                                class="sticky top-0 bg-muted px-3 py-2 font-semibold"
                                [class.text-end]="!primera"
                              >
                                {{ columna || e.i18n.t('reports.tablet.table.label') }}
                              </th>
                            }
                          </tr>
                        </thead>
                        <tbody>
                          @for (fila of datos.filas; track $index) {
                            <tr class="border-t border-border">
                              @for (celda of fila; track $index; let primera = $first) {
                                @if (primera) {
                                  <th scope="row" class="px-3 py-2 text-start font-medium">{{ celda }}</th>
                                } @else {
                                  <td class="px-3 py-2 text-end whitespace-nowrap">{{ celda }}</td>
                                }
                              }
                            </tr>
                          }
                        </tbody>
                      </table>
                    </div>
                  }
                </div>
              } @else {
                <fin-grafica-fantasma
                  [tipo]="tipoFantasmaDe(opcion)"
                  [mensaje]="e.i18n.t('reports.empty')"
                  [alto]="240"
                />
              }
            </article>
          }
        </section>
      </div>
    </div>
    <ng-template #filtros>
      <section data-tour="explorador-filtros" class="grid min-w-0 gap-4">
        <fin-field [label]="e.i18n.t('reports.explorer.period')">
          <fin-select
            class="w-full"
            [ngModel]="e.preset()"
            (ngModelChange)="e.preset.set($event)"
            [options]="e.presets()"
            [ariaLabel]="e.i18n.t('reports.explorer.period')"
          />
        </fin-field>
        @if (e.preset() === 'custom') {
          <fin-field [label]="e.i18n.t('reports.explorer.from')">
            <fin-date-field class="w-full" [ngModel]="e.desde()" (ngModelChange)="e.desde.set($event)" />
          </fin-field>
          <fin-field [label]="e.i18n.t('reports.explorer.to')">
            <fin-date-field class="w-full" [ngModel]="e.hasta()" (ngModelChange)="e.hasta.set($event)" />
          </fin-field>
        } @else {
          <div class="flex items-center justify-between gap-1">
            <button
              hlmBtn
              variant="outline"
              size="icon"
              type="button"
              class="size-11"
              [attr.aria-label]="e.i18n.t('carousel.previous')"
              (click)="e.moverAncla(-1)"
            >
              <fin-icon name="previous" />
            </button>
            <span class="px-2 text-center text-sm font-medium" aria-live="polite">{{ e.etiquetaDelRango() }}</span>
            <button
              hlmBtn
              variant="outline"
              size="icon"
              type="button"
              class="size-11"
              [attr.aria-label]="e.i18n.t('carousel.next')"
              (click)="e.moverAncla(1)"
            >
              <fin-icon name="next" />
            </button>
          </div>
        }
        <fin-field [label]="e.i18n.t('dashboard.dimension.account')">
          <fin-select
            class="w-full"
            [ngModel]="e.cuenta()"
            (ngModelChange)="e.cuenta.set($event)"
            [options]="e.cuentas()"
            [ariaLabel]="e.i18n.t('dashboard.dimension.account')"
          />
        </fin-field>
        <fin-field [label]="e.i18n.t('dashboard.dimension.category')">
          <fin-select
            class="w-full"
            [ngModel]="e.categoria()"
            (ngModelChange)="e.categoria.set($event)"
            [options]="e.categorias()"
            [ariaLabel]="e.i18n.t('dashboard.dimension.category')"
          />
        </fin-field>
        <fin-field [label]="e.i18n.t('dashboard.dimension.flow')">
          <fin-select
            class="w-full"
            [ngModel]="e.flujo()"
            (ngModelChange)="e.flujo.set($event)"
            [options]="e.flujos()"
            [ariaLabel]="e.i18n.t('dashboard.dimension.flow')"
          />
        </fin-field>
        <div class="grid gap-2 border-t border-border pt-4">
          <button hlmBtn variant="ghost" type="button" class="min-h-11 justify-start" (click)="e.restaurar()">
            <fin-icon name="undo" /> {{ e.i18n.t('reports.explorer.reset') }}
          </button>
          <button
            data-tour="explorador-agregar"
            hlmBtn
            type="button"
            class="min-h-11 justify-start"
            (click)="e.editando.set(null)"
          >
            <fin-icon name="plus" /> {{ e.i18n.t('reports.explorer.addView') }}
          </button>
        </div>
      </section>
    </ng-template>
  `,
})
export class ExploradorTabletaComponent {
  protected readonly e = inject(EXPLORADOR);
  private readonly pantalla = inject(Pantalla);
  protected readonly tipoFantasmaDe = tipoFantasmaDe;
  protected readonly orientacion = this.pantalla.orientacion;
  protected readonly horizontal = computed(() => this.orientacion() === 'horizontal');
  private readonly tablas = computed(
    () =>
      new Map(
        this.e
          .vistas()
          .map((vista) => [
            vista.id,
            tablaDeVista(this.e.opcionDeVista(vista) as Record<string, unknown>, (valor) => this.e.store.money(valor)),
          ]),
      ),
  );

  protected tablaDe(id: string) {
    return this.tablas().get(id) ?? null;
  }
}
