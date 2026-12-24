import { Component, computed, inject, input } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { DataTableComponent, FinTableCellDirective } from '@ui/data-table';
import { IconComponent } from '@ui/icon';
import { TableZoneComponent } from '@ui/table-zone';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { PortfolioFachada } from '../../portfolio.fachada';

@Component({
  selector: 'fin-cartera-tabla',
  imports: [
    HlmTooltip,
    DataTableComponent,
    NgTemplateOutlet,
    FinTableCellDirective,
    HlmButton,
    IconComponent,
    TableZoneComponent,
    ZonaDeCargaComponent,
  ],
  host: {
    class: 'flex min-w-0 flex-col',
    '[class]': "detalleEnInspector() ? 'min-h-0 flex-1' : 'shrink-0'",
    'data-slot': 'tabla-de-inversiones',
  },
  template: `
    <fin-table-zone data-tour="inversiones-tabla" [class.min-h-0!]="detalleEnInspector()">
      <fin-zona-de-carga
        class="flex min-w-0 flex-1 flex-col"
        [class.min-h-0]="detalleEnInspector()"
        tipo="tabla"
        [filas]="6"
        [columnas]="6"
        [cargando]="fachada.cargando()"
        [hayDatos]="fachada.hayInversiones()"
        [vacioEnContenido]="true"
      >
        <fin-table
          [columns]="columnas()"
          class="[&_table]:table-auto!"
          [class]="detalleEnInspector() ? '[&_td[data-key=actions]]:w-12' : ''"
          [rows]="fachada.investmentRows()"
          [densa]="true"
          [filtrosEnPopover]="filtrosEnPopover()"
          [filaActivaId]="fachada.inversionElegidaId()"
          (rowSelected)="abrirFila($event['id'])"
        >
          <ng-template finCell="name" let-row>
            @if (detalleEnInspector()) {
              <button
                type="button"
                class="block w-full min-w-0 text-start rounded-md focus-visible:outline-2 focus-visible:outline-primary"
                [attr.aria-description]="fachada.i18n.t('table.rowDetail.show')"
                (click)="$event.stopPropagation(); abrirFila(row.id)"
              >
                <ng-container *ngTemplateOutlet="nombre; context: { $implicit: row }" />
              </button>
            } @else {
              <ng-container *ngTemplateOutlet="nombre; context: { $implicit: row }" />
            }
          </ng-template>
          <ng-template #nombre let-row>
            <span class="flex min-w-0 items-center gap-2.5">
              <span class="grid size-8 shrink-0 place-items-center rounded-lg bg-accent text-primary">
                <fin-icon name="trendUp" class="[--icon-size:16px]" aria-hidden="true" />
              </span>
              <span class="grid min-w-0 leading-tight">
                <strong class="whitespace-normal [overflow-wrap:anywhere] text-sm">{{ row.name }}</strong>
                <small class="whitespace-normal [overflow-wrap:anywhere] text-xs text-muted-foreground">{{
                  row.type + (row.archivada ? ' · ' + fachada.i18n.t('portfolio.archive.archived') : '')
                }}</small>
              </span>
            </span>
          </ng-template>
          <ng-template finCell="cost" let-row>
            <span class="block whitespace-nowrap text-end tabular-nums">{{ row.cost }}</span>
          </ng-template>
          <ng-template finCell="value" let-row>
            <span class="block whitespace-nowrap text-end font-semibold tabular-nums">
              @if (row.sinValoracion) {
                <span
                  class="underline decoration-dotted"
                  [hlmTooltip]="fachada.i18n.t('portfolio.value.noValuation')"
                  tabindex="0"
                  >{{ row.value }} *</span
                >
              } @else {
                {{ row.value }}
              }
            </span>
          </ng-template>
          <ng-template finCell="return" let-row>
            <strong
              class="block whitespace-nowrap text-end tabular-nums"
              [class.text-success]="row.ganancia > 0"
              [class.text-destructive]="row.ganancia < 0"
              >{{ row.return }}</strong
            >
          </ng-template>
          <ng-template finCell="actions" let-row>
            @if (detalleEnInspector()) {
              <fin-icon name="next" class="text-muted-foreground" data-slot="flecha-de-inversion" aria-hidden="true" />
            } @else {
              <button
                hlmBtn
                variant="outline"
                size="sm"
                type="button"
                class="h-auto min-h-8 max-w-full whitespace-normal"
                data-slot="editar-inversion"
                (click)="$event.stopPropagation(); fachada.editar(row.id)"
              >
                {{ fachada.i18n.t('portfolio.detail.edit') }}
              </button>
            }
          </ng-template>
        </fin-table>
      </fin-zona-de-carga>
    </fin-table-zone>
  `,
})
export class CarteraTablaComponent {
  readonly detalleEnInspector = input(false);
  readonly filtrosEnPopover = input(false);
  protected readonly fachada = inject(PortfolioFachada);
  protected readonly columnas = computed(() =>
    this.fachada
      .investmentColumns()
      .map((col) =>
        this.detalleEnInspector() && col.key === 'actions' ? { ...col, label: '', hideable: false } : col,
      ),
  );

  protected abrirFila(id: string): void {
    if (this.detalleEnInspector()) this.fachada.editar(id);
    else this.fachada.elegir(id);
  }
}
