import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { presentacionDeInstrumento } from '@shared/utils';
import { DataTableComponent, FinTableCellDirective } from '@ui/data-table';
import { IconComponent } from '@ui/icon';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { PortfolioFachada } from '../../portfolio.fachada';

@Component({
  selector: 'fin-cartera-tabla',
  imports: [DataTableComponent, FinTableCellDirective, HlmButton, HlmTooltip, IconComponent, ZonaDeCargaComponent],
  host: {
    class: 'block min-w-0 rounded-card bg-card shadow-card',
    'data-slot': 'tabla-de-inversiones',
    'data-tour': 'inversiones-tabla',
  },
  template: `
    <header class="flex flex-wrap items-center justify-between gap-2 px-4 pt-3.5 pb-1">
      <h2 class="text-base font-bold">{{ fachada.i18n.t('portfolio.section.investments') }}</h2>
      @if (fachada.puedeCrear()) {
        <button
          hlmBtn
          type="button"
          class="min-h-11 gap-2 rounded-xl px-4 font-semibold"
          data-tour="inversiones-nueva"
          data-slot="nueva-inversion"
          (click)="fachada.crearInversion()"
        >
          <fin-icon name="plus" />{{ fachada.i18n.t('workspace.actions.newInvestment') }}
        </button>
      }
    </header>
    <fin-zona-de-carga
      class="block min-w-0"
      tipo="tabla"
      [filas]="6"
      [columnas]="4"
      [cargando]="fachada.cargando()"
      [hayDatos]="fachada.hayInversiones()"
      [vacioEnContenido]="true"
    >
      <fin-table
        class="min-h-0! border-0! shadow-none! [&_table]:table-auto!"
        [columns]="fachada.investmentColumns()"
        [rows]="fachada.investmentRows()"
        [tableLabel]="fachada.i18n.t('portfolio.section.investments')"
        [densa]="true"
        [filtrosEnPopover]="true"
        [filaActivaId]="fachada.inversionElegidaId()"
        (rowSelected)="fachada.elegirFila($event['id'])"
      >
        <ng-template finCell="name" let-row>
          <button
            type="button"
            class="flex min-h-11 w-full min-w-0 items-center gap-2.5 rounded-md text-start focus-visible:outline-2 focus-visible:outline-primary"
            (click)="$event.stopPropagation(); fachada.elegirFila(row.id)"
          >
            <span
              class="grid size-9 shrink-0 place-items-center rounded-lg"
              [class]="instrumento(row.type).tinte"
              aria-hidden="true"
              ><fin-icon [name]="instrumento(row.type).icono" class="[--icon-size:18px]"
            /></span>
            <span class="grid min-w-0 leading-tight">
              <strong class="text-sm break-words">{{ row.name }}</strong>
              <small class="text-xs text-muted-foreground break-words">{{ row.subtitulo }}</small>
            </span>
          </button>
        </ng-template>
        <ng-template finCell="cost" let-row>
          <span class="block text-end whitespace-nowrap tabular-nums">{{ row.cost }}</span>
        </ng-template>
        <ng-template finCell="value" let-row>
          <span class="block text-end font-semibold whitespace-nowrap tabular-nums">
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
            class="block text-end whitespace-nowrap tabular-nums"
            [class.text-success]="row.ganancia > 0"
            [class.text-destructive]="row.ganancia < 0"
            >{{ row.return }}</strong
          >
        </ng-template>
      </fin-table>
    </fin-zona-de-carga>
    @if (fachada.avisoSinCosto(); as aviso) {
      <p class="m-3 rounded-xl bg-warning-soft px-3 py-2.5 text-sm text-warning" data-slot="aviso-sin-costo">
        {{ aviso }}
      </p>
    }
  `,
})
export class CarteraTablaComponent {
  protected readonly fachada = inject(PortfolioFachada);
  protected readonly instrumento = presentacionDeInstrumento;
}
