import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { DataTableComponent, FinTableCellDirective } from '@ui/data-table';
import { TableZoneComponent } from '@ui/table-zone';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { PortfolioFachada } from '../portfolio-fachada';

@Component({
  selector: 'fin-cartera-tabla',
  imports: [DataTableComponent, FinTableCellDirective, HlmButton, TableZoneComponent, ZonaDeCargaComponent],
  host: { class: 'block min-w-0', 'data-slot': 'tabla-de-inversiones' },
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
          <ng-template finCell="value" let-row>
            @if (row.sinValoracion) {
              <span class="underline decoration-dotted" [attr.title]="fachada.i18n.t('portfolio.value.noValuation')"
                >{{ row.value }} *</span
              >
            } @else {
              {{ row.value }}
            }
          </ng-template>
          <ng-template finCell="return" let-row>
            <strong
              class="tabular-nums"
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
              class="min-h-11"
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
