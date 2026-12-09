import { Component, inject } from '@angular/core';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { CalendarFachada } from '../calendar-fachada';

@Component({
  selector: 'app-calendario-mes-compacto',
  imports: [ZonaDeCargaComponent],
  host: { class: 'block min-w-0', 'data-slot': 'calendario-mes-compacto' },
  template: `
    <div class="grid grid-cols-[repeat(7,minmax(0,1fr))] py-1">
      @for (d of fachada.week(); track d) {
        <b class="text-center text-xs font-semibold text-muted-foreground">{{ d }}</b>
      }
    </div>
    <fin-zona-de-carga [cargando]="fachada.cargandoRango()" [hayDatos]="true">
      <div class="grid grid-cols-[repeat(7,minmax(0,1fr))]">
        @for (day of fachada.calendarDays(); track day.iso) {
          <button
            type="button"
            data-tour="calendario-dia"
            data-slot="calendar-day"
            class="flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            [class.text-muted-foreground]="!day.current"
            [attr.aria-pressed]="day.iso === fachada.store.selectedCalendarDate()"
            (click)="fachada.elegirDia(day.iso)"
          >
            <b
              class="grid size-9 shrink-0 place-items-center rounded-full text-sm font-medium"
              [class]="fachada.numeroDelDia(day)"
              aria-hidden="true"
              >{{ day.day }}</b
            >
            <span class="sr-only">{{
              fachada.i18n.t('calendar.day.ariaLabel', {
                label: day.label,
                count: fachada.store.dayMoves(day.iso).length,
              })
            }}</span>
            <span aria-hidden="true" data-slot="puntos-del-dia" class="flex h-1.5 gap-0.5">
              @for (punto of fachada.puntosDe(day.iso); track punto) {
                <i class="size-1.5 rounded-full" [class]="fachada.clasePunto(punto)"></i>
              }
            </span>
          </button>
        }
      </div>
    </fin-zona-de-carga>
  `,
})
export class CalendarioMesCompactoComponent {
  protected readonly fachada = inject(CalendarFachada);
}
