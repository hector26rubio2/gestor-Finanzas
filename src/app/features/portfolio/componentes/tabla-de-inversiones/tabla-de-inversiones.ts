import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { DataTableComponent, FinTableCellDirective } from '@ui/data-table';
import { IconComponent } from '@ui/icon';
import { TableZoneComponent } from '@ui/table-zone';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { PortfolioFachada } from '../../portfolio.fachada';

@Component({
  selector: 'fin-cartera-tabla',
  imports: [
    DataTableComponent,
    FinTableCellDirective,
    HlmButton,
    IconComponent,
    TableZoneComponent,
    ZonaDeCargaComponent,
  ],
  host: { class: 'flex min-h-0 min-w-0 flex-1 flex-col overflow-x-auto', 'data-slot': 'tabla-de-inversiones' },
  template: `
    <fin-table-zone data-tour="inversiones-tabla" class="min-h-[360px]">
      <fin-zona-de-carga
        class="flex min-w-0 flex-1 flex-col"
        tipo="tabla"
        [filas]="6"
        [columnas]="6"
        [cargando]="fachada.cargando()"
        [hayDatos]="fachada.hayInversiones()"
        [vacioEnContenido]="true"
      >
        <fin-table
          [columns]="fachada.investmentColumns()"
          [rows]="fachada.investmentRows()"
          [densa]="true"
          [filaActivaId]="fachada.inversionElegidaId()"
          (rowSelected)="fachada.elegir($event['id'])"
        >
          <ng-template finCell="name" let-row>
            <span class="flex min-w-0 items-center gap-2.5">
              <span class="grid size-8 shrink-0 place-items-center rounded-lg bg-accent text-primary">
                <fin-icon name="trendUp" class="[--icon-size:16px]" />
              </span>
              <span class="grid min-w-0 leading-tight">
                <strong class="truncate text-sm" [attr.title]="row.name">{{ row.name }}</strong>
                <small class="truncate text-xs text-muted-foreground" [attr.title]="row.type">{{ row.type }}</small>
              </span>
            </span>
          </ng-template>
          <ng-template finCell="cost" let-row>
            <span class="block truncate text-end tabular-nums" [attr.title]="row.cost">{{ row.cost }}</span>
          </ng-template>
          <ng-template finCell="value" let-row>
            <span class="block truncate text-end font-semibold tabular-nums" [attr.title]="row.value">
              @if (row.sinValoracion) {
                <span class="underline decoration-dotted" [attr.title]="fachada.i18n.t('portfolio.value.noValuation')"
                  >{{ row.value }} *</span
                >
              } @else {
                {{ row.value }}
              }
            </span>
          </ng-template>
          <ng-template finCell="return" let-row>
            <strong
              class="block truncate text-end tabular-nums"
              [class.text-success]="row.ganancia > 0"
              [class.text-destructive]="row.ganancia < 0"
              >{{ row.return }}</strong
            >
          </ng-template>
          <ng-template finCell="actions" let-row>
            <button
              hlmBtn
              variant="outline"
              size="sm"
              type="button"
              class="h-8"
              data-slot="editar-inversion"
              (click)="$event.stopPropagation(); fachada.editar(row.id)"
            >
              {{ fachada.i18n.t('portfolio.detail.edit') }}
            </button>
          </ng-template>
        </fin-table>
      </fin-zona-de-carga>
    </fin-table-zone>
  `,
})
export class CarteraTablaComponent {
  protected readonly fachada = inject(PortfolioFachada);
}
