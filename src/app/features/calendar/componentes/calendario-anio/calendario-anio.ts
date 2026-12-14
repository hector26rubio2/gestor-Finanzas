import { Component, inject, input } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { CalendarFachada } from '../../calendar.fachada';

@Component({
  selector: 'app-calendario-anio',
  imports: [HlmButton],
  host: { class: 'block min-w-0 flex-1', 'data-slot': 'calendario-anio' },
  template: `
    <div
      class="grid gap-2.5 p-3.5"
      [style.grid-template-columns]="'repeat(' + columnas() + ', minmax(0, 1fr))'"
      [attr.aria-label]="fachada.i18n.t('calendar.year.ariaLabel')"
    >
      @for (month of fachada.calendarMonths(); track month.value) {
        <button
          hlmBtn
          variant="outline"
          data-slot="calendar-month"
          type="button"
          class="grid h-auto min-h-11 place-content-center gap-1 rounded-xl bg-background font-normal text-foreground capitalize hover:border-primary hover:bg-accent"
          (click)="fachada.openCalendarMonth(month.value)"
        >
          <span>{{ month.label }}</span><b class="text-xl text-primary">{{ fachada.monthMovementCount(month.value) }}</b
          ><small class="text-muted-foreground">{{ fachada.i18n.t('calendar.year.operationsLabel') }}</small>
        </button>
      }
    </div>
  `,
})
export class CalendarioAnioComponent {
  protected readonly fachada = inject(CalendarFachada);
  readonly columnas = input(4);
}
