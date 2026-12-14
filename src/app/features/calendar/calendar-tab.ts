import { Component, OnInit, inject } from '@angular/core';
import { TAB_PAGE_HOST_CLASS } from '@shared/tab-page-layout';
import { ConfirmDialogComponent } from '@ui/confirm-dialog';
import { Pantalla } from '@ui/pantalla';
import { CalendarFachada } from './calendar.fachada';
import { CalendarEscritorioComponent } from './vistas/escritorio/calendar-escritorio/calendar-escritorio';
import { CalendarMovilComponent } from './vistas/movil/calendar-movil/calendar-movil';
import { CalendarTabletaComponent } from './vistas/tableta/calendar-tableta/calendar-tableta';
import { CalendarUltraComponent } from './vistas/ultra/calendar-ultra/calendar-ultra';

@Component({
  selector: 'app-calendar-tab',
  imports: [
    ConfirmDialogComponent,
    CalendarMovilComponent,
    CalendarTabletaComponent,
    CalendarEscritorioComponent,
    CalendarUltraComponent,
  ],
  providers: [CalendarFachada],
  template: `
    @switch (pantalla.dispositivo()) {
      @case ('movil') {
        @defer (on immediate) {
          <app-calendar-movil />
        }
      }
      @case ('tableta') {
        @defer (on immediate) {
          <app-calendar-tableta />
        }
      }
      @case ('escritorio') {
        @defer (on immediate) {
          <app-calendar-escritorio />
        }
      }
      @case ('ultra') {
        @defer (on immediate) {
          <app-calendar-ultra />
        }
      }
    }
    <fin-confirm-dialog
      [open]="fachada.porEliminar() !== null"
      [title]="fachada.i18n.t('calendar.recurring.deactivateTitle')"
      [description]="fachada.i18n.t('calendar.recurring.deactivateDetail', { name: fachada.porEliminar()?.name ?? '' })"
      [confirmLabel]="fachada.i18n.t('calendar.recurring.deactivate')"
      [cancelLabel]="fachada.i18n.t('savedViews.cancel')"
      (confirmed)="fachada.eliminarRecurrente()"
      (dismissed)="fachada.porEliminar.set(null)"
    />
  `,
  host: { class: TAB_PAGE_HOST_CLASS },
})
export class CalendarTabComponent implements OnInit {
  protected readonly pantalla = inject(Pantalla);
  readonly fachada = inject(CalendarFachada);

  ngOnInit(): void {
    void this.fachada.loadCalendarProjection();
  }
}
