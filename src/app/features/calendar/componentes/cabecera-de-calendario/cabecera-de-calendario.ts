import { Component, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { DateFieldComponent } from '@ui/date-field';
import { CalendarFachada } from '../../calendar.fachada';

@Component({
  selector: 'app-cabecera-de-calendario',
  imports: [FormsModule, HlmButton, DateFieldComponent],
  host: { class: 'block min-w-0', 'data-slot': 'cabecera-de-calendario' },
  template: `
    <header
      class="flex flex-wrap items-center gap-[9px]"
      [class]="enCabecera() ? 'justify-end' : 'px-3.5 py-2.5'"
      [class.justify-between]="!compacta() && !enCabecera()"
    >
      <button
        hlmBtn
        variant="outline"
        size="icon"
        type="button"
        class="size-9 cursor-pointer rounded-lg p-0 pointer-coarse:size-11"
        [class.order-1]="compacta()"
        data-tour="calendario-anterior"
        [attr.aria-label]="fachada.i18n.t('calendar.nav.prevAriaLabel')"
        (click)="fachada.shiftCalendar(-1)"
      >
        ‹
      </button>
      <div
        data-slot="calendario-rotulo-periodo"
        class="grid min-w-[170px] cursor-default select-none [&_*]:cursor-default"
        [class]="compacta() ? 'order-2 flex-1 basis-[calc(100%-8rem)] justify-items-center text-center' : ''"
      >
        <span class="text-xs tracking-[0.12em] text-muted-foreground">{{
          fachada.i18n.t('calendar.nav.periodLabel')
        }}</span><strong class="block font-display text-base first-letter:uppercase">{{
          fachada.calendarTitle()
        }}</strong>
      </div>
      <div
        class="no-scrollbar flex rounded-lg border border-border bg-background p-[3px]"
        [class.order-4]="compacta()"
        role="group"
        data-tour="calendario-vistas"
        [attr.aria-label]="fachada.i18n.t('calendar.nav.scaleAriaLabel')"
      >
        @for (view of fachada.calendarViews(); track view.value) {
          <button
            hlmBtn
            variant="ghost"
            size="sm"
            type="button"
            class="cursor-pointer rounded-lg px-2.5 data-[active=true]:bg-primary data-[active=true]:text-primary-foreground data-[active=true]:hover:bg-primary"
            [attr.data-active]="fachada.calendarView() === view.value"
            (click)="fachada.setCalendarView(view.value)"
          >
            {{ fachada.i18n.t('calendar.view.' + view.value) }}
          </button>
        }
      </div>
      <fin-date-field
        class="w-40 [&_button]:cursor-pointer [&_button_*]:cursor-pointer"
        [class]="compacta() ? 'order-5 ms-auto' : ''"
        data-tour="calendario-ir-a-fecha"
        [ariaLabel]="fachada.i18n.t('calendar.nav.goToDate')"
        [placeholder]="fachada.i18n.t('calendar.nav.goToDate')"
        [ngModel]="fachada.fechaElegida()"
        (ngModelChange)="fachada.irAFecha($event)"
      />
      <button
        hlmBtn
        variant="outline"
        type="button"
        class="h-9 rounded-lg border-primary/30 text-primary pointer-coarse:h-11"
        [class.order-6]="compacta()"
        data-tour="calendario-hoy"
        (click)="fachada.goCalendarToday()"
      >
        {{ fachada.i18n.t('calendar.nav.today') }}
      </button>
      <button
        hlmBtn
        variant="outline"
        size="icon"
        type="button"
        class="size-9 cursor-pointer rounded-lg p-0 pointer-coarse:size-11"
        [class.order-3]="compacta()"
        data-tour="calendario-siguiente"
        [attr.aria-label]="fachada.i18n.t('calendar.nav.nextAriaLabel')"
        (click)="fachada.shiftCalendar(1)"
      >
        ›
      </button>
    </header>
  `,
})
export class CabeceraDeCalendarioComponent {
  protected readonly fachada = inject(CalendarFachada);
  readonly compacta = input(false);
  readonly enCabecera = input(false);
}
