import { Component, computed, inject } from '@angular/core';
import { ChipEstadoComponent } from '@ui/chips';
import { IconComponent } from '@ui/icon/icon';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { CalendarFachada } from '../../calendar.fachada';
import { resumenDelDia } from '../../dominio/resumen-del-dia';

@Component({
  selector: 'app-calendario-semana',
  imports: [ChipEstadoComponent, IconComponent, ZonaDeCargaComponent],
  host: { class: 'block min-w-0 p-3', 'data-slot': 'calendario-semana' },
  template: `
    <fin-zona-de-carga [cargando]="fachada.cargandoRango()" [hayDatos]="true">
      <ul class="m-0 grid list-none divide-y divide-border p-0">
        @for (fila of filas(); track fila.iso) {
          <li class="py-1">
            <button
              type="button"
              data-tour="calendario-dia"
              data-slot="calendar-day"
              class="flex min-h-16 w-full items-center gap-3 rounded-xl px-3 py-2 text-start hover:bg-accent/60 focus-visible:outline-2 focus-visible:outline-ring"
              [class.bg-accent]="fila.iso === fachada.fechaElegida()"
              [attr.aria-pressed]="fila.iso === fachada.fechaElegida()"
              [attr.aria-current]="fila.iso === fachada.hoy() ? 'date' : null"
              (click)="fachada.elegirDia(fila.iso)"
            >
              <span class="grid min-w-0 flex-1 gap-0.5">
                <span class="flex items-center gap-2 text-sm font-semibold">
                  <span class="first-letter:uppercase" [class.text-primary]="fila.iso === fachada.hoy()">{{
                    fachada.diaConNombre(fila.iso)
                  }}</span>
                  @if (fila.iso === fachada.hoy()) {
                    <fin-chip-estado tono="info">{{ fachada.i18n.t('day.today') }}</fin-chip-estado>
                  }
                </span>
                <span class="text-sm wrap-anywhere text-muted-foreground">{{
                  fila.detalle || fachada.i18n.t('calendar.panel.empty')
                }}</span>
              </span>
              <span class="grid shrink-0 justify-items-end text-sm font-bold tabular-nums">
                @if (fila.ingresos) {
                  <span class="text-success">+{{ fachada.dinero(fila.ingresos) }}</span>
                }
                @if (fila.gastos) {
                  <span class="text-destructive">−{{ fachada.dinero(fila.gastos) }}</span>
                }
              </span>
              <fin-icon name="next" class="shrink-0 text-muted-foreground [--icon-size:18px]" />
            </button>
          </li>
        }
      </ul>
    </fin-zona-de-carga>
  `,
})
export class CalendarioSemanaComponent {
  protected readonly fachada = inject(CalendarFachada);
  protected readonly filas = computed(() =>
    this.fachada.visibleCalendarDays().map(({ iso }) => {
      const movimientos = this.fachada.movimientosDe(iso);
      return {
        iso,
        ...resumenDelDia(movimientos),
        detalle: [
          ...movimientos.map((movimiento) => movimiento.description),
          ...this.fachada.compromisosDe(iso).map((item) => item.titulo),
        ].join(' · '),
      };
    }),
  );
}
