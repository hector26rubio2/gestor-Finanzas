import { Component, computed, inject, input } from '@angular/core';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { signoDeTono } from '@core/state/economia';
import { IconoDeMovimientoComponent, colorDeImporte } from '@shared/movements';
import { ChipEstadoComponent } from '@ui/chips';
import { EncabezadoSeccionComponent } from '@ui/encabezado-seccion';
import { SkeletonComponent } from '@ui/skeleton';
import { DashboardFachada } from '../../dashboard.fachada';

@Component({
  selector: 'fin-inicio-recientes-tabla',
  imports: [ChipEstadoComponent, EncabezadoSeccionComponent, HlmTooltip, IconoDeMovimientoComponent, SkeletonComponent],
  host: { class: '@container block min-w-0', 'data-slot': 'recientes' },
  template: `
    @if (f.puedeVerRecientes()) {
      <section
        class="grid min-w-0 gap-1 rounded-card bg-card p-4 pt-2.5 shadow-card"
        data-slot="recientes-tarjeta"
        data-retorno-recientes
      >
        <fin-encabezado-seccion
          [titulo]="titulo()"
          [accion]="f.puedeVerMovimientos() ? f.i18n.t('dashboard.recent.seeAll') : undefined"
          enlace="/movements"
          [consulta]="f.verTodosParams()"
        />
        @if (f.cargandoSinDatos()) {
          <fin-skeleton tipo="lista" class="p-0! [&>div]:min-h-14" [filas]="cantidad()" />
        } @else if (!filas().length) {
          <p class="py-3 text-sm text-muted-foreground" data-slot="recientes-vacio">
            {{ f.i18n.t('summary.flow.empty') }}
          </p>
        } @else {
          <table class="w-full table-fixed border-collapse text-sm" data-slot="tabla-reciente">
            <caption class="sr-only">
              {{
                titulo()
              }}
            </caption>
            <thead>
              <tr class="border-b border-border text-xs text-muted-foreground">
                <th scope="col" class="w-18 px-2 py-2 text-start font-semibold">
                  {{ f.i18n.t('dashboard.detail.date') }}
                </th>
                <th scope="col" class="px-2 py-2 text-start font-semibold">
                  {{ f.i18n.t('dashboard.table.description') }}
                </th>
                <th scope="col" class="hidden w-[26%] px-2 py-2 @lg:table-cell text-start font-semibold">
                  {{ f.i18n.t('dashboard.detail.account') }}
                </th>
                <th scope="col" class="w-32 px-2 py-2 text-end font-semibold">
                  {{ f.i18n.t('dashboard.chart.amountAxis') }}
                </th>
              </tr>
            </thead>
            <tbody>
              @for (fila of filas(); track fila.id) {
                <tr class="border-b border-border last:border-0 hover:bg-accent/60">
                  <td class="px-2 whitespace-nowrap text-muted-foreground">{{ f.diaCorto(fila.date) }}</td>
                  <td class="px-2">
                    <button
                      type="button"
                      class="flex min-h-11 w-full min-w-0 items-center gap-2.5 rounded-lg py-1 text-start font-semibold focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-default"
                      [hlmTooltip]="fila.category ? fila.description + ' · ' + fila.category : fila.description"
                      [disabled]="!f.puedeAbrirDetalle()"
                      (click)="f.abrirMovimiento(fila.id)"
                    >
                      <fin-icono-de-movimiento
                        [clase]="fila.clase"
                        [icono]="fila.categoriaConocida ? fila.icon : null"
                        [color]="fila.color"
                      />
                      <span class="min-w-0 truncate">{{ fila.description }}</span>
                      @if (!fila.confirmado) {
                        <fin-chip-estado class="shrink-0" tono="aviso">{{
                          f.i18n.t('dashboard.detailModal.pending')
                        }}</fin-chip-estado>
                      }
                    </button>
                  </td>
                  <td class="hidden truncate px-2 @lg:table-cell" [hlmTooltip]="fila.account">{{ fila.account }}</td>
                  <td
                    class="px-2 text-end font-bold whitespace-nowrap tabular-nums"
                    [class]="colorDeImporte(fila.tipo)"
                  >
                    <span class="sr-only">{{
                      fila.signo ?? (fila.tipo === 'ingreso' ? '+' : fila.tipo === 'gasto' ? '-' : '')
                    }}</span><span aria-hidden="true">{{
                      (fila.signo ?? signoDeTono(fila.tipo)).replace('-', '−')
                    }}</span
                    >{{ fila.importe }}
                  </td>
                </tr>
              }
            </tbody>
          </table>
        }
      </section>
    }
  `,
})
export class InicioRecientesTablaComponent {
  protected readonly signoDeTono = signoDeTono;
  protected readonly colorDeImporte = colorDeImporte;
  protected readonly f = inject(DashboardFachada);
  readonly cantidad = input(6);
  protected readonly filas = computed(() => this.f.recientes().slice(0, this.cantidad()));
  protected readonly titulo = computed(() => this.f.i18n.t('home.latest.title'));
}
