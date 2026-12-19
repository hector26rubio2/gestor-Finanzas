import { Component, computed, inject, input, signal } from '@angular/core';
import { DetalleComponent } from '@ui/lista-y-detalle';
import { HlmButton } from '@spartan-ng/helm/button';
import { ChipEstadoComponent } from '@ui/chips';
import { CompromisosListaComponent } from '@shared/compromisos';
import { MovimientosCompactosComponent } from '@shared/movements';
import { FilaMovimientoComponent } from '@ui/fila-movimiento';
import { IconComponent } from '@ui/icon/icon';
import { VistaPreviaPagosComponent } from '../vista-previa-pagos/vista-previa-pagos';
import { CalendarFachada } from '../../calendar.fachada';

@Component({
  selector: 'app-dia-elegido',
  imports: [
    DetalleComponent,
    HlmButton,
    ChipEstadoComponent,
    VistaPreviaPagosComponent,
    CompromisosListaComponent,
    FilaMovimientoComponent,
    IconComponent,
    MovimientosCompactosComponent,
  ],
  host: {
    class:
      'block min-w-0 [&_.line-clamp-1]:line-clamp-none [&_.truncate]:overflow-visible [&_.truncate]:wrap-anywhere [&_.truncate]:whitespace-normal',
    'data-slot': 'dia-elegido',
  },
  template: `
    <p class="mb-2 text-xs text-muted-foreground first-letter:uppercase">{{ fachada.tituloDelDiaElegido() }}</p>
    <app-vista-previa-pagos />
    @if (fachada.compromisosDelDiaElegido().length) {
      <section class="mb-3 grid gap-1" data-slot="compromisos-del-dia">
        <h3 class="m-0 text-sm font-semibold">{{ fachada.i18n.t('compromisos.dia.titulo') }}</h3>
        <fin-compromisos-lista
          [items]="fachada.compromisosDelDiaElegido()"
          [mostrarFecha]="false"
          [etiqueta]="fachada.i18n.t('compromisos.dia.titulo')"
          (abrir)="fachada.inspeccionarCompromiso($event.compromiso)"
        />
      </section>
    }
    @if (fachada.cuotaElegida(); as cuota) {
      <fin-detalle [titulo]="cuota.titulo" [acoplable]="false" (cerrado)="fachada.cerrarCuotaElegida()">
        <article data-slot="calendar-installment-detail" class="grid gap-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <p class="text-sm text-muted-foreground">
              {{ fachada.i18n.t('calendar.agenda.dueOn', { date: fachada.fechaCorta(cuota.compromiso.fecha) }) }}
            </p>
            <fin-chip-estado [tono]="cuota.tono">{{ cuota.estado }}</fin-chip-estado>
          </div>
          <dl class="grid grid-cols-[1fr_auto] gap-2 text-sm">
            @if (fachada.prestamoDeLaCuota(); as deuda) {
              <dt class="text-muted-foreground">{{ fachada.i18n.t('calendar.loan.status') }}</dt>
              <dd>{{ fachada.i18n.t(deuda.status === 2 ? 'calendar.loan.settled' : 'calendar.loan.open') }}</dd>
            }
            @if (cuota.compromiso.numeroDeCuota; as numero) {
              <dt class="text-muted-foreground">{{ fachada.i18n.t('people.debts.column.installmentNumber') }}</dt>
              <dd>
                {{
                  fachada.i18n.t('people.debts.installmentOf', {
                    current: numero,
                    total: cuota.compromiso.totalDeCuotas ?? 0,
                  })
                }}
              </dd>
            }
            @if (cuota.monto !== null) {
              <dt class="text-muted-foreground">{{ fachada.i18n.t('people.debts.column.installment') }}</dt>
              <dd class="font-semibold tabular-nums">{{ cuota.monto }}</dd>
            }
          </dl>
          @if (cuota.compromiso.pagoQueCompleto; as pago) {
            <div class="grid gap-2 rounded-lg border border-border p-3 text-sm">
              <p>{{ fachada.i18n.t('calendar.loan.paidOn', { date: fachada.fechaCorta(pago.fecha) }) }}</p>
              @if (pago.movimientoId) {
                <button
                  hlmBtn
                  variant="outline"
                  type="button"
                  [disabled]="fachada.abriendoPagoDeCuota()"
                  (click)="fachada.abrirPagoDeCuota()"
                >
                  {{ fachada.i18n.t('calendar.loan.openPayment') }}
                </button>
              }
            </div>
          }
          @if (cuota.compromiso.estado === 'vencido') {
            <div data-slot="mora-estimada" class="grid gap-1 rounded-lg border border-border p-3 text-sm">
              @if (fachada.moraDeLaCuota(); as mora) {
                <strong
                  >{{ fachada.i18n.t('calendar.loan.estimatedLateInterest') }}:
                  {{ fachada.dinero(mora.mora, cuota.compromiso.moneda) }}</strong
                >
                <p>
                  {{ fachada.i18n.t('calendar.loan.lateInterestRate', { rate: +(mora.tasaMensual * 100).toFixed(4) }) }}
                </p>
                @if (mora.pagoEstimado !== null) {
                  <p>
                    {{
                      fachada.i18n.t('calendar.loan.estimatedDue', {
                        amount: fachada.dinero(mora.pagoEstimado, cuota.compromiso.moneda),
                      })
                    }}
                  </p>
                }
                <p class="text-muted-foreground">{{ fachada.i18n.t('calendar.loan.lateInterestProjectionNote') }}</p>
              } @else {
                <p class="text-muted-foreground">{{ fachada.i18n.t('calendar.loan.lateInterestUnavailable') }}</p>
              }
            </div>
          }
          @if (cuota.compromiso.estado === 'vencido' && fachada.proximoVencimientoConMora(); as corte) {
            <section
              data-slot="proximo-vencimiento-con-mora"
              class="grid gap-2 rounded-lg border border-border p-3 text-sm"
            >
              <h3 class="font-semibold">
                {{ fachada.i18n.t('calendar.loan.nextDueWithoutPayment', { date: fachada.fechaCorta(corte.fecha) }) }}
              </h3>
              <dl class="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1">
                <dt>{{ fachada.i18n.t('calendar.loan.nextDueOrdinary') }}</dt>
                <dd>{{ fachada.dinero(corte.cuotaNueva, cuota.compromiso.moneda) }}</dd>
                <dt>{{ fachada.i18n.t('calendar.loan.nextDueOverdue') }}</dt>
                <dd>{{ fachada.dinero(corte.vencidoSinMora, cuota.compromiso.moneda) }}</dd>
                <dt>{{ fachada.i18n.t('calendar.loan.nextDueLateInterest') }}</dt>
                <dd>{{ fachada.dinero(corte.mora, cuota.compromiso.moneda) }}</dd>
                <dt class="font-semibold">{{ fachada.i18n.t('calendar.loan.nextDueTotal') }}</dt>
                <dd class="font-semibold">{{ fachada.dinero(corte.total, cuota.compromiso.moneda) }}</dd>
              </dl>
            </section>
          }
          @if (fachada.prestamoDeLaCuota(); as prestamo) {
            <div class="flex flex-wrap gap-2">
              <button
                hlmBtn
                variant="outline"
                type="button"
                aria-controls="calendario-detalle-prestamo"
                [attr.aria-expanded]="fachada.verPrestamoDeLaCuota()"
                (click)="fachada.verPrestamoDeLaCuota.update(flipPrestamo)"
              >
                {{ fachada.i18n.t('calendar.loan.details') }}
              </button>
              @if (fachada.puedeRegistrarPagoDeCuota()) {
                <button hlmBtn type="button" (click)="fachada.registrarPagoDeCuota()">
                  {{ fachada.i18n.t('calendar.loan.registerPayment') }}
                </button>
              }
            </div>
            <dl
              id="calendario-detalle-prestamo"
              [hidden]="!fachada.verPrestamoDeLaCuota()"
              class="gap-2 rounded-lg border border-border p-3 text-sm"
            >
              <dt class="text-muted-foreground">{{ fachada.i18n.t('calendar.loan.balance') }}</dt>
              <dd class="tabular-nums">{{ fachada.dinero(+prestamo.totalOutstanding.amount, prestamo.currency) }}</dd>
              @if (fachada.moraEstimadaDelPrestamo() > 0) {
                <dt class="text-muted-foreground">{{ fachada.i18n.t('calendar.loan.estimatedLateInterest') }}</dt>
                <dd class="tabular-nums">{{ fachada.dinero(fachada.moraEstimadaDelPrestamo(), prestamo.currency) }}</dd>
              }
              @if (prestamo.description) {
                <dd>{{ prestamo.description }}</dd>
              }
            </dl>
          }
        </article>
      </fin-detalle>
    }
    @if (!fachada.movimientosDelDiaElegido().length) {
      @if (!fachada.compromisosDelDiaElegido().length) {
        @if (compacto()) {
          <p class="flex min-h-11 items-center gap-2 text-sm text-muted-foreground" data-slot="dia-sin-movimientos">
            <fin-icon name="calendar" class="shrink-0 [--icon-size:16px]" />{{ fachada.i18n.t('calendar.panel.empty') }}
          </p>
        } @else {
          <p class="text-sm text-muted-foreground">{{ fachada.i18n.t('calendar.panel.empty') }}</p>
        }
      }
    } @else {
      @if (compacto()) {
        <fin-movimientos-compactos
          data-slot="movimientos-del-dia"
          [movimientos]="fachada.movimientosDelDiaElegido()"
          [maximo]="cantidadVisible()"
          [sinEncabezados]="true"
          (abrir)="fachada.abrirMovimiento(fachada.fechaElegida(), $event)"
        />
      } @else {
        <ul class="divide-y divide-border" data-slot="movimientos-del-dia">
          @for (m of fachada.movimientosDelDiaElegido().slice(0, cantidadVisible()); track m.id) {
            <li>
              <button
                type="button"
                class="block min-h-11 w-full rounded-lg text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                (click)="fachada.abrirMovimiento(fachada.fechaElegida(), m.id)"
              >
                <fin-fila-movimiento
                  [descripcion]="m.description"
                  [categoria]="m.category"
                  [icono]="fachada.iconoDe(m.category)"
                  [color]="fachada.colorDe(m.category)"
                  [importe]="fachada.dinero(abs(m.amount))"
                  [tipo]="fachada.montoDelDia(m).tono"
                />
              </button>
            </li>
          }
        </ul>
      }
      @if (fachada.movimientosDelDiaElegido().length > cantidadVisible()) {
        <button
          type="button"
          data-slot="ver-todos-del-dia"
          class="min-h-11 w-full rounded-lg text-start text-sm font-medium text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          (click)="fechaAmpliada.set(fachada.fechaElegida())"
        >
          {{
            fachada.i18n.t('calendar.day.more', {
              count: fachada.movimientosDelDiaElegido().length - cantidadVisible(),
            })
          }}
        </button>
      }
    }
  `,
})
export class DiaElegidoComponent {
  protected readonly fachada = inject(CalendarFachada);
  protected readonly flipPrestamo = (visible: boolean) => !visible;
  readonly limite = input(1000);
  protected readonly fechaAmpliada = signal<string | null>(null);
  protected readonly cantidadVisible = computed(() =>
    this.fechaAmpliada() === this.fachada.fechaElegida()
      ? this.fachada.movimientosDelDiaElegido().length
      : this.limite(),
  );
  readonly compacto = input(false);

  protected abs(valor: number): number {
    return Math.abs(valor);
  }
}
