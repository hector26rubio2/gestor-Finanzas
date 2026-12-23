import { Component, inject, input } from '@angular/core';
import { MovimientosCompactosComponent } from '@shared/movements';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { CalendarFachada } from '../../calendar.fachada';
import { CalendarioAnioComponent } from '../calendario-anio/calendario-anio';
import { CalendarioHorasComponent } from '../calendario-horas/calendario-horas';
import { CalendarioMesCompactoComponent } from '../calendario-mes-compacto/calendario-mes-compacto';
import { CalendarioMesGrandeComponent } from '../calendario-mes-grande/calendario-mes-grande';
import { CalendarioMesMovilComponent } from '../calendario-mes-movil/calendario-mes-movil';

@Component({
  selector: 'app-vista-de-calendario',
  imports: [
    CalendarioAnioComponent,
    CalendarioHorasComponent,
    CalendarioMesCompactoComponent,
    CalendarioMesGrandeComponent,
    CalendarioMesMovilComponent,
    MovimientosCompactosComponent,
    ZonaDeCargaComponent,
  ],
  host: { class: 'flex min-h-0 min-w-0 flex-1 flex-col' },
  template: `
    @switch (fachada.calendarView()) {
      @case ('year') {
        <app-calendario-anio [columnas]="columnasDelAnio()" />
      }
      @case ('month') {
        @if (movil()) {
          <app-calendario-mes-movil />
        } @else if (compacto()) {
          <app-calendario-mes-compacto />
        } @else {
          <app-calendario-mes-grande />
        }
      }
      @case ('week') {
        @if (movil()) {
          <fin-zona-de-carga [cargando]="fachada.cargandoRango()" [hayDatos]="true">
            <div
              class="grid min-w-0 divide-y divide-border"
              data-tour="calendario-horas"
              data-slot="calendario-semana-lista"
            >
              @for (day of fachada.diasConFranjas(); track day.iso; let primero = $first) {
                <section class="grid min-w-0 gap-1 py-2">
                  <button
                    type="button"
                    data-tour="calendario-dia"
                    data-slot="calendar-day"
                    class="flex min-h-11 w-full items-center justify-between gap-2 rounded-md px-2 text-start text-sm font-semibold focus-visible:outline-2 focus-visible:outline-ring"
                    [attr.aria-pressed]="day.iso === fachada.fechaElegida()"
                    [class.bg-accent]="day.iso === fachada.fechaElegida()"
                    (click)="fachada.selectCalendarDay(day.iso)"
                  >
                    <span class="capitalize">{{ day.titulo }}</span>
                    <span class="sr-only">{{
                      fachada.i18n.t('calendar.day.ariaLabel', { label: day.label, count: day.total })
                    }}</span>
                    @let saldo = fachada.saldoProyectado(day.iso);
                    @if (
                      saldo !== null && (primero || fachada.saldoCambia(day.iso) || day.iso === fachada.fechaElegida())
                    ) {
                      <span class="text-xs text-foreground tabular-nums text-end" data-slot="calendar-balance">{{
                        fachada.i18n.t('calendar.balance.projected', { amount: fachada.dinero(saldo) })
                      }}</span>
                    }
                  </button>
                  @for (item of fachada.compromisosDe(day.iso); track item.id) {
                    <button
                      type="button"
                      class="grid min-h-11 min-w-0 gap-1 rounded-md px-2 py-1 text-start text-sm focus-visible:outline-2 focus-visible:outline-ring"
                      data-slot="calendar-card-date"
                      (click)="fachada.inspeccionarCompromiso(item.compromiso)"
                    >
                      <span class="font-medium wrap-anywhere">{{ item.titulo }}</span>
                      <span class="text-xs text-muted-foreground" data-slot="calendar-week-payment-state">{{
                        item.estado
                      }}</span>
                      @if (item.compromiso.pagoQueCompleto; as pago) {
                        <small class="text-muted-foreground">{{
                          fachada.i18n.t('calendar.loan.paidOn', { date: fachada.fechaCorta(pago.fecha) })
                        }}</small>
                      }
                    </button>
                  }
                  @if (day.total) {
                    <fin-movimientos-compactos
                      class="[&_fin-fila-clasificada]:flex-wrap [&_[data-slot=descripcion]]:line-clamp-none! [&_[data-slot=descripcion]]:whitespace-normal! [&_.line-clamp-1]:line-clamp-none"
                      [movimientos]="fachada.movimientosDe(day.iso)"
                      [sinEncabezados]="true"
                      [maximo]="day.total"
                      [mostrarHora]="true"
                      (abrir)="fachada.abrirMovimiento(day.iso, $event)"
                    />
                  } @else if (!fachada.compromisosDe(day.iso).length) {
                    <p class="px-2 text-xs text-muted-foreground">{{ fachada.i18n.t('calendar.panel.empty') }}</p>
                  }
                </section>
              }
            </div>
          </fin-zona-de-carga>
        } @else {
          <app-calendario-horas />
        }
      }
      @default {
        <app-calendario-horas />
      }
    }
  `,
})
export class VistaDeCalendarioComponent {
  protected readonly fachada = inject(CalendarFachada);
  readonly compacto = input(false);
  readonly movil = input(false);
  readonly columnasDelAnio = input(4);
}
