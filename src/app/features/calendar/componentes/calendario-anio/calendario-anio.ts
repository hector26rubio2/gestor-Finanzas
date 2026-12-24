import { Component, inject, input } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { CalendarFachada } from '../../calendar.fachada';

@Component({
  selector: 'app-calendario-anio',
  imports: [HlmAlertImports, HlmButton],
  host: { class: 'flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto', 'data-slot': 'calendario-anio' },
  template: `
    @if (fachada.falloElAnio()) {
      <div hlmAlert variant="destructive" role="alert" class="mx-3.5 mt-3.5 w-auto" data-slot="error-del-anio">
        <h3 hlmAlertTitle>{{ fachada.i18n.t('calendar.year.loadFailed') }}</h3>
        <div hlmAlertDescription>
          <button hlmBtn variant="outline" type="button" class="min-h-11" (click)="fachada.reintentarAnio()">
            {{ fachada.i18n.t('calendar.year.retry') }}
          </button>
        </div>
      </div>
    }
    <div
      class="grid flex-1 auto-rows-[minmax(min-content,1fr)] gap-2.5 p-3.5"
      [style.grid-template-columns]="'repeat(' + columnas() + ', minmax(0, 1fr))'"
      [attr.aria-label]="fachada.i18n.t('calendar.year.ariaLabel')"
    >
      @for (month of fachada.calendarMonths(); track month.value) {
        <button
          hlmBtn
          variant="outline"
          data-slot="calendar-month"
          type="button"
          class="grid h-auto min-h-11 min-w-0 place-content-center whitespace-normal [overflow-wrap:anywhere] gap-1 rounded-xl bg-background font-normal text-foreground capitalize hover:border-primary hover:bg-accent"
          (click)="fachada.openCalendarMonth(month.value)"
        >
          <span>{{ month.label }}</span><b class="text-xl text-foreground">{{
            fachada.conteoDelMes(month.value) ?? '—'
          }}</b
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
