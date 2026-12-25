import { DetalleCuotaDeCalendarioComponent } from './componentes/dia-elegido/detalle-cuota-de-calendario';
import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { TAB_PAGE_HOST_CLASS } from '@shared/tab-page-layout';
import { ConfirmDialogComponent } from '@ui/confirm-dialog';
import { Pantalla } from '@ui/pantalla';
import { OverlayComponent } from '@ui/overlay';
import { ConfirmarRecurrenteComponent } from './componentes/obligaciones-de-calendario/confirmar-recurrente';
import { CalendarFachada } from './calendar.fachada';
import { CalendarEscritorioComponent } from './vistas/escritorio/calendar-escritorio/calendar-escritorio';
import { CalendarMovilComponent } from './vistas/movil/calendar-movil/calendar-movil';
import { CalendarTabletaComponent } from './vistas/tableta/calendar-tableta/calendar-tableta';
import { CalendarUltraComponent } from './vistas/ultra/calendar-ultra/calendar-ultra';

@Component({
  selector: 'app-calendar-tab',
  imports: [
    ConfirmDialogComponent,
    OverlayComponent,
    ConfirmarRecurrenteComponent,
    CalendarMovilComponent,
    CalendarTabletaComponent,
    DetalleCuotaDeCalendarioComponent,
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
    @if (fachada.cuotaElegida()) {
      @defer (on immediate) {
        <app-detalle-cuota-de-calendario />
      }
    }
    @if (fachada.porConfirmar(); as item) {
      <fin-overlay
        mode="inspector"
        [title]="item.recurrence.name"
        [inspectorTabletaCompacto]="true"
        (closed)="fachada.porConfirmar.set(null)"
      >
        <p class="mb-2 text-lg font-semibold tabular-nums" [class]="fachada.importeDeOcurrencia(item).clase">
          {{ fachada.importeDeOcurrencia(item).valor }}
        </p>
        <fin-confirmar-recurrente [item]="item" (cerrar)="fachada.porConfirmar.set(null)" />
      </fin-overlay>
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
  private readonly ruta = inject(ActivatedRoute, { optional: true });

  ngOnInit(): void {
    const parametros = this.ruta?.snapshot.queryParamMap;
    const fecha = parametros?.get('fecha');
    if (fecha && /^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
      const instante = new Date(fecha + 'T00:00:00Z');
      if (Number.isFinite(instante.getTime()) && instante.toISOString().slice(0, 10) === fecha) {
        if (parametros?.get('vista') === 'day') this.fachada.calendarView.set('day');
        this.fachada.irAFecha(fecha);
        return;
      }
    }
    void this.fachada.loadCalendarProjection();
  }
}
