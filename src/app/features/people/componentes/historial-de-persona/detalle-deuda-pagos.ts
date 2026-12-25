import { Component, inject, input } from '@angular/core';
import type { Compromiso } from '@core/compromisos';
import type { DeudaConPersona } from '../../dominio/deudas';
import { PeopleFachada } from '../../people.fachada';

@Component({
  selector: 'fin-detalle-deuda-pagos',
  host: { class: 'grid min-w-0 gap-2 text-xs' },
  template: `
    @if ((deuda().moraEstimada ?? 0) > 0) {
      <dl data-slot="saldo-con-mora-estimada" class="grid grid-cols-[1fr_auto] gap-1">
        <dt>{{ fachada.i18n.t('calendar.loan.estimatedLateInterest') }}</dt>
        <dd>{{ fachada.importeConMoneda(deuda().moraEstimada ?? 0, deuda().moneda) }}</dd>
        <dt>{{ fachada.i18n.t('calendar.loan.balanceWithLateInterest') }}</dt>
        <dd class="font-semibold">
          {{ fachada.importeConMoneda(deuda().pendiente + (deuda().moraEstimada ?? 0), deuda().moneda) }}
        </dd>
      </dl>
      <p class="text-muted-foreground">{{ fachada.i18n.t('calendar.loan.lateInterestProjectionNote') }}</p>
    }
    @if (deuda().cronograma.length) {
      <details class="min-w-0" data-slot="cuotas-de-deuda">
        <summary class="min-h-9 py-2 font-semibold">{{ fachada.i18n.t('people.debts.installmentSchedule') }}</summary>
        <ol class="grid gap-2">
          @for (cuota of deuda().cronograma; track cuota.id) {
            <li
              class="grid gap-0.5 border-s-2 border-border ps-2"
              [class.border-destructive]="cuota.estado === 'vencido'"
            >
              <span class="tabular-nums">
                @if (cuota.numeroDeCuota) {
                  #{{ cuota.numeroDeCuota }} ·
                }
                {{ fachada.fechaVisible(cuota.fecha) }} · <strong>{{ estado(cuota) }}</strong>
              </span>
              @if (cuota.pagoQueCompleto; as pago) {
                <span class="text-muted-foreground">{{
                  fachada.i18n.t('calendar.loan.paidOn', { date: fachada.fechaVisible(pago.fecha) })
                }}</span>
                @if (fachada.puedeVerMovimientos() && pago.movimientoId; as id) {
                  <button
                    type="button"
                    class="min-h-9 w-fit text-start font-medium text-primary underline underline-offset-2"
                    [disabled]="fachada.abriendoMovimiento() !== null"
                    (click)="fachada.abrirMovimientoDePago(id)"
                  >
                    {{ fachada.i18n.t('calendar.loan.openPayment') }}
                  </button>
                }
              }
            </li>
          }
        </ol>
      </details>
    }
    <div data-slot="historial-abonos" class="grid gap-1 text-muted-foreground">
      <p class="font-semibold text-foreground">{{ fachada.i18n.t('people.debts.history') }}</p>
      <ul class="grid gap-2">
        @for (abono of deuda().abonos; track $index) {
          <li class="grid min-w-0 gap-0.5 [overflow-wrap:anywhere]">
            <span>{{ fachada.textoDeAbonoConMoneda(abono, deuda().moneda) }}</span>
            @if (fachada.puedeVerMovimientos() && abono.movimientoId; as id) {
              <button
                type="button"
                class="min-h-9 w-fit text-start font-medium text-primary underline underline-offset-2"
                [disabled]="fachada.abriendoMovimiento() !== null"
                (click)="fachada.abrirMovimientoDePago(id)"
              >
                {{ fachada.i18n.t('calendar.loan.openPayment') }}
              </button>
            }
          </li>
        } @empty {
          <li>{{ fachada.i18n.t('people.abonos.empty') }}</li>
        }
      </ul>
    </div>
  `,
})
export class DetalleDeudaPagosComponent {
  protected readonly fachada = inject(PeopleFachada);
  readonly deuda = input.required<DeudaConPersona>();

  protected estado(cuota: Compromiso): string {
    return this.fachada.i18n.t(
      cuota.pagoQueCompleto && cuota.pagoQueCompleto.fecha > cuota.fecha
        ? 'calendar.loan.paidLate'
        : 'compromisos.estado.' + cuota.estado,
    );
  }
}
