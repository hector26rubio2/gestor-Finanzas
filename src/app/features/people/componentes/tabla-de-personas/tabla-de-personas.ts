import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { AvatarInicialesComponent } from '@ui/avatar';
import { ChipEstadoComponent } from '@ui/chips';
import { DataTableComponent, FinTableCellDirective, FinTableRowDetailDirective } from '@ui/data-table';
import { TableZoneComponent } from '@ui/table-zone';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { PeopleFachada } from '../../people.fachada';

@Component({
  selector: 'fin-personas-tabla',
  imports: [
    AvatarInicialesComponent,
    ChipEstadoComponent,
    DataTableComponent,
    FinTableCellDirective,
    FinTableRowDetailDirective,
    HlmButton,
    TableZoneComponent,
    ZonaDeCargaComponent,
  ],
  host: { class: 'grid min-w-0 gap-2 overflow-x-auto', 'data-slot': 'tabla-de-personas' },
  template: `
    <h2 class="text-base font-semibold">{{ fachada.i18n.t('people.table.title') }}</h2>
    <p class="text-xs text-muted-foreground">{{ fachada.i18n.t('people.table.hint') }}</p>
    <fin-table-zone data-tour="personas-tabla" class="min-h-[360px]">
      <fin-zona-de-carga
        class="flex min-w-0 flex-1 flex-col"
        tipo="tabla"
        [filas]="6"
        [columnas]="6"
        [cargando]="fachada.cargandoOActualizando()"
        [hayDatos]="fachada.posicionesListas()"
        [vacioEnContenido]="true"
      >
        <fin-table
          [columns]="fachada.peopleColumns()"
          [rows]="fachada.peopleRows()"
          [filaActivaId]="fachada.personaElegidaId()"
          [densa]="true"
          [rowHasDetail]="fachada.tieneDeudas"
          [rowDetailLabel]="fachada.etiquetaDeDeudas"
          (rowSelected)="fachada.elegir($event['id'])"
        >
          <ng-template finCell="name" let-fila>
            <span class="flex min-w-0 items-center gap-2.5">
              <fin-avatar [nombre]="fila.name" tamano="sm" />
              <span class="grid min-w-0 leading-tight">
                <strong class="truncate text-sm" [attr.title]="fila.name">{{ fila.name }}</strong>
                <small class="truncate text-xs text-muted-foreground" [attr.title]="fila.subtitle">{{
                  fila.subtitle
                }}</small>
              </span>
            </span>
          </ng-template>
          <ng-template finCell="balance" let-fila>
            <strong
              class="block truncate text-end tabular-nums"
              [class.text-success]="fila.saldoNeto > 0"
              [class.text-destructive]="fila.saldoNeto < 0"
              [attr.title]="fila.saldoTexto"
              >{{ fila.saldoTexto }}</strong
            >
          </ng-template>
          <ng-template finCell="payment" let-fila>
            @if (fila.conEstado) {
              <fin-chip-estado [tono]="fila.tono">{{ fila.payment }}</fin-chip-estado>
            } @else {
              <span class="text-muted-foreground">—</span>
            }
          </ng-template>
          <ng-template finCell="actions" let-fila>
            <button
              hlmBtn
              variant="outline"
              size="sm"
              type="button"
              class="h-8"
              data-slot="editar-persona"
              (click)="$event.stopPropagation(); fachada.editar(fila.id)"
            >
              {{ fachada.i18n.t('people.ficha.edit') }}
            </button>
          </ng-template>
          <ng-template finTableRowDetail let-fila>
            <table class="w-full text-left text-sm">
              <thead>
                <tr class="text-xs text-muted-foreground">
                  <th scope="col" class="px-2 py-1.5 font-semibold">
                    {{ fachada.i18n.t('people.debts.column.description') }}
                  </th>
                  <th scope="col" class="px-2 py-1.5 font-semibold">
                    {{ fachada.i18n.t('people.debts.column.direction') }}
                  </th>
                  <th scope="col" class="px-2 py-1.5 font-semibold">{{ fachada.i18n.t('people.column.currency') }}</th>
                  <th data-tour="deuda-columna-valor" scope="col" class="px-2 py-1.5 font-semibold">
                    {{ fachada.i18n.t('people.debts.column.value') }}
                  </th>
                  <th data-tour="deuda-columna-cuota" scope="col" class="px-2 py-1.5 font-semibold">
                    {{ fachada.i18n.t('people.debts.column.installment') }}
                  </th>
                  <th data-tour="deuda-columna-numero" scope="col" class="px-2 py-1.5 font-semibold">
                    {{ fachada.i18n.t('people.debts.column.installmentNumber') }}
                  </th>
                  <th data-tour="deuda-columna-pendiente" scope="col" class="px-2 py-1.5 font-semibold">
                    {{ fachada.i18n.t('people.debts.column.pending') }}
                  </th>
                  <th data-tour="deuda-columna-comportamiento" scope="col" class="px-2 py-1.5 font-semibold">
                    {{ fachada.i18n.t('people.column.payment') }}
                  </th>
                  <th scope="col" class="px-2 py-1.5">
                    <span class="sr-only">{{ fachada.i18n.t('people.debts.pay') }}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                @for (deuda of fachada.deudasDe(fila['id']); track deuda.id) {
                  <tr class="border-t border-border">
                    <td class="px-2 py-1.5">{{ fachada.detalleDeDeuda(deuda) }}</td>
                    <td class="px-2 py-1.5">{{ fachada.tipoDeDeuda(deuda) }}</td>
                    <td class="px-2 py-1.5">{{ deuda.moneda }}</td>
                    <td class="px-2 py-1.5">{{ fachada.importe(deuda.valor, deuda.moneda) }}</td>
                    <td class="px-2 py-1.5">{{ fachada.cuotaDe(deuda) }}</td>
                    <td class="px-2 py-1.5">{{ fachada.numeroDeCuota(deuda) }}</td>
                    <td class="px-2 py-1.5">{{ fachada.importe(deuda.pendiente, deuda.moneda) }}</td>
                    <td class="px-2 py-1.5">{{ fachada.estadoDeDeuda(deuda) }}</td>
                    <td class="px-2 py-1.5 text-right">
                      @if (fachada.puedeAbonar(deuda)) {
                        <button
                          hlmBtn
                          variant="outline"
                          size="sm"
                          type="button"
                          data-testid="abonar-deuda"
                          (click)="fachada.abonar(deuda)"
                        >
                          {{ fachada.i18n.t('people.debts.pay') }}
                        </button>
                      }
                    </td>
                  </tr>
                  @if (deuda.abonos.length) {
                    <tr data-testid="historial-abonos">
                      <td colspan="9" class="px-2 pb-2 text-xs text-muted-foreground">
                        <p class="font-semibold">{{ fachada.i18n.t('people.debts.history') }}</p>
                        <ul>
                          @for (abono of deuda.abonos; track $index) {
                            <li>{{ fachada.textoDeAbono(abono, deuda.moneda) }}</li>
                          }
                        </ul>
                      </td>
                    </tr>
                  }
                }
              </tbody>
            </table>
          </ng-template>
        </fin-table>
      </fin-zona-de-carga>
    </fin-table-zone>
  `,
})
export class PersonasTablaComponent {
  protected readonly fachada = inject(PeopleFachada);
}
