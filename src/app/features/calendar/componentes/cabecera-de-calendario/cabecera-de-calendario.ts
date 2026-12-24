import { Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { DateFieldComponent } from '@ui/date-field';
import { IconComponent } from '@ui/icon';
import { SegmentedComponent } from '@ui/segmented';
import { CalendarFachada } from '../../calendar.fachada';

@Component({
  selector: 'app-cabecera-de-calendario',
  imports: [DateFieldComponent, FormsModule, HlmButton, IconComponent, SegmentedComponent],
  host: { class: 'flex min-w-0 flex-wrap items-center justify-between gap-3', 'data-slot': 'cabecera-de-calendario' },
  template: `
    <div class="flex min-w-0 items-center gap-2">
      <button
        hlmBtn
        variant="outline"
        size="icon"
        type="button"
        class="size-11 rounded-full bg-card"
        data-tour="calendario-anterior"
        [attr.aria-label]="fachada.i18n.t('calendar.nav.prevAriaLabel')"
        (click)="fachada.shiftCalendar(-1)"
      >
        <fin-icon name="previous" />
      </button>
      <h2 class="min-w-0 font-display text-lg font-bold first-letter:uppercase" aria-live="polite">
        {{ fachada.calendarTitle() }}
      </h2>
      <button
        hlmBtn
        variant="outline"
        size="icon"
        type="button"
        class="size-11 rounded-full bg-card"
        data-tour="calendario-siguiente"
        [attr.aria-label]="fachada.i18n.t('calendar.nav.nextAriaLabel')"
        (click)="fachada.shiftCalendar(1)"
      >
        <fin-icon name="next" />
      </button>
      <button
        hlmBtn
        variant="outline"
        type="button"
        class="h-11 rounded-full bg-card px-4 font-semibold"
        data-tour="calendario-hoy"
        (click)="fachada.goCalendarToday()"
      >
        {{ fachada.i18n.t('calendar.nav.today') }}
      </button>
      <fin-date-field
        class="w-36"
        data-tour="calendario-ir-a-fecha"
        [ariaLabel]="fachada.i18n.t('calendar.nav.goToDate')"
        [placeholder]="fachada.i18n.t('calendar.nav.goToDate')"
        [ngModel]="fachada.fechaElegida()"
        (ngModelChange)="fachada.irAFecha($event)"
      />
    </div>
    <div class="flex min-w-0 items-center gap-2">
      <fin-segmented
        data-tour="calendario-vistas"
        [compacto]="true"
        [value]="fachada.calendarView()"
        [options]="vistas()"
        [ariaLabel]="fachada.i18n.t('calendar.nav.scaleAriaLabel')"
        (valueChange)="fachada.elegirVista($event)"
      />
      <button
        hlmBtn
        variant="secondary"
        type="button"
        class="h-11 gap-2 rounded-xl px-4 font-semibold"
        data-slot="abrir-recurrentes"
        data-tour="calendario-recurrentes"
        (click)="fachada.viendoRecurrentes.set(true)"
      >
        <fin-icon name="repeat" />{{ fachada.i18n.t('calendar.recurring.title') }}
      </button>
    </div>
  `,
})
export class CabeceraDeCalendarioComponent {
  protected readonly fachada = inject(CalendarFachada);
  protected readonly vistas = computed(() =>
    this.fachada.calendarViews().map((vista) => ({ value: vista.value, label: vista.label })),
  );
}
