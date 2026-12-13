import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { DateFieldComponent } from '@ui/date-field';
import { IconComponent } from '@ui/icon';
import { SegmentedComponent } from '@ui/segmented';
import { CalendarFachada } from '../../calendar-fachada';

@Component({
  selector: 'app-calendario-tableta-barra',
  imports: [DateFieldComponent, FormsModule, HlmButton, IconComponent, SegmentedComponent],
  host: { class: 'grid min-w-0 gap-3', 'data-slot': 'calendario-tableta-barra' },
  template: `
    <div class="flex min-w-0 items-center gap-3">
      <div class="flex items-center gap-1">
        <button
          hlmBtn
          variant="outline"
          size="icon"
          type="button"
          class="size-11 rounded-lg"
          data-tour="calendario-anterior"
          [attr.aria-label]="fachada.i18n.t('calendar.nav.prevAriaLabel')"
          (click)="fachada.shiftCalendar(-1)"
        >
          <fin-icon name="previous" />
        </button>
        <button
          hlmBtn
          variant="outline"
          size="icon"
          type="button"
          class="size-11 rounded-lg"
          data-tour="calendario-siguiente"
          [attr.aria-label]="fachada.i18n.t('calendar.nav.nextAriaLabel')"
          (click)="fachada.shiftCalendar(1)"
        >
          <fin-icon name="next" />
        </button>
      </div>
      <h2 class="min-w-0 flex-1 font-display text-xl font-bold first-letter:uppercase" aria-live="polite">
        {{ fachada.calendarTitle() }}
      </h2>
      <button
        hlmBtn
        variant="outline"
        type="button"
        class="h-11 shrink-0 rounded-lg border-primary/30 text-primary"
        data-tour="calendario-hoy"
        (click)="fachada.goCalendarToday()"
      >
        {{ fachada.i18n.t('calendar.nav.today') }}
      </button>
    </div>
    <div class="flex min-w-0 flex-wrap items-center gap-3">
      <fin-segmented
        class="w-96 max-w-full"
        data-tour="calendario-vistas"
        [value]="fachada.calendarView()"
        [options]="vistas()"
        [ariaLabel]="fachada.i18n.t('calendar.nav.scaleAriaLabel')"
        (valueChange)="cambiarVista($event)"
      />
      <fin-date-field
        class="ms-auto w-40"
        data-tour="calendario-ir-a-fecha"
        [attr.aria-label]="fachada.i18n.t('calendar.nav.goToDate')"
        [placeholder]="fachada.i18n.t('calendar.nav.goToDate')"
        [ngModel]="fachada.store.selectedCalendarDate()"
        (ngModelChange)="fachada.irAFecha($event)"
      />
    </div>
  `,
})
export class CalendarioTabletaBarraComponent {
  protected readonly fachada = inject(CalendarFachada);

  protected vistas() {
    return this.fachada
      .calendarViews()
      .map((vista) => ({ value: vista.value, label: this.fachada.i18n.t('calendar.view.' + vista.value) }));
  }

  protected cambiarVista(valor: string): void {
    this.fachada.setCalendarView(valor as 'day' | 'week' | 'month' | 'year');
  }
}
