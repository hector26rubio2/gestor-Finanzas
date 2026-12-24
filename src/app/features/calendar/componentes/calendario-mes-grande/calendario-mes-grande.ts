import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { claseDeFlujo } from '@core/state';
import { CalendarFachada } from '../../calendar.fachada';

@Component({
  selector: 'app-calendario-mes-grande',
  imports: [HlmTooltip, HlmButton, ZonaDeCargaComponent],
  host: { class: 'flex min-h-0 min-w-0 flex-1 flex-col', 'data-slot': 'calendario-mes-grande' },
  template: `
    <div class="grid grid-cols-[repeat(7,minmax(0,1fr))] border-y border-border py-2">
      @for (d of fachada.week(); track d) {
        <b class="text-center text-xs font-semibold text-muted-foreground">{{ d }}</b>
      }
    </div>
    <fin-zona-de-carga class="flex min-h-0 flex-1 flex-col" [cargando]="fachada.cargandoRango()" [hayDatos]="true">
      <div
        class="grid min-h-0 flex-1 auto-rows-[minmax(min-content,1fr)] grid-cols-[repeat(7,minmax(0,1fr))] overflow-y-auto"
      >
        @for (day of fachada.visibleCalendarDays(); track day.iso) {
          <button
            data-tour="calendario-dia"
            hlmBtn
            variant="ghost"
            data-slot="calendar-day"
            class="@container flex h-auto min-h-[74px] min-w-0 flex-col items-start justify-start gap-0 rounded-none border-e border-b border-border bg-card p-1 text-start font-normal whitespace-normal text-foreground"
            [class.bg-accent]="day.iso === fachada.fechaElegida()"
            [class.text-muted-foreground]="!day.current"
            [attr.aria-pressed]="day.iso === fachada.fechaElegida()"
            [hlmTooltip]="
              fachada.saldoProyectado(day.iso) === null
                ? null
                : fachada.i18n.t('calendar.balance.projected', {
                    amount: fachada.dinero(fachada.saldoProyectado(day.iso) ?? 0),
                  })
            "
            (click)="fachada.selectCalendarDay(day.iso)"
          >
            <b
              class="grid size-7 shrink-0 place-items-center rounded-full text-sm font-medium"
              [class]="fachada.numeroDelDia(day)"
              aria-hidden="true"
              >{{ day.day }}</b
            >
            <span class="sr-only">{{
              fachada.i18n.t('calendar.day.ariaLabel', {
                label: day.label,
                count: fachada.movimientosDe(day.iso).length,
              })
            }}</span>
            @if (
              fachada.saldoProyectado(day.iso) !== null &&
              (fachada.saldoCambia(day.iso) || day.iso === fachada.fechaElegida())
            ) {
              @let saldo = fachada.saldoProyectado(day.iso) ?? 0;
              <small
                data-slot="calendar-balance"
                class="block w-full shrink-0 text-xs break-words tabular-nums"
                [class.text-muted-foreground]="saldo >= 0 && day.iso !== fachada.fechaElegida()"
                [class.text-foreground]="saldo >= 0 && day.iso === fachada.fechaElegida()"
                [class.text-destructive]="saldo < 0"
                [hlmTooltip]="fachada.i18n.t('calendar.balance.projected', { amount: fachada.dinero(saldo) })"
                >{{ fachada.saldoCompacto(saldo) }}</small
              >
            }
            @for (fecha of fachada.tarjetasDelDia(day.iso); track fecha.tarjetaId + fecha.tipo) {
              <span
                data-slot="calendar-card-mark"
                class="mt-0.5 block w-full shrink-0 text-xs font-medium break-words @max-[4rem]:size-2 @max-[4rem]:rounded-sm @max-[4rem]:bg-current"
                [class.text-warning]="day.iso !== fachada.fechaElegida()"
                [class.text-foreground]="day.iso === fachada.fechaElegida()"
                [hlmTooltip]="fachada.etiquetaDeTarjeta(fecha)"
                ><span class="block whitespace-normal [overflow-wrap:anywhere] @max-[4rem]:sr-only">{{
                  fachada.etiquetaDeTarjeta(fecha)
                }}</span></span
              >
            }
            @for (item of fachada.compromisosDe(day.iso); track item.id) {
              @if (item.compromiso.tipo === 'cuota-obligacion' || item.compromiso.tipo === 'recurrente') {
                <span
                  data-slot="calendar-obligation-mark"
                  class="mt-0.5 block w-full shrink-0 text-xs font-medium break-words @max-[4rem]:size-2 @max-[4rem]:rounded-sm @max-[4rem]:bg-current"
                  [class.text-destructive]="item.tono === 'peligro'"
                  [class.text-primary]="item.tono !== 'peligro'"
                  [hlmTooltip]="item.titulo + ' · ' + item.estado"
                  ><span class="block whitespace-normal [overflow-wrap:anywhere] @max-[4rem]:sr-only">{{
                    item.titulo
                  }}</span></span
                >
              }
            }
            @for (m of fachada.movimientosDe(day.iso).slice(0, 2); track m.id) {
              <span
                data-slot="calendar-movement"
                class="mt-0.5 block w-full shrink-0 text-xs break-words @max-[4rem]:size-2 @max-[4rem]:rounded-full @max-[4rem]:bg-current"
                [class]="claseDeFlujo(m)"
                [hlmTooltip]="m.description"
                ><span class="block whitespace-normal [overflow-wrap:anywhere] @max-[4rem]:sr-only">{{
                  m.description
                }}</span></span
              >
            }
            @if (fachada.movimientosDe(day.iso).length > 2) {
              <em class="mt-0.5 block w-full shrink-0 text-xs break-words text-primary not-italic">{{
                fachada.i18n.t('calendar.day.more', { count: fachada.movimientosDe(day.iso).length - 2 })
              }}</em>
            }
          </button>
        }
      </div>
    </fin-zona-de-carga>
  `,
})
export class CalendarioMesGrandeComponent {
  protected readonly fachada = inject(CalendarFachada);
  protected readonly claseDeFlujo = claseDeFlujo;
}
